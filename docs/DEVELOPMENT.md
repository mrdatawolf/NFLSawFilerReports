# Development Guide

See [ADR-001](decisions/ADR-001-dashboard-architecture.md) for the
architecture decision behind this stack.

## Technology stack

- Next.js 16 App Router with React 19 and strict TypeScript, running in Node.js.
- `better-sqlite3` for direct read-only SQLite access; no ORM or migrations.
- Recharts 3.8.0 renders the hours-ran line and bubble charts.
- Vitest for data integration tests and simulated failure/render tests.

## Repository layout

- `src/app/`: root layout, shared CSS, home, `/hours-ran`, and `/hours-ran/saw`.
- `src/components/`: dashboard shell/navigation, GET report filters, hours report
  and charts, and the shared data-availability message.
- `src/lib/data/types.ts`: types matching the example SQLite schema.
- `src/lib/data/database.ts`: server-only read-only connection and retry handling.
- `src/lib/data/queries.ts`: typed Saw, Form, horizontal/vertical change, and
  Comment queries. Changes include joined comment labels/descriptions.
- `tests/`: synthetic SQLite integration tests and simulated busy/locked failures.
- `Examples/`: sensitive example SQLite database and report reference images;
  never served as public/static files.
- `docs/`: project guidance, decisions, and workflow documentation.
- `tasks/`: task lifecycle records.
- `.env.example`: database-path configuration example.
- `.nvmrc`: recommended Node.js major version (26).
- `package.json`, `package-lock.json`: commands and pinned dependency resolution.
- `next.config.ts`, `tsconfig.json`, `vitest.config.ts`: framework, types, and tests.

## Setup and commands

Use Node.js 20.9 or newer in a major version supported by `better-sqlite3`
(20, 22, 23, 24, 25, or 26 for the pinned driver); prefer a supported LTS.
The `.nvmrc` selects Node.js 26 (`nvm use` if you use nvm). After switching Node
major versions, run `npm rebuild better-sqlite3` so the native driver matches;
a mismatch surfaces in the UI only as "Data temporarily unavailable".
Run commands from the repository root. npm is the package manager.

```sh
npm ci
npm run dev
```

After the one-time install, **`npm run dev`** is the single local startup command.
Open <http://127.0.0.1:3000>. Navigation links to the two hours-ran reports.
The home page retains disabled filter shells; report pages enable all filters.
If a native driver prebuild is unavailable, installation requires Python 3,
a C/C++ compiler, make, and the matching Node.js development headers.

### Choose a database

For a fictional dashboard on a fresh clone, run these commands after installation.

```sh
npm run db:fake
SAW_DB_PATH=data/fake-db.sqlite3 npm run dev
```

Each generation replaces the ignored demo file. Keep real data elsewhere.
The project's `.env` also sets `SAW_DB_PATH`. The command-line value above
overrides it for that process. To keep using the demo, set the same value
in `.env.local` and restart. Try DEMO-01 across 2024 and early 2025.

For a real database, the default source is `Examples/app-db.sqlite3`; configuration is optional:

```sh
cp .env.example .env.local
# Edit SAW_DB_PATH in .env.local, then restart the app.
```

Or select a different source for a process:

```sh
SAW_DB_PATH=/absolute/path/to/app-db.sqlite3 npm run dev
```

Relative paths resolve from the repository root/current working directory.
The environment variable is server-only (never prefix it with `NEXT_PUBLIC_`).
Restart after changing `.env.local` or a service's environment; no code changes
or rebuild are required. The home page reads on each request, not at build time.
A missing/unreadable/invalid database displays “Data temporarily unavailable”;
the application never creates a missing database.

```sh
npm run test:data   # Narrow integration suite first; uses the generated fixture
npm test            # Integration plus simulated retry and page-render tests
npm run typecheck   # Strict TypeScript checking
npm run build       # Production compilation
npm start           # Serve the production build at 127.0.0.1:3000
```

For a trusted LAN deployment, explicitly select the listening interface, e.g.
`npm start -- --hostname 0.0.0.0`. Configure `SAW_DB_PATH` on that service. Do not
expose it to the internet. No SMB mount is configured by this task.

## Data access conventions

Import queries only from server components or Node.js route handlers. The
`server-only` import is enforced by Next.js; the test configuration replaces that
build-time marker with an empty module so Node tests can execute the same code.

