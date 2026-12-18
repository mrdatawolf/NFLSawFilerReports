# TASK-006: "Times Ran vs Total Hours" report page

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Jarvis
Proposed date: 2026-09-22
Approved by: Patrick
Approved date: 2026-09-22
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-001, TASK-002, TASK-003 (completed)

## Desired outcome

Reproduce the Power BI report's "Times Ran vs Total Hours" page (page 7 of
14) — distinct from the already-built "Times Ran vs Avg Hours Ran" page
(`/times-ran` from TASK-003): this one plots **total**, not average, hours.

## Context

Reference screenshot: `Examples/More/Times Ran vs Total Hours.png`.

This page is easy to confuse with the existing `/times-ran` page from
TASK-003 — they are visually similar but plot different metrics. Do not
merge them or treat this as a duplicate; both are real, distinct pages in
the original report.

Observed content to reproduce:

- Filters: Saw, Benchman, and a `createdAt` "Last N Months" relative
  filter (this repo's existing absolute start/end date filter pattern is
  an acceptable substitute, consistent with how TASK-002/003 already
  replaced the same control).
- A bubble chart titled "Times Ran, Total Hours Ran and Average of Changed
  Early Count by Saw and Saw": X = Times Ran, Y = **Total** Hours Ran, one
  bubble per saw, bubble size = average changed-early count, colored by saw.
- A per-saw table: Saw Number, Total Hours Ran, Times Changed Early, Times Ran.
- A second chart, "Longest Saw Ran by Saw Number": a bar/line chart of the
  longest single run per saw, by saw number.

All underlying metrics (Total Hours Ran, Times Ran, Times Changed Early,
Longest Hours Ran) already exist in the shared hours-ran/times-ran
aggregate function built in TASK-002 and reused in TASK-003, including its
8-hour per-run cap. This task should be primarily a new page/visual
composition over existing data, not new derivation logic.

## Scope

### Included

- A new page reproducing the bubble chart, table, and "Longest Saw Ran"
  chart described above.
- Reuse of the existing hours-ran/times-ran/early-changes aggregate
  function and its 8-hour cap — do not reimplement or fork it.
- Same Saw/Benchman/date-range filter behavior and GET-parameter pattern
  as the existing report pages.

### Excluded

- Any other Power BI page not listed above.
- Re-deriving hours-ran, times-ran, or early-change metrics from scratch.
- Any write path to the database.

## Plan

1. Confirm the required per-saw fields (Total Hours Ran, Times Ran, Times
   Changed Early, Longest Hours Ran) are already exposed by the existing
   aggregate function; extend it minimally if a field is missing, rather
   than duplicating it.
2. Build the bubble chart + table + "Longest Saw Ran" chart.
3. Wire up filters consistent with existing pages.
4. Validate against the reference screenshot for rough parity.

## Acceptance criteria

- [ ] Page shows a bubble chart of Times Ran (x) vs. Total Hours Ran (y),
      one bubble per saw, sized by average changed-early count.
- [ ] Page shows a per-saw table: Saw Number, Total Hours Ran, Times
      Changed Early, Times Ran.
- [ ] Page shows a "Longest Saw Ran by Saw Number" chart.
- [ ] Saw, Benchman, and date-range filters affect all three elements.
- [ ] Metrics are computed via the existing shared aggregate function
      (including the 8-hour cap), not a separate/duplicated calculation.

## Validation requirements

- Automated tests confirming this page's displayed values match the
  existing aggregate function's output under the same filters (i.e. no
  drift between this page and `/hours-ran` or `/times-ran` for the same
  saw/filter combination).
- Manual comparison against the reference screenshot.
- Live verification (start the app, load the page, apply each filter) —
  Codex's sandbox cannot bind a listening socket, so the orchestrating
  session performs this step, as it did for TASK-001/002/003.

## Risks and assumptions

- Exact chart types/axes/scaling are inferred from a static screenshot;
  minor presentation differences are acceptable as long as the same
  information is conveyed.
- Low derivation risk since this reuses already-reviewed aggregate logic;
  the main risk is accidentally forking that logic instead of reusing it.

## Blocker

None.

## Implementation handoff

Task: TASK-006
Implementer: openai-coder (OpenAI Codex)
Date: 2026-09-22

### Changes made

- Added dynamic Node.js route `/times-ran-vs-total-hours`, a server report
  component and client charts. Wide bubble chart: Times Ran x, Total Hours Ran
  y, one point per saw with valid runs, stable saw colors and early-average size.
- Added the four-column per-saw summary in requested order and a separate blue
  longest-single-run bar chart with saw-number labels and horizontal scrolling.
  Existing responsive report-grid styles stack the lower panels on small screens.
- Shared GET Saw/Benchman/startDate/endDate controls affect all three elements;
  invalid filters, empty results, exclusion counts and safe unavailable states
  follow existing reports. Chart tooltips and expandable data tables expose values.
- Added exactly one navigation link. Existing `/times-ran`, its charts, all data
  queries, derivation functions, styles and dependencies remain unchanged.
- No authentication, database writes, git initialization or commits.

Files added: `src/app/times-ran-vs-total-hours/page.tsx`,
`src/components/total-hours-report.tsx`, `src/components/total-hours-charts.tsx`,
`tests/total-hours-report.test.tsx`, `tests/total-hours-charts.test.tsx`.
Updated: `src/components/dashboard-shell.tsx` and this task, moved to review.
Generated `.next` and `tsconfig.tsbuildinfo` are build artifacts, not deliverables.
Restored build-generated `next-env.d.ts` to its saved baseline.

### Validation performed

