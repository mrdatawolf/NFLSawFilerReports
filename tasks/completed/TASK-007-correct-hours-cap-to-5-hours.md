# TASK-007: Correct per-run hours-ran cap to 5 hours (300 minutes)

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Jarvis
Proposed date: 2026-09-22
Approved by: Patrick
Approved date: 2026-09-22
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-002, TASK-003 (completed)

## Desired outcome

Replace the current 8-hour-per-run cap (introduced as a TASK-002 review
fix, before the original Power BI formulas were available) with the actual
original value: 5 hours (300 minutes), confirmed directly from the source
Power Query M code.

## Context

See `docs/POWERBI_FORMULAS.md`, section "`Saw Change` (the combined query
feeding the report's hours/times visuals)". The original query computes
`Total Minutes ON` as `if Duration.TotalMinutes([timeOff]-[timeOn]) < 300
then Duration.TotalMinutes(...) else 300` — an exact 300-minute (5-hour)
cap. This is what the `TimeRanHours` DAX measure divides by 60. The human
was previously asked to pick a cap without this information and chose 8
hours; now that the real value is known, the human explicitly decided to
switch to 5 hours to match the original.

Separately, the same conversation surfaced that the original report's
Horizontal/Vertical join silently drops Vertical data from these metrics.
The human explicitly decided **not** to replicate that limitation — this
task does not touch that; the existing Horizontal+Vertical union stays as
is. Do not change scope beyond the cap value.

## Scope

### Included

- Change the per-run cap from 8 hours to 5 hours (300 minutes) everywhere
  it is applied (hours-ran derivation used by `/hours-ran`, `/hours-ran/saw`,
  `/times-ran`, `/early-changes`).
- Update `docs/HOURS_RAN.md` to state the 5-hour/300-minute cap and cite
  `docs/POWERBI_FORMULAS.md` as the source of truth, replacing the
  "human-specified, matches single-shift length" rationale for 8 hours.
- Update or add tests covering the new cap boundary (a run of exactly 300
  minutes stays uncapped; a run of 301+ minutes clamps to exactly 5.0 hours).
- Report new all-history totals (sum of hours, longest run) the same way
  TASK-002's 8-hour fix did, so the human can see the effect.

### Excluded

- Any change to the Horizontal+Vertical union scope — keep combining both
  tables for these metrics, per the human's explicit decision.
- Any other derivation/filtering rule (invalid-record exclusion, clock-only
  handling, benchman/date filtering, etc.) — narrow, targeted fix only.
- The `/side-grinding`, `/saw-changes` (detail log), and other not-yet-built
  pages (TASK-004/005/006) — unaffected by this change since they don't
  exist yet; whoever implements them should simply use the corrected cap
  from the start.

## Plan

1. Locate the single source of the 8-hour cap constant in the codebase
   (introduced during the TASK-002 review fix) and change it to 5 hours /
   300 minutes.
2. Update `docs/HOURS_RAN.md`.
3. Update/add test coverage for the new boundary.
4. Run the full test suite, typecheck, and build.
5. Update the task's own Implementation handoff and move it to
   `tasks/review/`.

## Acceptance criteria

- [ ] No individual run contributes more than 5.0 hours (300 minutes) to
      Total Hours Ran, Average Hours Ran, or Longest Hours Ran, anywhere
      in the app.
- [ ] A run of exactly 300 minutes is not clamped (boundary is inclusive of
      300, exclusive above it, matching the original `< 300` condition).
- [ ] Total Times Ran / run counts are unaffected by the cap value change.
- [ ] docs/HOURS_RAN.md documents the 5-hour cap and cites
      docs/POWERBI_FORMULAS.md.
- [ ] All previously passing tests still pass; new test(s) cover the 300-minute
      boundary.
- [ ] The Horizontal+Vertical union is unchanged.

## Validation requirements

- Run the full existing test suite (`npm test`, `npm run test:data`,
  `npm run typecheck`, `npm run build`) — all must pass.
- Report before/after all-history totals (sum of hours, longest run)
  demonstrating the new cap took effect, the same way the TASK-002 8-hour
  fix did.
- Live verification (start the app, load `/hours-ran`, `/hours-ran/saw`,
  `/times-ran`, `/early-changes`, confirm no Longest Hours Ran value
  exceeds 5.0) — Codex's sandbox cannot bind a listening socket, so the
  orchestrating session performs this step, as it did for prior tasks.

## Risks and assumptions