Queries return `DataResult<T>`: either `{ ok: true, data }` or
`{ ok: false, error: { code: "DATA_UNAVAILABLE", message } }`. Callers must handle
both cases; `DataStatus` provides the shared user-visible failure presentation.
No database paths, SQL errors, or record content are put in that message.

Every query opens with driver options `readonly: true`, `fileMustExist: true`,
and `timeout: 0`, then closes its connection in `finally`. There are at most
four attempts for `SQLITE_BUSY`/`SQLITE_LOCKED` (including extended codes), with
asynchronous waits of 50, 100, and 200 ms after closing each failed connection.
Other errors return unavailable immediately. These waits bound retries, not
operating-system delays on an unresponsive network filesystem.

Application SQL consists only of SELECT statements; there is no write, migration,
or journal-mode configuration path. SQLite's read-only open flag additionally
rejects accidental writes. WAL reads use normal SQLite locking; do not add
`immutable` or `nolock` flags for a live database. The host must allow access to
any required WAL/SHM companion files. Real SMB concurrency remains unvalidated
and carries the accepted risk described in ADR-001.

Entity queries return complete tables for subsequent report work. They preserve
stored text dates, text deviations, and nullable fields without guessing units,
time zones, or staff normalization. `changedEarly` is mapped to `boolean | null`.
Vertical changes have no benchman/fitter columns in this schema. Change queries
LEFT JOIN Comment by `commentId`, exposing `commentLabel` (taxonomy name, falling
back to the stored legacy `commentName`) and `commentDescription`; changes with
no matching comment are retained. Use `formId`/`sawId` to associate forms/saws.
The source's `dateRemoved` is non-null TEXT; empty strings are not normalized.

## Coding conventions

Use strict TypeScript, explicit entity field lists, and server-only database
imports. Keep UI components under `src/components` and data access under
`src/lib/data`. Preserve existing data semantics until report tasks specify
transformations. Unimplemented navigation placeholders remain non-links. The home filter shell
is disabled; hours-ran filters submit bookmarkable GET parameters. Update the lockfile
alongside dependency changes.

## Testing philosophy

Run the narrow data tests before the full suite, types, and production build.
Vitest global setup creates a temporary SQLite file with a small fixed dataset,
overrides `SAW_DB_PATH` for workers and removes the directory at teardown.
The suite needs no local data. Direct read-only SELECTs check field mappings,
comment joins and flags. Hash checks verify that reads leave the file unchanged.

Edit literal rows in `tests/fixtures/build-test-db.mjs`. Keep identifiers and
staff fictional. Recalculate totals by hand in its comments, in
`tests/fixtures/expected.ts` and in affected tests.

The demo uses a separate fixed-seed dataset
in `tests/fixtures/demo.mjs` and shares the schema and database builder.
Run `npm run db:fake` after demo changes. For schema changes, update
`tests/fixtures/schema.sql` with reviewed
table and index DDL only. Never include a data dump or a generated binary.

Source switching, rejected writes, real
exclusive-lock recovery, and WAL reads use only disposable files under the OS
temporary directory. Simulated errors verify exact retry counts/backoff, handle
closure, read-only options, recovery, and rendered unavailable text on the home
page. Tests explicitly set/reset `SAW_DB_PATH` and never use a production path.

For a manual smoke check, start the app, open the home page, and confirm the
navigation, four filter controls, placeholder, and available status render at
desktop and mobile widths. Start with a nonexistent `SAW_DB_PATH` to confirm the
same shell displays unavailable without a server error or exposing the path.

## Security and privacy

- The dashboard is read-only against the mill's SQLite database; it must
  never write to it.
- No authentication: the app is only ever exposed on the mill's trusted
  LAN, never the internet. Do not add internet-facing exposure without a
  new ADR revisiting authentication.
- `Examples/app-db.sqlite3` is a copy of production data (staff names,
  PINs). Treat it as sensitive; do not publish or share it outside the
  project.

## Hours-ran reports

See [HOURS_RAN.md](HOURS_RAN.md) for timestamp formats, derivation, filter
semantics, and Power BI interpretation limits. `src/lib/data/hours-ran.ts` adds
a narrow SELECT UNION ALL through the existing read-only/retry primitive;
`src/lib/reports/hours-ran.ts` contains pure parsing/filtering/aggregation.

