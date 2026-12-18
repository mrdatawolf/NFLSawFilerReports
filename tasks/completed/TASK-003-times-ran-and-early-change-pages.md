# TASK-003: "Times Ran vs Avg Hours" and "Early Changes" report pages

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Jarvis
Proposed date: 2026-09-21
Approved by: Patrick
Approved date: 2026-09-21
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-001, TASK-002

## Desired outcome

Reproduce the Power BI report's "Times Ran vs Avg Hours Ran" and "# times
ran vs avg early change" pages in the new dashboard.

## Context

Reference screenshots: `Examples/Time Ran Vs Average Hours.png` and
`Examples/# times ran vs avg early changes.png`. These are 2 more of the
Power BI report's 14 pages; the remaining pages are out of scope for this
task (see `docs/PROJECT.md` constraints).

Observed content to reproduce:

- **Times Ran vs Avg Hours Ran page**: a bubble chart of `# of Times Ran`
  (x-axis) vs. `Avg Hours Ran` (y-axis), one bubble per saw, bubble size
  reflecting `Avg Times Changed Early`, with a trend/reference line and
  label (e.g. an overall average annotation); a per-saw table (Saw, Total
  Times Ran, Times Changed Early, Total Hours Ran, Longest Hours Ran); a
  bar chart of Average Hours Ran by saw.
- **Early changes page**: a scatter chart of `# times Ran` vs. `Avg times
  Changed Early`, colored by saw; a per-saw table (Saw Number, Total Hours
  Ran, Times Changed Early); a second scatter of `TimeRanHours` vs. `# of
  times changed early`, colored by Saw Number.

`changedEarly` is a boolean field on `SawChangeHorizontal` /
`SawChangeVertical`. "Times changed early" and "avg times changed early"
are aggregates of this flag per saw, to be derived directly (this is more
straightforward than the hours-ran parsing in TASK-002, but still depends
on the same underlying records).

## Scope

### Included

- The two pages/views described above, built on TASK-001's data layer and
  reusing TASK-002's hours-ran/times-ran derivation logic where applicable.
- Saw, Benchman, and date-range filtering, consistent with TASK-002's pages.

### Excluded

- Any other Power BI page not listed above.
- New metrics not present in the reference screenshots.
- Root-cause/`Comment` analysis (Phase 2, not this task).

## Plan

1. Confirm the `changedEarly` aggregation matches the reference screenshots
   (per-saw counts and averages).
2. Build the bubble chart + table + bar chart for the "Times Ran vs Avg
   Hours Ran" page.
3. Build the two scatter charts + table for the "Early Changes" page.
4. Validate visually against the reference screenshots for rough parity.

## Acceptance criteria

- [ ] "Times Ran vs Avg Hours Ran" page shows the bubble chart, per-saw
      table, and bar chart described above, responsive to filters.
- [ ] "Early Changes" page shows both scatter charts and the per-saw table
      described above, responsive to filters.
- [ ] `changedEarly` aggregations (counts and averages) are covered by
      automated tests against `Examples/app-db.sqlite3`.
- [ ] Filters (Saw, Benchman, date range) behave consistently with
      TASK-002's pages.

## Validation requirements

- Automated tests for the `changedEarly` aggregation logic.
- Manual side-by-side comparison against the two reference screenshots.

## Risks and assumptions

- Exact chart types/axes/scaling are inferred from static screenshots;
  minor presentation differences from the original are acceptable as long
  as the same information is conveyed.
- Depends on TASK-002's hours-ran derivation rule being settled first.

## Blocker

None.

## Implementation handoff

Task: TASK-003
Implementer: openai-coder (OpenAI Codex)
Date: 2026-09-21

### Changes made

- Added dynamic Node.js routes `/times-ran` and `/early-changes`, wired into
  existing navigation. Both use the unchanged ReportFilters GET form and
  readFilters/benchman normalization, with inclusive createdAt ranges.