- Low risk; this is a single-constant change with existing, already-tested
  clamping logic (the 8-hour cap mechanism itself was already implemented
  and tested in TASK-002's review fix — only the threshold value changes).

## Blocker

None.

## Implementation handoff

Task: TASK-007
Implementer: openai-coder (OpenAI Codex)
Date: 2026-09-22

### Changes made

Changed only `Math.min(duration / 3600000, 8)` to
`Math.min(duration / 3600000, 5)` in the shared derivation. Updated the two
visible calculation notes to 5 hours / 300 minutes, retargeted existing cap
tests and dependent early-change expectations, and documented the source in
`docs/HOURS_RAN.md`. No parsing, invalid-record, clock-only/dated, filtering,
Horizontal+Vertical union, authentication or database-access logic changed.

Files changed: `src/lib/reports/hours-ran.ts`,
`src/components/hours-report.tsx`, `src/components/comparison-report.tsx`,
`tests/hours-ran.test.ts`, `tests/early-changes.test.ts`,
`docs/HOURS_RAN.md`, and this task (moved to review).

### Validation performed

Commands ran from the verified repository root. All Node validation commands
used `export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH`.
Initial environment inspection reported system Node v20.19.2 / npm 9.2.0;
validation used the project's existing Node 24 installation. No installs or commits.

| Command | Exact result |
| --- | --- |
| `pwd && ls package.json && cat CLAUDE.md` | Exit 0; correct repository path and package.json present; handbook read before changes. |
| `sha256sum Examples/app-db.sqlite3 src/lib/data/hours-ran.ts` | Exit 0 before and after; hashes below unchanged. |
| `node /tmp/task007-totals.cjs` | Exit 0; before/after output below. |
| `npx vitest run tests/hours-ran.test.ts` | Exit 0; 29/29 passed, 1 file, 216 ms. Narrowest tests first. |
| `npx vitest run tests/hours-report.test.tsx` | Exit 0; 3/3 passed, 1 file, 1.33 s. |
| `npm run test:data` | Exit 0; 9/9 passed, 1 file, 790 ms. |
| `npm test` | Exit 0; 55/55 passed, 6 files, 1.76 s. |
| `npm run typecheck` | Exit 0; `tsc --noEmit` passed. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0; compiled in 2.5 s, TypeScript in 2.0 s, generated 2/2 static pages in 272 ms; all four report routes dynamic. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | Exit 1; `listen EPERM: operation not permitted 127.0.0.1:3000`. |
| `cmp next-env.d.ts /tmp/task007-baseline/next-env.d.ts` | Exit 1; build/start regenerated the file, differing at byte 98, line 3. Restored original with `cp /tmp/task007-baseline/next-env.d.ts next-env.d.ts` (exit 0). |
| `diff -u /tmp/task007-baseline/hours-ran.ts src/lib/reports/hours-ran.ts` | Exit 1 (expected difference); only cap literal 8 → 5. |
| `rg -n '8 hours|eight hours|8-hour|81190|81,190' src tests docs/HOURS_RAN.md` | Exit 1 (no matches); no stale 8-hour cap claims in active code/tests or HOURS_RAN.md. |
| `python3 /tmp/task007-verify.py` | Exit 0; single-literal derivation change, database and UNION query hashes unchanged, next-env restored, no database sidecars, review move, handoff and Pending. acceptance verified. |

### Acceptance criteria evidence

The temporary totals probe transpiled the saved before module and current module
with TypeScript targeting ES2022/CommonJS, called each module's real `aggregate`
and `deriveRun`, and used identical all-history rows from:

```sql
SELECT sawId,timeOn,timeOff,createdAt,benchman FROM SawChangeHorizontal
UNION ALL
SELECT sawId,timeOn,timeOff,createdAt,NULL AS benchman FROM SawChangeVertical
```

SQLite opened with `readonly: true, fileMustExist: true` and closed in `finally`.
Filters were `{saw:'',benchman:'',startDate:'',endDate:''}`. Sum of hours is the
sum of saw-summary hours; longest is the maximum saw-summary longest value.

| Metric | Before (8 hours) | After (5 hours) |
| --- | ---: | ---: |
| Valid runs / Total Times Ran | 17,998 | 17,998 |
| Sum of hours | 81190.5333333333 | 69655.15000000007 |
| Maximum Longest Hours Ran | 8.0 | 5.0 |
| Derived runs over 5 hours | 8,382 | 0 |
| Date On buckets | 1,053 | 1,053 |
| Invalid exclusions / undated rows | 1 / 0 | 1 / 0 |

Boundary assertions cover 299 minutes (299/60 hours), exactly 300 minutes
(unchanged 5.0 hours), and 301 minutes (reduced to 5.0 hours), plus multi-day
and overnight capped runs. The original `< 300` expression takes its else branch
at equality but returns the same 300 minutes; no duration reduction occurs there.
Aggregation assertions verify totals, averages, maxima, minutes and run counts.
Downstream early-change and report-render suites pass with corrected totals.

Database SHA-256:
`414502434cdfd26e9a4a92ce66d4e7a9f7333be4ae43f825cd6ca6224e826ec8`.
Unchanged `src/lib/data/hours-ran.ts` SHA-256:
`e2dceb62d62c11ffddbf8c3771b2780eb834c57b74c92df66bcc122c9483566b`.

### Assumptions and deviations

No scope deviations. Task was already approved, assigned and in-progress.
Visible cap descriptions and dependent test expectations were updated as necessary
consequences of the single-threshold correction. Historical completed task records
and the preserved Power BI source document were left untouched.

### Unresolved risks

Sandbox cannot bind the listening socket, so live browser verification of
`/hours-ran`, `/hours-ran/saw`, `/times-ran` and `/early-changes` remains for the
orchestrating session. Automated render tests do not establish browser hydration
or chart interaction. No independent review or human acceptance is claimed.

### Documentation updated

`docs/HOURS_RAN.md` now cites `docs/POWERBI_FORMULAS.md`, documents the 300-minute
boundary and new totals, and preserves the explicitly chosen Horizontal+Vertical
scope. Handoff completed; task moved to `tasks/review/`; human acceptance Pending.

## Review

Not reviewed.

## Human acceptance

Pending.
