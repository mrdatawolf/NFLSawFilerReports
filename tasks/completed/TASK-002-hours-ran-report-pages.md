# TASK-002: "Hours Ran" report pages

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Jarvis
Proposed date: 2026-09-21
Approved by: Patrick
Approved date: 2026-09-21
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-001

## Desired outcome

Reproduce the Power BI report's "# Hours Ran - All Saws" and "# Hours Ran -
Saw" pages in the new dashboard, matching their filters and visuals closely
enough that a viewer familiar with the old report recognizes the same
information.

## Context

Reference screenshots: `Examples/number hours ran all saws.png` and
`Examples/number hours ran by saw.png`. These are 2 of the Power BI
report's 14 pages; the remaining pages are out of scope for this task (see
`docs/PROJECT.md` constraints).

Observed content to reproduce:

- **All Saws page**: filters for Saw, Benchman, and a date range (e.g.
  "Last N Months"); a table of per-saw `Total Times Ran`, `Total Hours
  Ran`, `Longest Hours Ran`; a "Total Hours Ran" line chart over time; an
  "Average Hours Ran" line chart over time.
- **Per-saw page**: the same filters, scoped to one saw; total times
  ran/total hours ran summary; a scatter/bubble chart of hours ran and
  minutes-on by date; a "Total Hours Ran" trend line; an "Average Hours
  Ran" trend line.

"Hours ran" and "times ran" derive from `SawChangeHorizontal` /
`SawChangeVertical` records (`timeOn`/`timeOff` per saw), which is
free-text/inconsistently formatted (see Risks below) — the implementer must
inspect actual values in `Examples/app-db.sqlite3` and define a concrete
parsing rule, not assume a clean format.

## Scope

### Included