Run `npx vitest run tests/hours-ran.test.ts` first for derivation changes, then
`npx vitest run tests/hours-report.test.tsx`, the existing data suite, full suite,
types, and build. Report render tests mock only client charts; they do not
establish chart hydration or browser interaction. Manually check both routes
at desktop/mobile sizes, apply each filter and combined filters, follow a saw
link, reset filters, and inspect bubble/line tooltips and daily data tables.
Compare against both `Examples/number hours ran*.png` references.

## Saw Changes detail log

`/saw-changes` is a dynamic server-rendered row-level log with the shared GET
filters, all horizontal/vertical events, joined comments, staff names and a
filtered deviation total. See [SAW_CHANGES.md](SAW_CHANGES.md) for parsing,
name resolution, source inspection and interpretation limits. Data lives in
`src/lib/data/saw-changes.ts`, pure report logic in
`src/lib/reports/saw-changes.ts`, and page-specific styles beside the route.
The existing entity query projection/Comment join is shared with this log.

Run `npx vitest run tests/saw-changes.test.ts`, then
`npx vitest run tests/saw-changes-page.test.tsx`, `npm run test:data`, `npm test`,
`npm run typecheck`, and `NEXT_TELEMETRY_DISABLED=1 npm run build`.
Live checks: open `/saw-changes`, apply each and combined filters, bookmark/reset,
check all eight columns, comments, unknown staff, footer totals, scroll and
mobile overflow against `Examples/More/Saw Changes.png`.

## Side Grinding detail table

`/side-grinding` displays every SideGrinding record with createdAt, joined Saw
number, Left Clearance, Right Clearance and Kerf. The SELECT in
`src/lib/data/side-grinding.ts` uses the existing read-only/retry helper and a
LEFT JOIN to retain records even if a Saw is missing. Measurements remain raw
TEXT, including blanks; there is no numeric parsing, aggregation or total.

The shared **Benchman** label and `benchman` GET parameter intentionally filter
**SideGrinding.filer**: the actual schema has no benchman column. Options and
matching use the existing trimmed, case-insensitive staff-key convention;
blank values are Unknown / not recorded. No User-name lookup is performed.
The page explains this mapping beside the shared controls.

Saw filters use sawId. Shared date validation/parsing applies inclusive
createdAt calendar-day bounds, with blank dates meaning all history. Invalid
createdAt values remain visible without date bounds and are excluded when either
bound is present. Dates display as YYYY-MM-DD; measurements retain their stored
formatting. Rows sort newest calendar day first, then formId, without deduplication.
The table uses the established striped/sticky-header styles with local scrolling.

Run `npx vitest run tests/side-grinding.test.ts`, then
`npx vitest run tests/side-grinding-page.test.tsx`, `npm test`,
`npm run typecheck`, and `NEXT_TELEMETRY_DISABLED=1 npm run build`.
Live checks: open `/side-grinding`, compare the five-column table against
`Examples/More/side grinding.png`, apply each/combined filter, bookmark/reset,
and check scrolling at desktop/mobile widths. Socket-blocked environments can
validate server-rendered HTML but cannot establish live browser behavior.

## Display settings

The root layout embeds a synchronous head script from `src/lib/display.ts`.
It validates the browser's `saw-filer.display` JSON and sets theme, resolved mode
and density on the HTML element before paint. Keep embedded functions self-contained.
The shared shell watches the OS scheme for Auto. Settings applies choices to
the same attributes immediately. Storage failures leave the current document
usable. No preferences travel to the server.

In `src/app/globals.css`, SCADA Dark and Normal are the base tokens. Light
overrides shared colors, then each theme can override both palettes. Compact
changes spacing only. SVG presentation attributes and the saw color key use
CSS variables directly so a palette change repaints mounted charts.

Every new page must render exactly one `SourceState` on all return paths. Pass
all page reads as `results={[saws, changes]}`, or `results={[]}` for a page
without reads such as Settings. The hidden `data-source-state` marker is
`available` when all reads succeed (including empty results and invalid
filters), `unavailable` if any fail, and `none` without reads. The fixed footer
uses only this marker to show ONLINE or DATA UNAVAILABLE at page load. A
missing marker or `none` hides both labels. There is no polling. The server
shell imports the version from `package.json` at build time and renders only
the version string with a leading v. Body and scroll padding reserve the
footer height in both densities.

To add a theme, append its ID to `choices.theme`, supply its display label
on the settings page and add theme and theme-plus-light selectors after the
shared mode rules. Check both densities, Auto switching, saw colors, keyboard
focus and text contrast against base, panel and strip. Run
`npx vitest run tests/display.test.tsx` before the full suite.
