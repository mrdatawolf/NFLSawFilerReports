# TASK-005: "Side Grinding" report page

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Jarvis
Proposed date: 2026-09-22
Approved by: Patrick
Approved date: 2026-09-22
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-001 (completed)

## Desired outcome

Reproduce the Power BI report's "Side Grinding" page (page 5 of 14): a
filterable, row-level table of side-grinding measurements.

## Context

Reference screenshot: `Examples/More/side grinding.png`. This is the
simplest of the three newly supplied pages — a direct table over the
`SideGrinding` table with no aggregation.

Observed content to reproduce:

- Filters: Saw, Benchman, and a `createdAt` date range (this repo's
  existing absolute start/end date filter pattern).
- A row-level table, columns: createdAt, Saw, Left Clearance, Right
  Clearance, Kerf. These map directly to `SideGrinding.createdAt`,
  `Saw.sawNumber` (via `sawId`), `sideClearanceLeft`, `sideClearanceRight`,
  `kerf` — all stored as TEXT in the source; no numeric aggregation is
  shown on this page, so no parsing rule is required beyond display
  formatting.
- The "Benchman" filter on this page most likely maps to `SideGrinding`'s
  `filer` column (the table has no `benchman` column) — confirm this
  against the schema and document it; do not silently rename the field
  without noting the mapping.

## Scope

### Included

- A new page reproducing the table and filters described above.
- A typed, read-only query for `SideGrinding` joined to `Saw` for the saw
  number (following TASK-001's existing query patterns and driver/retry
  conventions — do not introduce a new database-access approach).
- Same Saw/date-range filter behavior and GET-parameter pattern as the
  existing report pages. Clarify in the implementation handoff whether the
  "Benchman" filter binds to `filer` (see above) and, if so, whether the
  label should stay "Benchman" (matching the screenshot) or become "Filer"
  in this repo's UI — note the choice made and why.

### Excluded

- Any other Power BI page not listed above.
- Any write path to `SideGrinding` or any other table.
- Aggregation, charts, or totals not present in the reference screenshot.

## Plan

1. Confirm the `SideGrinding` → filter-field mapping (in particular
   Benchman vs. `filer`).
2. Build the typed read-only query.
3. Build the page: table + filters.
4. Validate against the reference screenshot for rough parity.

## Acceptance criteria

- [ ] Page shows one row per `SideGrinding` record, columns createdAt, Saw,
      Left Clearance, Right Clearance, Kerf.
- [ ] Saw and date-range filters affect the displayed rows.
- [ ] The Benchman-equivalent filter is implemented against the correct
      underlying column and its mapping is documented.
- [ ] Reuses existing data-layer/query patterns rather than duplicating them.

## Validation requirements

- Automated tests for the query against `Examples/app-db.sqlite3`.
- Manual comparison against the reference screenshot.
- Live verification (start the app, load the page, apply each filter) —
  Codex's sandbox cannot bind a listening socket, so the orchestrating
  session performs this step, as it did for TASK-001/002/003.

## Risks and assumptions

- Low risk; this page has no derivation ambiguity comparable to hours-ran
  or the Saw Changes totals row.

## Blocker

None.

## Implementation handoff

Task: TASK-005
Implementer: openai-coder (OpenAI Codex)
Date: 2026-09-22

### Changes made

- Added dynamic Node.js `/side-grinding`, the five specified columns and shared
  GET Saw/Benchman/inclusive date filters, reset, invalid/empty/unavailable states.
- Added an explicit typed SELECT with Saw LEFT JOIN through unchanged readRows;
  all 506 example records retained, including duplicate events. No numeric
  parsing, aggregation, chart, totals, authentication or database write path.
- Added pure filtering using shared date parsing, validation and staff keys;
  minimal navigation link and local scroll/table CSS. Existing report query and
  derivation code is unchanged.
- Added two data/filter tests and three actual route-render tests. Updated the
  development guide with field mapping, display/filter rules and smoke checks.

Files added: `src/app/side-grinding/page.tsx`,
`src/app/side-grinding/page.module.css`, `src/lib/data/side-grinding.ts`,
`src/lib/reports/side-grinding.ts`, `tests/side-grinding.test.ts`,
`tests/side-grinding-page.test.tsx`.
Files updated: `src/components/dashboard-shell.tsx` (one link only),
`docs/DEVELOPMENT.md`, and this task moved to review. Generated `.next/` and
`tsconfig.tsbuildinfo` are build artifacts; next-env.d.ts restored to its exact
baseline bytes. No repository initialization, commits or dependency changes.

### Investigation, assumptions and mapping decision

Read the task in full and all required guidance; task was already approved,
assigned and in-progress. The requested TASK-004 review path did not exist;
located and read its completed copy instead. No scope deviation.