- The two pages/views described above, built on TASK-001's data layer.
- Saw, Benchman, and date-range filtering, wired to real data (extending
  TASK-001's filter shells).
- Derivation logic for "hours ran" per saw-change record, with its parsing
  rule documented in the implementation handoff.

### Excluded

- Any other Power BI page not listed above.
- New metrics not present in the reference screenshots.
- Root-cause/`Comment` analysis (Phase 2, not this task).

## Plan

1. Inspect actual `timeOn`/`timeOff`/`createdAt` values in
   `SawChangeHorizontal`/`SawChangeVertical` for the full range of formats
   present (including known bad values like `"Invalid Date"`), and define a
   parsing/derivation rule for hours-ran and times-ran per saw.
2. Implement the data queries/aggregations for both pages.
3. Build the "All Saws" page: table + two trend charts + filters.
4. Build the per-saw page: summary + scatter chart + two trend charts +
   filters.
5. Validate visually against the reference screenshots for rough parity
   (not pixel-perfect).

## Acceptance criteria

- [ ] "All Saws" page shows a per-saw table with Total Times Ran, Total
      Hours Ran, and Longest Hours Ran, matching the reference screenshot's
      columns.
- [ ] "All Saws" page shows Total Hours Ran and Average Hours Ran trend
      charts over time.
- [ ] Per-saw page shows the same filters scoped to a single selected saw,
      with its summary numbers and trend charts.
- [ ] Saw, Benchman, and date-range filters affect the displayed data on
      both pages.
- [ ] Records with unparseable/invalid time values (e.g. `"Invalid Date"`)
      are handled explicitly (excluded with a documented rule, or shown as
      a flagged data-quality note) rather than silently producing wrong
      numbers or crashing.
- [ ] The hours-ran/times-ran derivation rule is documented in the
      implementation handoff.

## Validation requirements

- Automated tests for the hours/times-ran derivation logic, covering at
  least one example of each distinct date/time format found in the data.
- Manual side-by-side comparison against the two reference screenshots.

## Risks and assumptions

- `timeOn`/`timeOff`/`createdAt` values in the example database are
  inconsistently formatted (e.g. `"5:00 AM"`, `"06/22/22, 07:55 AM"`,
  `"Invalid Date"`). The exact original Power BI derivation logic is not
  available to us — the implementer is deriving a reasonable rule from the
  data itself, not reverse-engineering the original `.pbix` calculation.
  Document any assumption here so the human can confirm it matches
  expectations.
- Exact chart types/axes are inferred from static screenshots; minor
  presentation differences from the original are acceptable as long as the
  same information is conveyed.

## Blocker

None.

## Implementation handoff

Task: TASK-002
Implementer: openai-coder (OpenAI Codex)
Date: 2026-09-21

### Changes made

- Added dynamic Node.js routes `/hours-ran` and `/hours-ran/saw`, using the
  TASK-001 layout, Saw query, safe unavailable state, and read-only retry layer.
- All-saw report contains Saw Number, Total Times Ran, Total Hours Ran, Longest
  Hours Ran, plus daily total/average line charts. The single-saw page contains
  that saw's summary, daily hours/minutes bubble chart, and both trend charts.
- Enabled Saw, Benchman, and inclusive createdAt start/end filters on reports
  using bookmarkable GET forms. Single-saw defaults to the first sorted saw;
  summary links preserve filters. Added validation, empty results, reset links,
  accessible daily chart tables, and explicit exclusion counts.
- Added a narrow SELECT UNION ALL of both change tables, using the existing
  readRows primitive unchanged. No writes, ORM, authentication, TASK-003 visuals,
  git initialization, or commits.
- Added Recharts 3.8.0 with npm lockfile updates. Blue line/bubble charts,
  Date On axes, left summary/right chart arrangement and responsive stacking
  follow the reference composition. Home navigation/text now points to reports;
  the home filter shell remains disabled.

Files added: `src/app/hours-ran/page.tsx`,
`src/app/hours-ran/saw/page.tsx`, `src/components/hours-report.tsx`,
`src/components/hours-charts.tsx`, `src/lib/data/hours-ran.ts`,
`src/lib/reports/hours-ran.ts`, `tests/hours-ran.test.ts`,
`tests/hours-report.test.tsx`, `docs/HOURS_RAN.md`.
Files updated: `src/components/report-filters.tsx`,
`src/components/dashboard-shell.tsx`, `src/app/page.tsx`,
`src/app/globals.css`, `tests/unavailable.test.tsx` (home copy assertion),
`package.json`, `package-lock.json`, `docs/DEVELOPMENT.md`, and this task.
Generated `.next`/TypeScript build artifacts are not source deliverables.

### Hours-ran / times-ran derivation and inspection

Read-only Python inspection covered every timeOn/timeOff/createdAt value in both
change tables: 9,015 horizontal and 8,984 vertical rows. Actual formats:
clock-only `h:mm AM/PM`; `MM/DD/YY, hh:mm AM/PM`; createdAt `M/D/YYYY`,
`M/D/YYYY, h:mm:ss AM/PM`, and `MM/DD/YY, hh:mm AM/PM`, including padded and
unpadded components, extra whitespace and U+202F before PM. One vertical row has
literal `Invalid Date` in both endpoints. Form.date was inspected too (including
one malformed three-digit year), but is deliberately not used as a fallback.

Explicit parser normalizes whitespace, validates US calendar/12-hour clock
components, maps YY to 2000–2099, and performs wall-clock arithmetic in UTC
containers without host timezone/DST conversion. No native parsing of source
strings. Each row is one run, with no cross-table deduplication. Both endpoints
must have times, and both must be dated or both clock-only. Clock-only values
anchor to createdAt's date; an earlier clock-only end rolls forward one day.
Dated endpoints retain actual day differences; negative durations are excluded.
Equal endpoints are valid zero-hour runs. Invalid endpoints, mixed pairs and
invalid/missing createdAt exclude the record from both hours and count.

Hours = elapsed milliseconds / 3,600,000. Per saw: count, sum, maximum. Per
Date On: sum and sum/count; bubble area represents minutes = daily hours × 60.
Rounding is display-only (two decimals). No duration cap or downtime deduction.
Date range uses createdAt inclusively, while chart X uses start date. Blank dates
mean all history. Benchmen are trimmed/uppercased; vertical records (no benchman
column) and blank horizontal values are Unknown / not recorded. Named benchman
filters exclude unknowns. All filters combine with AND. Invalid run counts are
scoped to the selected filters; undated counts are explicitly outside date-range
filtering because their date membership is unknowable.

Example all-history result: **17,998 valid runs, 113,378.6667 hours, 1,053 daily
buckets, one invalid exclusion, zero undated rows**. Separate duration inspection
found **453 dated runs over 24 hours; maximum 312.2667 hours**. This is an explicit
uncapped elapsed-time interpretation, not a claim of exact Power BI equivalence.

### Validation performed

Tests/types/build/start commands used Node v24.16.0 via:
`export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH`.

| Command | Exact result |
| --- | --- |
| `npx vitest run tests/hours-ran.test.ts` | 28/28 passed; 138 ms. Narrowest suite first. Observed timestamp examples, invalid dates/clocks, noon/midnight, zero duration, overnight, multi-day/reversed/mixed pairs, filters, exclusions, weighted daily averages, URL validation. |
| `npm run typecheck` | Passed, exit 0 before integration/build; repeated after build, also exit 0. |
| `npx vitest run tests/hours-report.test.tsx` | 3/3 passed; 1.20 s. Parses every actual source value except known Invalid Date, checks finite aggregates, renders real report server components with client charts mocked, enabled GET filters, single-saw selection, empty/invalid states, missing-source handling on both views. |
| `npm run test:data` | 9/9 passed; 756 ms. Existing source/read-only/locking/WAL regression suite. |
| `npm test` | 46/46 passed across four files; 1.19 s. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Passed, exit 0, no warnings. Dynamic `/`, `/hours-ran`, `/hours-ran/saw`; framework static not-found page. Compilation, TypeScript and generation succeeded. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | Failed, exit 1: `listen EPERM: operation not permitted 127.0.0.1:3000`. Sandbox cannot bind a listening socket. |
| `NEXT_TELEMETRY_DISABLED=1 npm start` | Failed, exit 1: same socket EPERM. |
| `node /tmp/task001-browser-check.cjs` | Failed, exit 1 at Chromium launch: `setsockopt: Operation not permitted`, SIGTRAP. Reused the existing launch probe; it never reached its old home-page assertions. No browser/page inspection claimed. |
| `rg -n 'new Database\|readonly\|fileMustExist\|SELECT\|INSERT\|UPDATE\|DELETE\|PRAGMA' src/lib/data` | Only existing read-only/fileMustExist constructor and SELECT statements, including the new UNION ALL query. |
| Inline `python3` read-only schema/format inspection | Passed; enumerated all source format shapes and counts using SQLite URI `mode=ro`, plus Form.date context. No source writes. |
| Inline `python3` duration inspection with `datetime.strptime` | Passed; 17,990 dated pairs, 453 over 24 h, maximum 312.26666666666665 h. |
| Inline `python3` SHA-256 preservation check using `/tmp/task002-preserve.json` | Passed; every Examples file and every approved task unchanged, no Examples WAL/SHM sidecars. |

Example database SHA-256 before/after:
`414502434cdfd26e9a4a92ce66d4e7a9f7333be4ae43f825cd6ca6224e826ec8`.

Dependency setup commands and intermediate failures (no code/test failures):

- `npm cache ls echarts recharts --cache /tmp/task001-npm-cache`: found the
  cached Recharts 3.8.0 archive.
- Node-24 `npm install recharts@3.8.0 --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund`:
  failed ENOTCACHED, missing registry metadata.
- `node /tmp/task002-cache.cjs`: passed, reconstructed metadata for 49 dependency
  names from existing archives in the temporary cache, adapting TASK-001's helper.
- Node-24 `npm install recharts@3.8.0 --save-exact --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund`:
  still failed ENOTCACHED for Recharts metadata.
- Node-24 `npm install https://registry.npmjs.org/recharts/-/recharts-3.8.0.tgz --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund`:
  failed ENOTCACHED for @reduxjs/toolkit metadata.
- System npm `npm install recharts@3.8.0 --save-exact --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund`:
  passed, added 39 packages. Final package.json pins registry Recharts 3.8.0,
  not a local archive. No dependency source code was changed. Existing Node-24
  native SQLite driver remained usable as demonstrated by tests/build.

### Acceptance criteria evidence

Both reference screenshots were opened and viewed directly before implementation.
Implemented matching table columns, blue total/average trends, Date On axes,
per-saw summary and hours/minutes bubble plot, with all filter values submitted
together to real aggregation. Automated parsing/filter/aggregation and server
render checks pass. Explicit visible exclusion counts and durable parsing rules
cover invalid data handling.

**Manual side-by-side comparison of a running implementation remains unperformed**:
server socket binding and Chromium launch are sandbox-blocked. Static reference
inspection and server markup tests do not establish live form navigation,
hydration, tooltip behavior, responsive rendering, or visual parity. The
orchestrating session must verify both routes in a browser before acceptance.
Acceptance checkboxes remain for independent review; no acceptance recorded.

### Assumptions and deviations

- Already assigned/approved in `tasks/in-progress/`; no redundant lifecycle move
  before implementation.
- Retain full calendar elapsed durations, including the long-run outliers above.
  Human must confirm this against expected shift accounting: the screenshot's
  apparent five-hour ceiling cannot be reproduced responsibly without its rule.
- Date filters use createdAt as labeled in references; charts use Date On.
  Absolute start/end controls implement the required range, without a relative
  “Last N Months” preset. Default is all history, not the screenshot's two months.
- Daily arithmetic average implements the requested metric despite the per-saw
  screenshot apparently labeling that axis as a count. Bubble minutes are
  elapsed hours × 60; source has no independent minutes-on field.
- Missing days are omitted; lines connect observed days. Zero-run saws remain in
  the summary. Initial single-saw selection is the first sorted database saw.
- Recharts respects the existing ADR. Only validation/environment and documented
  source-interpretation limitations remain; no TASK-003 features implemented.

### Unresolved risks

- Browser/live startup/visual checks remain required outside this sandbox.
- Original Power BI formulas are unavailable. Long dated runs, mill timezone/DST,
  clock-only overnight assumptions, zero-hour counts and minute bubble semantics
  need domain confirmation. No values are silently clamped to match screenshots.
- Full change/saw reads and in-memory aggregation are adequate for this example;
  growth and accepted real SMB concurrency/locking risks remain unvalidated.
- Named benchmen cannot include vertical records without an additional approved
  attribution source. Uppercasing does not merge different aliases.
- Online clean installation was not repeated; existing environment/cache was used.

### Documentation updated

`docs/HOURS_RAN.md` describes parsing, filters, totals and interpretation limits;
`docs/DEVELOPMENT.md` reflects routes, chart dependency and testing workflow.
This completed implementation handoff accompanies movement to `tasks/review/`.
TASK-003 and all example files are unchanged. Independent review and human
acceptance remain pending.

### Requested revision: eight-hour single-shift cap (2026-09-21)

Changes made: `deriveRun` now clamps computed elapsed hours with
`Math.min(duration / 3600000, 8)` after existing validation/overnight handling
and before aggregation. All totals, daily averages, longest runs and derived
minutes consume this value; valid run counts are unchanged. Parsing, exclusions,
filters and read-only data access remain unchanged. Updated the visible report
calculation note and `docs/HOURS_RAN.md` to explain the human-specified shift cap.
Updated derivation expectations and added boundary, multi-day, clock-only
overnight and aggregation/count regression coverage in `tests/hours-ran.test.ts`.
This revision supersedes the original handoff's uncapped-duration statements;
all original handoff content is retained above.

Validation commands below ran from the repository root with
`export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH` for Node commands.

| Command | Exact result |
| --- | --- |
| `npx vitest run tests/hours-ran.test.ts` | Exit 0; 29/29 tests passed, 1 file; 202 ms. Narrowest suite first. |
| `npx vitest run tests/hours-report.test.tsx` | Exit 0; 3/3 tests passed, 1 file; 1.73 s. |
| `npm run test:data` | Exit 0; 9/9 tests passed, 1 file; 1.04 s. |
| `npm test` | Exit 0; 47/47 tests passed, 4 files; 1.50 s. |
| `npm run typecheck` | Exit 0; strict TypeScript check passed. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0; compilation, TypeScript and page generation passed; both hours-ran routes dynamic. |
| `node /tmp/task002-cap-totals.cjs` | First probe exited 0 but its temporary TypeScript transpilation used the default ES5 target, producing empty Map spreads (0 hours, null longest, 0 days); discarded those aggregate results. Corrected the probe to target ES2022 and reran the same command, exit 0, yielding the before/after figures below. No application change was needed. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | Exit 1: `listen EPERM: operation not permitted 127.0.0.1:3000`. Sandbox cannot bind a listening socket; live verification remains with the orchestrating session. |
| `python3 /tmp/task002-cap-preserve.py` | First run exited 1 because the build regenerated `next-env.d.ts`; restored its original contents (verified against the baseline hash). Rerun exit 0; original handoff preserved, lifecycle move and Pending. acceptance verified; unrelated snapshot files, Examples and TASK-003 unchanged; no Examples WAL/SHM sidecars. |

Read-only all-history comparison used the saved original derivation module and
revised module against the same SELECT UNION ALL result, opening SQLite with
`readonly: true, fileMustExist: true`:

| Metric | Before | After |
| --- | ---: | ---: |
| Total Times Ran | 17,998 | 17,998 |
| Sum of hours | 113,378.66666666674 | 81,190.5333333333 |
| Maximum Longest Hours Ran | 312.26666666666665 | 8.0 |
| Derived runs over 24 hours | 453 | 0 |
| Derived runs over 8 hours | 1,930 | 0 |
| Date On buckets | 1,053 | 1,053 |
| Invalid exclusions / undated rows | 1 / 0 | 1 / 0 |

The 453 raw source outliers still exist unchanged and still count; each now
contributes exactly 8 hours. Database SHA-256 remains
`414502434cdfd26e9a4a92ce66d4e7a9f7333be4ae43f825cd6ca6224e826ec8`.
No deviations from the requested rule, authentication changes, database write
paths, TASK-003 changes, or commits. Remaining limitation: live testing of this
revision is sandbox-blocked as above. Task returned to `tasks/review/` for
independent review; human acceptance remains `Pending.`.

## Review

Task: TASK-002
Reviewer: Patrick (human), verified live by orchestrating session
Date: 2026-09-21
Outcome: Changes required

### Contract and acceptance review

All stated acceptance criteria were independently verified against the running
app (not just Codex's own report, whose sandbox could not bind a socket to
test this): `/hours-ran` and `/hours-ran/saw` both return HTTP 200 with real
data; the all-saws table has the correct columns (Saw Number, Total Times
Ran, Total Hours Ran, Longest Hours Ran); Saw/Benchman/date-range filters
demonstrably change the rendered output; the single-saw page's Total Times
Ran matches the corresponding all-saws row; chart containers
(`recharts-responsive-container`) render.

### Validation reviewed or performed

Started `npm run dev`, fetched both routes, diffed filtered vs. unfiltered
HTML output for saw/benchman/date filters, cross-checked a single-saw drill
down against its all-saws row, confirmed chart container markup, then
stopped the server. This supplements, not replaces, Codex's own 46/46
automated test results reported in the Implementation handoff above.

### Findings

- **Severity: Human decision required.** The hours-ran derivation
  (`docs/HOURS_RAN.md`) is uncapped elapsed wall-clock time. The real
  database contains 453 dated runs exceeding 24 hours, with a maximum of
  ~312.27 hours. This does not match the mill's actual operation and was
  flagged explicitly by the implementer as needing domain confirmation.

### Regression and security assessment

No regressions found in TASK-001 behavior (home page, data-unavailable
state) during manual spot checks. No write path introduced. No
authentication introduced (consistent with ADR-001).

### Recommendations

Cap per-run elapsed hours at **8 hours maximum** (typical single shift),
per human decision below, rather than leaving it uncapped or excluding
long-duration records outright. Any run whose computed elapsed duration
exceeds 8 hours should be clamped to exactly 8 hours for hours-ran totals,
averages, and the "Longest Hours Ran" figure — the run still counts toward
Total Times Ran; only its hours contribution is capped. Update
`docs/HOURS_RAN.md` to document this cap explicitly, and add test coverage
for a run that would otherwise exceed it.

### Human decisions required

- Resolved: cap per-run hours-ran at 8 hours maximum (single-shift length).
  This is a requested change, not an acceptance of the current uncapped
  behavior. Task returned to `tasks/in-progress/` for this fix.

## Human acceptance

Pending.