Verified `pwd` returned `~/Documents/Github/NFL/NFLSawFilerReports`
and `ls package.json` returned `package.json` before edits (exit 0).
Read both reference images directly and all requested guidance and task records.
Node commands used `export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH`.
All commands ran from the repository root; no work was performed in Examples.

| Command | Exact result |
| --- | --- |
| `npx vitest run tests/total-hours-report.test.tsx tests/total-hours-charts.test.tsx` (first run) | Exit 1; 2 passed, 1 failed; 1 file passed, 1 failed; 2.63 s. Test fixture chose a saw/benchman with no records in the assumed 2024 range; expected nonempty summary assertion failed. |
| Same narrow command (second run) | Exit 1; 2 passed, 1 failed; 1 file passed, 1 failed; 1.32 s. Restricting fixture selection to 2024 found no named benchman sample, causing undefined sawId. |
| `npm test` (initial run) | Exit 1; 70 passed, 1 failed across 12 files (11 passed, 1 failed); 2.07 s. Same new-test fixture failure; existing tests passed. |
| `npm run typecheck` (initial run) | Exit 0; `tsc --noEmit` passed. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0; compilation 1902 ms, TypeScript 2.0 s, static generation 291 ms; new route dynamic alongside all existing routes. |
| Same narrow command (final run) | Exit 0; 3/3 tests, 2/2 files passed; 2.55 s. Fixture now selects a valid named-benchman run and uses its actual createdAt day as an inclusive range. No application fix was needed. |
| `npm test` (final run) | Exit 0; 71/71 tests, 12/12 files passed; 2.86 s. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | Exit 1; `listen EPERM: operation not permitted 127.0.0.1:3000`. Sandbox cannot bind a listening socket. |
| `npm run typecheck` (final run) | Exit 0; `tsc --noEmit` passed after test correction and next-env restoration. |
| `python3 /tmp/task006-verify.py` | Exit 0; baseline preservation, intended changed/new files, unchanged Examples, no database sidecars, lifecycle move and Pending. acceptance verified. |

Preservation setup: inline Python saved SHA-256 inventory to
`/tmp/task006-baseline.json` and next-env contents to `/tmp/task006-next-env`
(exit 0); inline restoration of next-env also exited 0.
An initial handbook read attempted nonexistent
`docs/templates/implementation-handoff.md`; the actual
`docs/templates/implementation-report.md` was subsequently located and read.

### Acceptance criteria evidence

- Directly compared the total-hours reference with the average-hours reference:
  total chart grows into hundreds of hours, while the existing comparison uses
  average hours. New chart explicitly binds x to `times`, y to `hours`, size to
  `averageEarly`; lower bars bind to `longest`, not `averageHours`. Configuration
  tests verify these distinctions and the longest chart's 0–5 hour domain.
- Server rendering tests use the real read-only example database, mocking only
  client charts. For all history, saw-only, benchman-only, date-only and combined
  filters, every plotted saw's raw hours/count/longest exactly matches
  `aggregate(getHoursChanges(), filters)`, the `/hours-ran` calculation. Tests
  also render the actual hours route and compare its displayed table values
  with the new page, and verify both new charts receive the same filtered points.
- Early counts/averages match `aggregateEarly()` output. That unchanged function
  delegates to the shared `aggregate()` for valid-run hours and flag subsets;
  no new calculation, parser, filter rule or query was introduced.
- Full suite confirms current example totals: 17,998 valid runs,
  69,655.15000000007 hours, one invalid exclusion, zero undated exclusions.
  Per-saw maximums are checked to be no greater than 5 hours.
- GET controls, nav preservation, four-column ordering, invalid selections and
  date ranges, empty results with zero rows, and unavailable source are tested.
- Static composition follows the reference: filters, wide primary bubble plot,
  lower summary and longest chart. Live browser comparison, hydration, tooltips,
  filter submissions and mobile overflow remain unverified due to socket denial.
  Orchestrating session must perform those checks before human acceptance.

### Assumptions and deviations

- Task was already approved and assigned in in-progress; no initial lifecycle move.
- The task body's 8-hour references are stale. Direct human instructions and
  current HOURS_RAN.md require the existing **5-hour / 300-minute cap**. That
  implementation is reused unchanged; no historical task text was rewritten.
- Times Ran is a count as explicitly requested, despite date-like cells in the
  screenshot's final column. Longest chart uses bars, permitted by the task.
- Absolute inclusive createdAt dates replace relative months; all history by
  default. Benchman and unknown handling remain exactly as existing reports.
- Bubble area follows the existing comparison convention: 30 + 270 × average
  early count on a 0–1 scale. Zero/unknown retain visible minimum size; unknown
  has gray outline. Null flags are excluded from the average denominator.
- Zero-run saws remain as zeros in the table and are omitted from charts.
  Hours are rounded only for display to two decimals; early averages to three.
  Color keys replace the crowded screenshot legend, using the existing sawColor.
- Validation limitation only: live startup is sandbox-blocked. No acceptance
  checkboxes or human acceptance were marked by the implementer.

### Unresolved risks

- Orchestrating session must verify live desktop/mobile chart layout, hydration,
  filtering/bookmark/reset behavior and tooltips against the reference.
- Existing in-memory aggregation and accepted direct SMB concurrency risks
  remain unchanged; no production SMB source was tested.
- Static screenshot comparison does not establish exact Power BI numeric parity;
  current shared Horizontal+Vertical semantics are intentionally preserved.

### Documentation updated

This handoff and the page's calculation/encoding notes document the new route.
Current shared HOURS_RAN.md remains authoritative and unchanged. Task moved to
`tasks/review/TASK-006-times-ran-vs-total-hours-page.md`; independent review and
human acceptance remain pending.

## Review

Not reviewed.
