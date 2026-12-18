# TASK-004: "Saw Changes" detail log page

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Jarvis
Proposed date: 2026-09-22
Approved by: Patrick
Approved date: 2026-09-22
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-001, TASK-002 (completed)

## Desired outcome

Reproduce the Power BI report's "Saw Changes" page (page 6 of 14): a
filterable, row-level detail log of saw change events, including the
root-cause comment and deviation for each change — not an aggregate.

## Context

Reference screenshot: `Examples/More/Saw Changes.png`. This is 1 of 3 newly
supplied pages (of the still-uncaptured ~7, the rest are currently broken in
the source Power BI file and cannot be screenshotted yet per the human).

Observed content to reproduce:

- Filters: Saw, Benchman, and a `createdAt` date range (this repo's existing
  absolute start/end date filter pattern, consistent with `/hours-ran`,
  `/times-ran`, `/early-changes`).
- A row-level table, one row per saw change event (horizontal ∪ vertical,
  same union already used for hours-ran/times-ran), columns: Date,
  Saw Number, Date Time On, Date Time Off, Comment, extraComment,
  deviation, fullName.
- A totals row at the bottom. The visible column of numeric values above it
  is `deviation`; the total is most likely a sum of `deviation` across all
  filtered rows (not just visible ones). Confirm this by inspecting the
  actual example data and totals behavior — do not assume without checking.

This page surfaces the root-cause/"what went wrong and what was done about
it" information (`Comment` taxonomy + `extraComment` free text) that the
aggregate report pages do not show — this is part of why the human
originally wanted this project.

## Scope

### Included