- Times report: full-width per-saw bubble plot, labeled overall average reference
  line, required five-column summary, and blue average-hours bar chart. The bar
  chart scrolls horizontally to keep saw labels readable for 922 active saws.
- Early report: full-width runs/early-average scatter, required three-column
  summary, and total-hours/early-count scatter. Stable colors identify saws
  across charts/filters, with tooltips and expandable chart-data/color-key tables.
- Reused existing responsive chart/panel/table styles and two-column lower layout
  (stacks below 850px), safe unavailable state, invalid filter and empty states.
- Added a narrow SELECT UNION ALL through the unchanged readRows primitive.
  No writes, authentication, dependency changes, git initialization or commits.
  Existing hours pages, hours derivation, filters, CSS and example files unchanged.

Files added: `src/app/times-ran/page.tsx`, `src/app/early-changes/page.tsx`,
`src/components/comparison-report.tsx`, `src/components/comparison-charts.tsx`,
`src/lib/data/early-changes.ts`, `src/lib/reports/early-changes.ts`,
`tests/early-changes.test.ts`, `tests/comparison-report.test.tsx`.
Updated: `src/components/dashboard-shell.tsx` and this task (moved to review).
Generated `.next` and `tsconfig.tsbuildinfo` are build artifacts, not deliverables.
Build-regenerated next-env.d.ts was restored to its SHA-256-verified baseline.

### Derivation and interpretation assumptions

- Every aggregate uses TASK-002's existing aggregate function, including its
  valid-run exclusions, zero-hour counting, inclusive createdAt filters, unknown
  vertical benchmen, and **8-hour per-run cap**. No parsing/filter rule was copied
  or rewritten. True-flag and known-flag subsets pass through the same function.
- Times Changed Early = count of true flags on matching valid runs. Avg Times
  Changed Early = true / known (true or false) flags on those runs, on a 0–1
  scale. Null means unknown, excluded from the denominator, not assumed false.
  No known flags yields null, displayed as Unknown and omitted from the average
  scatter. Invalid runs are excluded from early counts as well as hours/counts
  so plots compare the same population. Visible calculation notes explain this.
- Example inspection through tested SELECTs: 17,999 source changes; 17,998 valid
  runs on 922 saws; 2,644 true flags and 17,998 known flags among valid runs;
  81,190.5333333333 capped hours; run-weighted average 4.511086417009295 hours;
  one invalid run and zero undated exclusions. Synthetic coverage establishes
  null behavior even though all valid example flags are known.
- Average Hours Ran = per-saw capped hours / valid runs. The reference line is
  the run-weighted overall average under current filters, not a fitted trend
  or an unweighted mean across saws. The screenshot's formula is unavailable.
- Bubble area uses a fixed 0–1 domain mapping to 30–300 square-pixel size units
  (30 + 270 × average); a minimum keeps zero averages visible. Unknown uses
  minimum size with gray outline and retains Unknown in tooltip/data table.
  Scatter dots otherwise have fixed size. Saw colors hash database IDs and
  remain stable across filters; similar colors are distinguished by saw labels.
- The second scatter follows the task's explicit axes: summed capped hours
  (TimeRanHours) versus count of true early flags, one point per saw. The
  screenshot's near-linear pattern appears closer to total-run counts despite
  its early-change label; no undocumented metric substitution was made.
- Tables retain zero-run saws, while plots omit them because averages are
  undefined. No rounding before aggregation; display hours use two decimals
  and early averages use three. Existing absolute date controls/all-history
  default replace the reference's Last 2 Months control consistently with TASK-002.
- Recharts 3.8.0 was already installed and is permitted by ADR-001. No chart
  library or architecture change. Expandable color keys replace a crowded
  hundreds-of-saws horizontal legend without hiding chart data.

### Validation performed

All Node commands below ran from the repository root with
`export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH`.
No test/build failures occurred. Narrow tests ran before the full suite.

