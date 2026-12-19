# TASK-009: Synthetic test database so tests run without production data

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Claude
Proposed date: 2026-12-18
Approved by: Patrick
Approved date: 2026-12-18
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-001 through TASK-007 (completed)

## Desired outcome

`npm test` passes on a fresh clone of the repository without
`Examples/app-db.sqlite3` or any other production data. The test suite uses a
small, fully fictional, deterministic SQLite database that is generated from
code committed to the repository. The same fake data can also be generated on
demand to run the dashboard locally (for demos or development) without
production data.

## Context

- `Examples/` (which holds the production database) is now in `.gitignore`
  because it contains sensitive mill data. All SQLite files (`*.sqlite3`,
  `*.db`, …) are ignored as well.
- Every integration test currently points `SAW_DB_PATH` at
  `Examples/app-db.sqlite3` and many assert values that only exist in the
  real data, e.g.:
  - `tests/saw-changes.test.ts`, `tests/early-changes.test.ts`,
    `tests/hours-report.test.tsx`: `toHaveLength(17999)`, sum `17998`.
  - `tests/saw-changes-page.test.tsx`: `18001` rendered `<tr>`s.
  - `tests/side-grinding-page.test.tsx`: `507` rendered `<tr>`s.
  - Real benchman initials (`name:DM`, two users with initials `KD`).
  - `tests/side-grinding.test.ts` hashes the database file to prove reads do
    not modify it.
- `tests/data.test.ts` already builds small temporary fixture databases for
  some cases by copying the real `Saw` table DDL from the example database.
- Tables read by the app (`src/lib/data/`): `Saw`, `Form`,
  `SawChangeHorizontal`, `SawChangeVertical`, `Comment`, `SideGrinding`,
  `User`.
- Pure-logic tests (e.g. `tests/hours-ran.test.ts`) already use inline rows
  and need no change.

## Scope

### Included

1. **Schema as text.** A committed SQL schema file (e.g.
   `tests/fixtures/schema.sql`) containing only the `CREATE TABLE` / index
   DDL for the tables the app reads, extracted from the example database.
   It contains no data rows.
2. **Deterministic generator.** A committed script (e.g.
   `tests/fixtures/build-test-db.ts`) that creates a SQLite file from the
   schema and inserts fictional data using a fixed seed or fixed literal
   rows, so the same database is produced every run. Data must be clearly
   fake: invented saw numbers, made-up benchman names and initials (e.g.
   `Test Filer A` / `TA`), no copied production values.
3. **Coverage of edge cases** the code and current tests rely on,
   at minimum:
   - several saws, several benchmen, multiple forms and comments;
   - horizontal and vertical saw changes, with comment joins;
   - two users sharing the same initials, and changes with an unknown /
     missing benchman;
   - runs that exceed the 5-hour cap (TASK-007), runs crossing midnight, and
     null / malformed time values that must be skipped;
   - early changes and normal changes, across more than one year so date
     filters have something to include and exclude;
   - side-grinding rows with text-typed measurements, including blanks.
4. **Automatic generation in tests.** A Vitest global setup builds the
   database into a temp or ignored location before tests run and sets
   `SAW_DB_PATH` for the run. No database binary is committed.
5. **Rewrite production-specific assertions** to known expected values for
   the synthetic data (counts, sums, initials, filter results). Expected
   values should be stated in the tests or derived from the fixture
   definition, not by re-running the code under test.
6. `tests/data.test.ts` takes its DDL from the committed schema file
   instead of the example database.
7. **Demo database command.** An npm script (e.g. `npm run db:fake`) that
   runs the same generator to write the fake database to an ignored path
   (e.g. `data/fake-db.sqlite3`; must match an existing `.gitignore` rule
   such as `*.sqlite3`) and tells the user how to point `SAW_DB_PATH` at it.
   Running it again replaces the file. The fake data must be rich enough
   that every report page shows meaningful tables and charts (not just the
   minimum rows the tests need), while staying deterministic.
8. Update `docs/DEVELOPMENT.md` with how test data works, how to change the
   fixture, how to run the dashboard on fake data (`npm run db:fake` +
   `SAW_DB_PATH`), and how to run it against a real database.

### Excluded

- Any change to application code under `src/`, report logic, or queries.
- Committing any production data, production-derived samples, or a
  database binary.
- CI configuration (separate task if wanted).
- An optional real-data test suite (e.g. `npm run test:real`) — declined
  by the human.
- Changing the default `SAW_DB_PATH` in `.env.example` or the code's
  fallback path.

## Plan

1. Extract DDL for the seven tables from the example database into
   `schema.sql`; check it for anything sensitive (it should be structure
   only).