- A new page reproducing the table and filters described above.
- Row-level query combining `SawChangeHorizontal` and `SawChangeVertical`
  (reuse the existing UNION ALL pattern and Comment LEFT JOIN from
  TASK-001/TASK-002's query layer; do not rewrite it).
- `deviation` parsing: the field is stored as TEXT (e.g. `".015"`, `".1"`,
  blank). Define and document a parsing rule for summing it in the totals
  row; handle blank/non-numeric values explicitly (exclude from sum with a
  documented rule, not a silent `NaN` or crash).
- `fullName`: best-effort resolution of the free-text `benchman`/`fitter`
  initials to a `User.fullName`. Vertical records have no benchman/fitter
  column at all — use the same "Unknown / not recorded" convention already
  established in `docs/HOURS_RAN.md` for that case. Document the matching
  rule (e.g. matched by `User.initials`, case-insensitive/trimmed) and what
  happens when no match is found (show the raw stored value, not blank).
- Same Saw/Benchman/date-range filter behavior and GET-parameter pattern as
  the existing report pages.

### Excluded

- Any other Power BI page not listed above.
- Editing/writing saw change records — this is a read-only log view.
- Pagination/virtualization performance work beyond what's needed to render
  the example database's ~18,000 rows reasonably; if this is a real
  performance problem, flag it rather than silently degrading correctness.

## Plan

1. Inspect the actual `deviation`, `benchman`, `fitter` values across both
   change tables to define concrete parsing/matching rules.
2. Build the row-level query (reusing existing UNION/Comment-join logic).
3. Build the page: table, totals row, filters.
4. Validate against the reference screenshot for rough parity.

## Acceptance criteria

- [ ] Page shows one row per saw change (horizontal + vertical, combined),
      with columns Date, Saw Number, Date Time On, Date Time Off, Comment,
      extraComment, deviation, fullName.
- [ ] Saw, Benchman, and date-range filters affect the displayed rows.
- [ ] A totals row sums `deviation` across all filtered rows (not just
      visible/paginated ones), with a documented, tested parsing rule for
      non-numeric/blank values.
- [ ] `fullName` resolution rule is documented; vertical rows and
      unmatched benchman/fitter values are handled explicitly, not left
      blank without explanation.
- [ ] Reuses existing data-layer/query patterns rather than duplicating them.

## Validation requirements

- Automated tests for the deviation-sum and fullName-resolution logic,
  covering at least one example of each distinct value shape found in the
  data (numeric-looking text, blank, non-numeric, unmatched initials,
  vertical record with no benchman).
- Manual comparison against the reference screenshot.
- Live verification (start the app, load the page, apply each filter) —
  Codex's sandbox cannot bind a listening socket, so the orchestrating
  session performs this step, as it did for TASK-001/002/003.

## Risks and assumptions

- The exact Power BI totals formula is unavailable; the sum-of-deviation
  interpretation is the implementer's best reading of the screenshot and
  needs human confirmation, similar to TASK-002's hours-cap situation.
- `fullName` matching by initials may be ambiguous (duplicate initials
  across staff) — document how ties are handled if encountered in the
  example data.

## Blocker

None.

## Implementation handoff

Task: TASK-004
Implementer: openai-coder (OpenAI Codex)
Date: 2026-09-22

### Changes made

- Added dynamic Node.js `/saw-changes`: all eight requested columns, shared
  bookmarkable GET filters/reset, validation/empty/unavailable states, striped
  scrolling table with sticky header/footer and full filtered deviation total.
- Preserved every event, including invalid run times and malformed deviations.
  No pagination/truncation, no duration derivation or hours cap on this log.
- Extracted the existing entity-query projection and Comment LEFT JOIN into
  changeSelect without changing entity-query behavior. New UNION ALL query
  consumes it for both sources; existing aggregate queries/pages are untouched.
- Staff query selects only initials/fullName. All access uses the unchanged
  read-only, fileMustExist, retry/close primitive. No write path, authentication,
  dependencies, commits, or Examples changes.

Files added: `src/app/saw-changes/page.tsx`,
`src/app/saw-changes/page.module.css`, `src/lib/data/saw-changes.ts`,
`src/lib/reports/saw-changes.ts`, `tests/saw-changes.test.ts`,
`tests/saw-changes-page.test.tsx`, `docs/SAW_CHANGES.md`.
Files updated: `src/lib/data/queries.ts`,
`src/components/dashboard-shell.tsx` (navigation link), `docs/DEVELOPMENT.md`,
and this task moved to review. Generated .next/tsconfig.tsbuildinfo are build
artifacts; build-regenerated next-env.d.ts restored to its original bytes.

### Investigation and rules

Read-only SQLite inspection covered both schemas, every distinct deviation and
staff value, and all normalized User.initials groups without selecting PINs.
9,015 horizontal + 8,984 vertical rows; 5,782 blank deviations, 15 malformed,
zero undated createdAt values. Strict decimal sum is **933.2345**; independent
Python Decimal sums are **403.4050 horizontal + 529.8295 vertical**.

Deviation: trim whitespace; accept complete signed decimal numbers, permitting
one comma as decimal separator. Preserve literal integer values (100, 150,
045); do not infer missing decimal points. Reject blank/null, non-finite values,
quotes, trailing signs, repeated separators and other malformed text. Specifically
exclude observed `.`, `..030`, `..055`, `.ooo`, `+/100`, `Snake`, `.150+`,
`.050+`, `.300+`, `.4"`, `'025`. Blanks and malformed values have separate visible
counts; their rows remain. Compensated sum covers all filtered rows, with no
per-row rounding; footer displays 2–6 decimals. This conservative rule avoids
silently repairing ambiguous measurements or dropping log records.

Names: trimmed benchman takes precedence; fitter only if benchman is blank.
Match trimmed/uppercased User.initials. Exactly one user with nonblank name
resolves; unmatched/missing names show raw initials plus an explanation.
Multiple matches show raw initials marked ambiguous, never arbitrary first-user
selection. Both blank, or any vertical row: Unknown / not recorded. Benchman
filter still uses benchman alone, per shared reports. Actual data: 11 nonblank
benchmen (DM 7, JP 2, JS 1, ST 1), all matched; 9,004 fully blank horizontal
staff fields. Fitters BB 2, DM 2, select-one 7 occur only alongside nonblank
benchmen. Two User records collide on KD with distinct names; no event references
KD. Synthetic tests cover collision, fitter fallback and unmatched cases.

Date is createdAt's calendar day, filtered inclusively with the shared parser.
Source on/off text is retained verbatim; no run-validity exclusion. Undated rows
are labeled and included in all history, excluded with a count for date ranges.
Rows sort newest createdAt day first, then source/formId. Missing comments use
the existing legacy fallback; empty cells are explicitly Not recorded.

### Validation performed

All commands ran from the verified repository root. Node commands used
`export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH`.

| Command | Exact result |
| --- | --- |
| `pwd` and `ls package.json` | Exit 0; requested repository path and package.json present before changes. |
| Inline `python3` baseline/schema/value inspection | Exit 0; saved hashes to /tmp/task004-baseline.json, inspected all deviation/staff values and initials collisions in mode=ro. |
| `npx vitest run tests/saw-changes.test.ts` | Exit 0; 5/5 tests, 1 file; 902 ms. Real union fields/Comment joins match independent SELECTs, all rows retained, independent scaled-decimal total, filters, observed shapes and synthetic name/undated cases. |
| `npx vitest run tests/saw-changes-page.test.tsx` | Exit 0; 3/3 tests, 1 file; 1.61 s. Actual route renders all 17,999 rows, columns, total, GET controls, each/combined filters, invalid/empty/unavailable states and navigation. Full render 741 ms, 3,375,409 bytes. |
| `npm run test:data` | Exit 0; 9/9 tests, 1 file; 813 ms. Read-only entity/join, locking, WAL and preservation regressions pass. |
| `npm test` | Exit 0; 63/63 tests, 8 files; 1.87 s. Existing 5-hour aggregate behavior unchanged; full-log render 807 ms under parallel suite load. |
| `npm run typecheck` | Exit 0; tsc --noEmit passed. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0; compiled 2.0 s, TypeScript 2.1 s, generation 299 ms. New /saw-changes dynamic alongside all existing routes; no warnings. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | Exit 1; listen EPERM: operation not permitted 127.0.0.1:3000. Sandbox cannot bind a listening socket. |
| Inline `python3` independent Decimal/staff inspection | Exit 0; horizontal 403.4050, vertical 529.8295; enumerated all malformed values, 11 nonblank benchmen, zero fitter-only records and zero KD event references. |
| `rg -n 'new Database|readonly|fileMustExist|SELECT|INSERT|UPDATE|DELETE|PRAGMA' src/lib/data` | Exit 0; only existing read-only constructor and SELECT statements; no application writes. |
| `python3 /tmp/task004-verify.py` | First run exit 1: TASK-007 independently moved from review to completed during this run. Read-only hash inspection confirmed identical bytes at its new location. Updated verification to allow that external move; rerun exit 0, all other unrelated baseline files and Examples unchanged, no sidecars, original next-env restored, lifecycle/handoff/Pending. verified. |

The initial requested read of tasks/review/TASK-003 found no file; rg located it
in tasks/completed, and it was read in full there. No test/code failures occurred. `ls tasks/completed/TASK-007* tasks/review/TASK-007*` found the completed file and reported the absent review glob; inline Python hash comparison exited 0 and verified the external move preserved identical content.
Database SHA-256 remains
`414502434cdfd26e9a4a92ce66d4e7a9f7333be4ae43f825cd6ca6224e826ec8`.

### Acceptance criteria evidence

Directly viewed the supplied screenshot. Static comparison informed top filters,
eight-column striped detail table and bottom numeric total. Screenshot total
404.11 is consistent with a possible deviation sum near the horizontal subtotal,
but does not establish its exact formula. Combined-table scope and conservative
cleanup deliberately differ from the original Power Query; no parity claim.
All acceptance behaviors have automated evidence above. The table is server-only,
with no chart or client aggregation. No rows are hidden to improve performance.

### Assumptions and deviations

Task already approved/assigned in in-progress. No redundant lifecycle move.
TASK-003 reference resolved from completed instead of the stale review path.
No feature-scope deviation. Strict parsing/name precedence and createdAt Date
semantics are documented in docs/SAW_CHANGES.md and visible calculation notes.
Acceptance checkboxes remain for independent review; acceptance is not recorded.

### Unresolved risks

- Live browser verification, desktop/mobile comparison, filter submissions/reset
  and scrolling remain unperformed because socket binding is blocked. The
  orchestrating session must independently verify them before acceptance.
- Full-history HTML is about 3.38 MB; server rendering is measured above, but
  browser DOM/memory performance and future data growth are unverified.
- Original deviation total formula remains unconfirmed. Literal integer outliers,
  rejected malformed measurements and combined Vertical scope affect totals.
- Real SMB concurrent reads remain unvalidated under the accepted ADR-001 risk.

### Documentation updated

Added docs/SAW_CHANGES.md; appended the route, source layout and verification
commands to docs/DEVELOPMENT.md. Handoff completed and task moved to
 tasks/review/TASK-004-saw-changes-detail-log.md; human acceptance remains Pending.

## Review

Not reviewed.

## Human acceptance

Pending.