| Exact command | Exact result |
| --- | --- |
| `npx vitest run tests/early-changes.test.ts tests/comparison-report.test.tsx` | Exit 0; 8/8 tests, 2/2 files passed; duration 1.59 s. |
| `npm test` | Exit 0; 55/55 tests, 6/6 files passed; duration 1.68 s. Includes all existing hours, data/read-only/locking and unavailable regressions. |
| `npm run typecheck` | Exit 0; tsc --noEmit passed. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0; compilation 1863 ms, TypeScript 1868 ms, static generation 239 ms. Both new routes dynamic, alongside unchanged hours routes; no warnings. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | Exit 1: listen EPERM: operation not permitted 127.0.0.1:3000. Sandbox cannot bind a listening socket. |
| `rg -n 'new Database|readonly|fileMustExist|SELECT|INSERT|UPDATE|DELETE|PRAGMA' src/lib/data` | Exit 0; only existing readonly/fileMustExist driver constructor and SELECT statements, including the new UNION ALL. |
| `python3 /tmp/task003-verify.py` | Exit 0; unrelated baseline files and all Examples unchanged; no database sidecars; review move, handoff and Pending. acceptance verified. |

Additional inline Python validation: initial SHA-256 inventory saved to
`/tmp/task003-preserve.json` (exit 0); post-build inventory comparison (exit 0)
found only intended navigation plus generated next-env.d.ts/tsconfig.tsbuildinfo
changes; baseline-verified restoration of next-env.d.ts (exit 0).
Database SHA-256 remains
`414502434cdfd26e9a4a92ce66d4e7a9f7333be4ae43f825cd6ca6224e826ec8`.

### Acceptance criteria evidence

- Both reference screenshots were opened and viewed directly. Static comparison
  informed filters above a wide primary scatter and lower summary/secondary
  chart, chart axes, saw coloring, table columns, size encoding and reference
  annotation. The requested bar chart is implemented despite the reference's
  very thin appearance. No claim of exact Power BI numeric equivalence.
- Example-backed tests compare boolean conversion and every per-saw count/
  average against separate direct read-only SQL aggregation, correcting only
  invalid runs via the existing tested derivation. Tests compare hours/counts
  to TASK-002 under saw, benchman, date and combined filters; verify true/false/
  null, zero hours, capped runs, invalid/undated exclusions and empty averages.
- Actual route server components render with real example data; tests mock only
  client charts. Both chart kinds receive populated data; enabled GET controls,
  columns, invalid selections/date ranges, empty results, safe unavailable text
  and navigation links are checked. This does not test browser chart rendering.
- **Manual side-by-side comparison of the running implementation remains
  unperformed**, because startup is blocked by the socket restriction above.
  No live form submissions, chart hydration, tooltip interactions, mobile
  layout, or browser screenshots are claimed. The orchestrating session must
  independently verify those before acceptance. Acceptance checkboxes remain
  for independent review; no human acceptance recorded.

### Assumptions and deviations

The task was already approved/assigned in in-progress; no redundant initial
lifecycle move. No feature-scope deviation. Validation is limited by sandbox
startup restrictions. Metric interpretation choices are explicitly recorded
above and visible in the report calculation notes.

### Unresolved risks

- Live browser verification and desktop/mobile side-by-side visual comparison
  are still required outside this sandbox.
- Original Power BI formulas are unavailable; null-denominator, weighted
  reference-line, and second-scatter interpretations need domain review.
- Existing full-table in-memory processing and direct SMB concurrency risks
  remain; no live SMB environment was tested. No source records were modified.

### Documentation updated

This handoff and visible calculation/encoding notes document the two pages'
new semantics. Existing HOURS_RAN.md remains authoritative and unchanged for
shared derivation. Task moved to tasks/review/; review and human acceptance
remain pending.


## Review

Not reviewed.

## Human acceptance

Pending.