2. Write the generator with a small, readable set of fixture rows and
   documented expected values.
3. Add Vitest global setup that builds the database and sets
   `SAW_DB_PATH`; add the `db:fake` npm script using the same generator.
4. Update each integration test to the synthetic expectations; keep every
   existing behavioral check (filters, validation, empty states, read-only,
   busy/locked retries, unavailable state).
5. Verify on a copy of the repo with `Examples/` removed, including
   `npm run db:fake` followed by `npm run dev` with `SAW_DB_PATH` pointed at
   the fake database.
6. Update docs.

## Acceptance criteria

- [ ] With `Examples/` absent (e.g. a fresh clone or the folder temporarily
      moved), `npm ci && npm test` passes.
- [ ] No test references `Examples/` or production values (`17999`, `507`,
      `18001`, real initials, etc.).
- [ ] The generated database is identical across runs (same row content).
- [ ] The fixture contains no production data; all names and identifiers
      are visibly fictional.
- [ ] Every behavior covered by the current tests is still covered: filters,
      validation errors, empty results, read-only access and no-file-creation,
      busy/locked retries, unavailable-data rendering, the 5-hour cap, and
      duplicate-initials handling.
- [ ] `npm run db:fake` creates the fake database at an ignored path; with
      `SAW_DB_PATH` set to it, every report page loads and shows data,
      without `Examples/` present.
- [ ] No database file is tracked by git (`git status` clean after a test
      run and after `npm run db:fake`).
- [ ] `npm run typecheck` and `npm run build` still pass; `src/` is
      unchanged.

## Validation requirements

On Node 26 (`nvm use`):

- `npm run typecheck`, `npm test`, `npm run build` pass.
- Run `npm test` with `Examples/` moved out of the repository and record the
  result in the handoff.
- Run `npm run db:fake`, start `npm run dev` with `SAW_DB_PATH` set to the
  generated file, and confirm every report page renders data; record this
  in the handoff.
- Run `git status` after tests and `db:fake` to show no generated files are
  tracked.

## Risks and assumptions

- Assumes the schema DDL itself is not sensitive; the implementer confirms
  this before committing it and flags anything that looks otherwise.
- Tests no longer exercise the real data shape. Real-data quirks that the
  current tests catch by accident may be missed unless they are encoded as
  fixture edge cases — the implementer should list any quirks found in the
  real data and how they are represented.

## Resolved questions

1. Optional real-data check (`npm run test:real`): **no**.
2. Fake data usable for running the dashboard (`npm run db:fake`): **yes**.

## Blocker

None.

## Implementation handoff

TASK-009 implemented by openai-coder (OpenAI Codex), 2026-12-18.

### Changes made

- Added tests/fixtures/{schema.sql,build-test-db.mjs,setup.mjs,demo.mjs,expected.ts}.
  Extracted only CREATE TABLE and explicit index SQL from sqlite_schema using
  a mode=ro connection. Reviewed all seven definitions and one unique index.
  User.pin is a column name only. No sensitive literals or records were found.
- Updated package.json and vitest.config.ts. Tests use a disposable directory
  and the demo command replaces data/fake-db.sqlite3.
- Updated tests/{data,early-changes,saw-changes,side-grinding}.test.ts and
  tests/{comparison-report,hours-report,total-hours-report,saw-changes-page,side-grinding-page}.test.tsx.
  Explicit summaries and filtered totals supplement direct SQL checks.
  The unset-path test redirects SQLite path resolution to the temporary file.
- Moved this task from approved through in-progress to review.

### Validation performed

Shell sessions used `source ~/.nvm/nvm.sh && nvm use` (26.14.0).

- `npm run test:data` passed twice, 9 passed and 0 failed per run.
- Initial `npm run typecheck` found two references to a missing test import.
  Initial `npm test` had 74 passes and 2 failures. Restored DashboardShell
  import and corrected the expected five distinct days. After fixes and
  again after varying per-saw counts, `npm run typecheck` passed with zero
  errors, `npm test` passed 76/76 in 13 files and `npm run build` passed
  (4/4 static pages). After each build `git checkout -- next-env.d.ts`
  encountered a read-only index, so `git show HEAD:next-env.d.ts > next-env.d.ts`
  restored the originally clean file.
- In a disposable copy of package files, config, tests and src without local
  data, `npm ci --no-audit --no-fund && npm test` passed 76/76.
- Ran the following sequence twice with an EXIT trap for server cleanup
  and restoration. Both runs passed 76/76 tests with Examples absent.
  Each pair of generations matched byte for byte, SHA-256
  6fc6684bf101b1c6025e0501153c12fc0dadaf5670babe41c67bad9b2fcf7cb8.

