# TASK-009: Synthetic test database so tests run without production data

Owner role: Implementation
Assigned agent: TBD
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

Not started.

## Review

Not reviewed.