Directly inspected the reference image. It shows Saw, Benchman, createdAt range
and the requested five-column striped detail table, without charts/totals.
Kept **Benchman** to match that reference and reuse the existing filter control.
Its `benchman` GET value explicitly maps to **SideGrinding.filer**, not a renamed
schema field. SQLite mode=ro inspection confirmed required TEXT filer and no
benchman column. Options and matching trim/uppercase filer using benchmanKey;
blank values map to Unknown / not recorded. No User join/name inference. The
mapping is stated in the UI, filtering code, development guide and this handoff.

Read-only schema inspection found 506 SideGrinding records and zero missing Saw
matches. The LEFT JOIN nevertheless preserves future unmatched records with a
raw sawId fallback. All measurement TEXT, including whitespace, blanks and
malformed values, is preserved verbatim. Dates use the shared wall-clock calendar
parser and display YYYY-MM-DD; invalid dates are labeled, retained for all history,
and excluded if either date bound is supplied. Inclusive bounds match existing
pages. Newest createdAt day first, then formId; no deduplication or pagination.

### Validation performed

All commands ran from the verified requested repository root. Node commands used
`export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH`.

| Command | Exact result |
| --- | --- |
| `pwd` and `ls package.json` | Exit 0; `~/Documents/Github/NFL/NFLSawFilerReports` and `package.json` present before changes. |
| Inline `python3` schema/baseline inspection | Exit 0; mode=ro schema confirmed filer/no benchman, 506 rows, 0 missing Saw joins; saved baseline hashes in `/tmp/task005-before.json`. |
| `npx vitest run tests/side-grinding.test.ts` | Exit 0; 2/2 tests, 1 file passed, 266 ms. Independent source/Saw comparison, each/combined real-data filters, inclusive bounds, duplicate/invalid-date/blank-person/text cases, source SHA-256 preservation. |
| `npx vitest run tests/side-grinding-page.test.tsx` | Exit 0; 3/3 tests, 1 file passed, 456 ms. All 506 rows/five columns, selected GET controls/reset/nav/mapping, each/combined filters, invalid/empty/safe unavailable states. |
| `npm test` | Exit 0; 68/68 tests, 10 files passed, 2.00 s. Includes existing read-only, retry, locking, WAL and all report regressions. |
| `npm run typecheck` | Exit 0; `tsc --noEmit` passed without errors. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0; compilation 2.0 s, TypeScript 2.1 s, generation 285 ms; dynamic `/side-grinding` alongside all existing routes; no warnings. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | Exit 1; `Error: listen EPERM: operation not permitted 127.0.0.1:3000` (errno -1, syscall listen). Sandbox cannot bind a listening socket. |
| `rg -n 'new Database|readonly|fileMustExist|SELECT|INSERT|UPDATE|DELETE|PRAGMA' src/lib/data` | Exit 0; existing read-only constructor and SELECT-only application queries. |
| Inline `python3` intermediate baseline comparison | Exit 0; only navigation and build-generated next-env.d.ts differed before documentation updates. Restored next-env using an exact baseline SHA-256 assertion (exit 0). |
| `python3 /tmp/task005-verify.py` | Exit 0; unrelated baseline files and all Examples unchanged, no database sidecars, six new source/test files, only intended nav/docs/task changes, review lifecycle/handoff/Pending. verified. |

No test failures occurred. Initial reference-file read reported
`cat: tasks/review/TASK-004-saw-changes-detail-log.md: No such file or directory`;
resolved to completed as noted above. Database SHA-256 remains
`414502434cdfd26e9a4a92ce66d4e7a9f7333be4ae43f825cd6ca6224e826ec8`.

### Acceptance criteria evidence

Automated source comparison establishes one row per record, joined saw number
and unchanged measurement values. Filter tests verify actual selected identities
and inclusive boundaries, while route-render tests verify displayed row counts
and selected values. Mapping is documented above and in the UI. Query execution
reuses unchanged connection flags, close and retry behavior.

Direct screenshot inspection informed the five-column order, top filters and
striped scrollable table. Static rendering validates structure; no claim of live
visual parity is made. Acceptance checkboxes are left for independent review.

### Unresolved risks

- Live HTTP/browser verification is blocked by socket restrictions. The
  orchestrating session must check live filter submission/reset/bookmarks and
  desktop/mobile scrolling/visual layout before acceptance.
- Real SMB concurrent-reader behavior remains unvalidated per accepted ADR-001.
  Full-history rendering follows existing conventions; future growth is untested.

### Documentation updated

Appended Side Grinding behavior/commands to docs/DEVELOPMENT.md and completed
this handoff. Moved task to tasks/review/TASK-005-side-grinding-page.md.
Independent review and human acceptance remain pending.

## Review

Not reviewed.

## Human acceptance

Pending.