```sh
mv Examples /tmp/claude-codex-examples-backup
npm test
npm run db:fake
sha256sum data/fake-db.sqlite3 >/tmp/009sum
npm run db:fake
sha256sum -c /tmp/009sum
git status --short -uall
SAW_DB_PATH=data/fake-db.sqlite3 setsid npx next start -p 34179 -H 127.0.0.1 &
pid=$!
sleep 2
for r in hours-ran hours-ran/saw times-ran early-changes times-ran-vs-total-hours saw-changes side-grinding; do
  curl -fsS -w "$r %{http_code} " http://127.0.0.1:34179/$r -o /tmp/009html
  grep -q 'DEMO-' /tmp/009html
  grep -o '<tr>' /tmp/009html | wc -l
done
# Browser checks before stopping the isolated process group
kill -TERM -- -"$pid"
wait "$pid" || true
mv /tmp/claude-codex-examples-backup Examples
stat -c%s Examples/app-db.sqlite3
```

- curl passed 7/7 with HTTP 200 on both runs. Cached Playwright Chromium
  checked tbody rows, plotted SVG marks and absence of unavailable or empty
  messages. Initial check passed 5/7 due to expecting one fewer line chart
  on each hours page. Confirmed both hours and average series in the source.
  Corrected check passed 7/7. In route order the body row counts were
  8, 4, 9, 9, 9, 11, 4 and populated charts numbered 2, 3, 2, 2, 2, 0, 0.
  Both restorations returned 22323200 bytes. Port 3000 was untouched.
- `git check-ignore -v data/fake-db.sqlite3` matched .gitignore line 19.
  `git ls-files '*.sqlite3' '*.db'` and `git status --short -uall` showed
  no tracked or untracked database. `git diff --check` passed.
  `git diff --name-only src next-env.d.ts` returned nothing.
  `grep -riEn 'examples/|17999|17998|18001|507|\b(dm|kd)\b' tests` returned no matches.

### Acceptance criteria evidence

Three fictional saws have 11 changes across two years, nine valid runs and
27 capped hours. A clock-only overnight run contributes two hours and an
eight-hour run contributes five. Both orientations join comments, with a
legacy fallback. Duplicate TX initials, padded lowercase initials, an
unmatched code, blank horizontal staff and absent vertical staff exercise
name resolution. Text deviations include a comma decimal, invalid and blank
values. Four grinding rows use filer and preserve whitespace and blanks.
Hash, rejected write, missing file, lock, WAL, retry, validation, empty and
unavailable tests remain in the passing suite.

### Assumptions and deviations

Both clock columns are NOT NULL. Used a null createdAt and malformed timeOn
to exercise undated and excluded runs without weakening DDL. User references
Role outside the approved seven tables, so foreign key enforcement is disabled
only for fictional User inserts. Used production Next start per direct request.
Both git mv attempts encountered the read-only index and used working-tree mv.
No commit, branch change, dependency change or application change.

### Unresolved risks

The fixture cannot establish production-scale performance or cover future
schema and data drift. A full foreign key audit would require Role.

### Documentation updated

docs/DEVELOPMENT.md covers setup, fixture edits, demo regeneration and
real source selection.

### Review fixes (2026-12-18)

Shared the schema and user setup in `tests/fixtures/build-test-db.mjs`.
Only `tests/fixtures/demo.mjs` generates the larger dataset, using seed
20261218 and a transaction. Its startup message and `docs/DEVELOPMENT.md`
explain that command-line SAW_DB_PATH overrides .env for the process.

- 16 saws, 8 users (two TX), 3,144 changes (2,356 horizontal, 788 vertical)
  and 610 grinding records on all 16 saws. Read-only SQL and timestamp
  inspection confirmed 455 days from 2024-01-01 through 2025-03-30, 595
  early changes (18.9%), 865 overnight runs, 292 over five hours, six
  malformed start times, ten blank clearances and all change comments joined.
- Node 26.14.0. Fixed a missing closing block caught on the first generator
  run. After correction, `cmp /tmp/009before.sqlite3 /tmp/009after.sqlite3`
  confirmed identical small test databases. `sha256sum -c /tmp/009unchanged`
  confirmed unchanged tests and expected.ts.
- `npm run test:data` passed 9/9, `npm run typecheck` passed with zero errors,
  `npm test` passed 76/76 in 13 files and `npm run build` passed.
  Read-only Git index blocked `git checkout -- next-env.d.ts`, so restored
  the initially clean file with `git show HEAD:next-env.d.ts > next-env.d.ts`.
- Two successful `time npm run db:fake` runs took 0.720 and 0.710 seconds.
  The 651,264-byte file passed `sha256sum -c /tmp/009hash` against the first
  run's `sha256sum data/fake-db.sqlite3` output,
  `24c2653731dcdc4365c8aaac8b94a3dcfeca15b136f637031181c005d9a06593`.
  `git check-ignore -v data/fake-db.sqlite3` confirmed the existing rule.
- `SAW_DB_PATH=data/fake-db.sqlite3 setsid npx next start -p 34179 -H 127.0.0.1`
  served HTTP 200 for home and all seven reports. Chromium confirmed populated
  tables on 7/7 reports and multiple marks or line segments on 11/11 charts.
  /hours-ran had 455 daily points and /hours-ran/saw had 173. /times-ran,
  /early-changes and /times-ran-vs-total-hours each plotted 16 saws in both
  charts. /saw-changes and /side-grinding displayed 3,144 and 610 body rows.
  Stopped only the isolated server group. Port 3000 and Examples remained
  untouched. Both task moves used working-tree mv due to the read-only index.

## Review

Reviewer: Claude (QA), 2026-12-18. Human final review pending.

Independent validation on Node 26.14.0:

- `Examples/` confirmed restored after the implementer's check:
  `Examples/app-db.sqlite3` is 22,323,200 bytes; no leftover backup.
- Clean copy of the working tree without `Examples/`, `.env`,
  `node_modules`, or `.next`: `npm ci` then `npm test` = 76/76 pass;
  typecheck pass.
- In the repo: typecheck pass, build pass.
- No test references `Examples/`, `app-db`, or production values (17999,
  17998, 18001, 507/506, `name:DM`, `KD`). `src/` unchanged.
- `tests/fixtures/schema.sql` is DDL only (7 tables + 1 index), no rows.
- Fixture expected values in `tests/fixtures/expected.ts` are hand-derived
  from the literal rows (spot-checked saw A: 8 h capped to 5 + 2 h across
  midnight + 3 h = 10 h over 3 runs, longest 5).
- `npm run db:fake` twice: identical SHA-256; `data/fake-db.sqlite3` is
  ignored by `*.sqlite3`; `git status` shows no database files.
- Production build served with `SAW_DB_PATH=data/fake-db.sqlite3`: all 8
  report routes render fake (`DEMO-`) data with no page errors.

Findings:

1. **Acceptance criterion not met — demo data too thin.** `db:fake` writes
   the same 11-change, 3-saw test fixture. Scope item 7 requires the demo
   data to be "rich enough that every report page shows meaningful tables
   and charts (not just the minimum rows the tests need)". Observed: 3 saws,
   trend charts with 2–3 points across a year, 4 side-grinding rows, 11 saw
   changes. Recommend a separate, larger deterministic demo dataset (seeded
   PRNG) built on the same schema and builder, while tests keep the small
   hand-calculated fixture.
2. **Nit:** `demo.mjs` prints `SAW_DB_PATH=data/fake-db.sqlite3 npm run dev`,
   but `.env` sets `SAW_DB_PATH` too. Process env wins in Next, so the
   command works, but docs should say so explicitly to avoid confusion.

Verdict: send back for finding 1; everything else meets the acceptance
criteria.

### Re-review after fixes (2026-12-18)

Reviewer: Claude (QA).

- Test fixture rows in `build-test-db.mjs` and all values in
  `tests/fixtures/expected.ts` unchanged; builder refactored so the demo
  generator shares the schema and insert path.
- `npm run typecheck` pass; `npm test` 76/76 pass; `npm run build` pass.
- `npm run db:fake` run twice from scratch: 0.58 s each, identical SHA-256,
  651,264 bytes; no database files in `git status`.
- Demo data is fully fictional (`DEMO-01`..`DEMO-16`, "Test Filer" users,
  invented initials) from a fixed-seed inline PRNG; includes runs over the
  5-hour cap, night-shift runs crossing midnight, invalid times, and blank
  clearances.
- Production build served on the demo DB: all report routes populated with
  no page errors — `/hours-ran` 16 saws with daily trends across
  2024-01-01..2025-03-30; `/hours-ran/saw` 175 chart points; comparison
  pages 16 saws plotted; `/saw-changes` 3,144 rows; `/side-grinding` 610
  rows. Screenshots reviewed.
- Finding 2 (docs): `docs/DEVELOPMENT.md` and the `db:fake` output now state
  that a command-line `SAW_DB_PATH` overrides `.env`.

Verdict: findings 1 and 2 resolved. Ready for human final review.
