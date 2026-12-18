# TASK-001: Dashboard project scaffold and data access layer

Owner role: Implementation
Assigned agent: openai-coder (OpenAI Codex)
Proposed by: Jarvis
Proposed date: 2026-09-21
Approved by: Patrick
Approved date: 2026-09-21
Related contracts: None
Related ADRs: ADR-001
Dependencies: None

## Desired outcome

A running Next.js application, with no report pages yet, that can safely
read saw/form/event data from the mill's SQLite database at a
configurable path, ready for report pages (TASK-002 onward) to build on.

## Context

See `docs/PROJECT.md` and `ADR-001` for full background. This task is the
foundation: it establishes the app skeleton and the read-only data access
pattern that every report page will depend on. It intentionally builds no
report visuals itself.

## Scope

### Included

- Initialize a Next.js project in this repository.
- A `SAW_DB_PATH` environment variable (documented in a `.env.example`)
  controlling which SQLite file the app reads; defaults to
  `Examples/app-db.sqlite3` for local development.
- A read-only SQLite data access module: opens the file read-only, never
  holds a persistent write handle, retries transient busy/locked errors
  with backoff, and surfaces a clear error/unavailable state on failure
  rather than crashing.
- Typed query functions for the core entities needed by later pages: `Saw`,
  `Form`, `SawChangeHorizontal`, `SawChangeVertical`, `Comment` (enough to
  join a change record to its human-readable comment).
- A shared page shell/layout with placeholder navigation for future report
  pages, and shared filter UI components for Saw, Benchman, and date range
  (component shells only — wiring them to real filtering happens per-page
  in later tasks).
- Update `docs/DEVELOPMENT.md`'s "Repository layout" and "Setup and
  commands" sections to reflect what was actually built.

### Excluded

- Any of the actual report pages/visuals (TASK-002, TASK-003, and later).
- Authentication (explicitly excluded per ADR-001).
- Any write path to the database.
- Pointing at a real SMB share (that path is configured later, once one
  exists; this task only needs the mechanism to be configurable).

## Plan

1. Scaffold the Next.js app and confirm it runs locally.
2. Add the SQLite read-only data access module and connect it to
   `Examples/app-db.sqlite3` via `SAW_DB_PATH`.
3. Add typed query functions for the entities listed above, with basic
   automated tests against the example database.
4. Build the shared layout and filter component shells.
5. Document setup/run commands and repository layout in
   `docs/DEVELOPMENT.md`.

## Acceptance criteria

- [ ] The app starts locally with a documented single command and serves an
      empty/placeholder home page.
- [ ] `SAW_DB_PATH` controls which SQLite file is read; changing it without
      code changes changes the data source.
- [ ] The data access module never opens the database for writing.
- [ ] A simulated locked/busy read is retried and eventually surfaces a
      user-visible "data unavailable" state instead of an unhandled crash.
- [ ] Typed query functions exist for `Saw`, `Form`, `SawChangeHorizontal`,
      `SawChangeVertical`, and `Comment`, with tests run against
      `Examples/app-db.sqlite3`.
- [ ] Shared layout and Saw/Benchman/date-range filter component shells
      exist and are visually present on the placeholder home page.
- [ ] `docs/DEVELOPMENT.md` accurately documents setup, run, and test
      commands, and repository layout.

## Validation requirements

- Automated tests for the data access layer, run against
  `Examples/app-db.sqlite3`.
- Manual confirmation that the app runs locally and the placeholder page
  renders without errors.
- Confirm no write operations are ever issued against the SQLite file
  (e.g. by opening it with a driver-level read-only flag, not just by
  convention).

## Risks and assumptions

- Assumes a Node.js SQLite driver compatible with read-only, WAL-tolerant
  access is available and suitable (e.g. `better-sqlite3` or equivalent);
  the implementer should confirm this and note the choice in the handoff.
- The retry/backoff behavior for locked reads cannot be fully validated
  against the real SMB share yet (it doesn't exist in this environment).
  Validate against a simulated lock instead, and flag this as an
  unresolved risk in the handoff per ADR-001's follow-up.

## Blocker

None.

## Implementation handoff

Task: TASK-001
Implementer: openai-coder (OpenAI Codex)
Date: 2026-09-21

### Changes made

- Initialized a Next.js 16.2.12 / React 19.2.8 / strict TypeScript scaffold,
  with npm scripts, a portable npm lockfile, `.nvmrc` (Node 24), and environment
  and generated-file ignore rules. No report routes, charts, or authentication.
- Added a dynamic Node.js home page, shared dashboard layout/navigation,
  labeled and disabled Saw/Benchman/start-date/end-date filter shells, responsive
  CSS, and a shared availability/unavailability message.
- Added server-only `better-sqlite3` 12.11.1 access with driver-enforced
  `readonly: true`, `fileMustExist: true`, `timeout: 0`. Each query closes its
  connection in `finally`. Busy/locked errors (including extended codes) retry
  three times after 50/100/200 ms; other/exhausted errors return a typed
  `DATA_UNAVAILABLE` result with a safe user-facing message.
- Added typed queries for Saw, Form, Comment, SawChangeHorizontal, and
  SawChangeVertical. Changes LEFT JOIN taxonomy labels/descriptions by commentId,
  retaining unmatched rows and falling back to legacy commentName.
- `SAW_DB_PATH` is read for each query, with the example database as the default.
  The app has SELECT-only SQL, no persistent connections, and no database write,
  migration, authentication, report visualization, or SMB-mount configuration.
- Added nine integration tests and six simulated failure/render tests.
- Updated `docs/DEVELOPMENT.md` with actual layout, setup/run/test commands,
  data semantics, retry policy, native-driver requirements, and remaining risks.

Files added: `.env.example`, `.gitignore`, `.nvmrc`, `package.json`,
`package-lock.json`, `next-env.d.ts`, `next.config.ts`, `tsconfig.json`,
`vitest.config.ts`, `src/app/{layout.tsx,page.tsx,globals.css}`,
`src/components/{dashboard-shell.tsx,report-filters.tsx,data-status.tsx}`,
`src/lib/data/{database.ts,queries.ts,types.ts}`,
`tests/{data.test.ts,unavailable.test.tsx,server-only.ts}`.
Files updated: `docs/DEVELOPMENT.md` and this task (then moved to `tasks/review/`).
`next-env.d.ts` was refreshed by the Next.js build. Generated `node_modules/`,
`.next/`, and `tsconfig.tsbuildinfo` are ignored. No commits were made.

### Validation performed

Final validation used Node **v24.16.0**, npm **11.13.0**. Commands below used:

```sh
export PATH=~/.nvm/versions/node/v24.16.0/bin:$PATH
```

| Command | Result |
| --- | --- |
| `node --version` / `npm --version` | v24.16.0 / 11.13.0. Initial system versions were v20.19.2 / 9.2.0. |
| `npm ci --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund` | Final clean install passed: 105 packages. See environment setup limitations below. |
| `tar -xzf ~/.npm/_prebuilds/d463a5-better-sqlite3-v12.11.1-node-v137-linux-x64.tar.gz -C node_modules/better-sqlite3` | Restored the existing cached driver prebuild matching Node 24 after the scripts-disabled install. |
| `npm run test:data` | Final: **9/9 passed**, 890 ms total. All five entities checked against the example, plus source switching/missing-file behavior, write rejection on a disposable copy, exclusive-lock recovery on a disposable copy, and a synthetic WAL database. |
| `npm test` | Final: **15/15 passed**, 848 ms total. Includes four busy/locked variants with exact retry timing/counts, read-only constructor options, connection closure, rendered home-page unavailable state, transient open recovery, and immediate non-transient failure handling. |
| `npm run typecheck` | Passed (`tsc --noEmit`, exit 0). Also passed before the first build. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Final: passed without warnings, dynamic `/` and framework `/_not-found` only. Compilation, TypeScript, and page generation succeeded. |
| `NEXT_TELEMETRY_DISABLED=1 npm run dev` | **Environment-blocked**: `listen EPERM` on 127.0.0.1:3000. The sandbox prohibits opening a listening socket. |
| `NEXT_TELEMETRY_DISABLED=1 npm start` | **Environment-blocked**: same `listen EPERM` on 127.0.0.1:3000. |
| `NODE_PATH="$PWD/node_modules" node /tmp/task001-render.cjs /tmp/task001-home.html` | Actual Home and RootLayout components rendered successfully to static HTML with the example source. Temporary esbuild bundle used the same server-only test alias. |
| `SAW_DB_PATH=/tmp/task001-missing.sqlite3 NODE_PATH="$PWD/node_modules" node /tmp/task001-render.cjs /tmp/task001-unavailable.html` | Actual components rendered unavailable state successfully for a missing source. No missing database created. |
| `python3 /tmp/task001-check-rendered-html.py` | Both rendered states passed: one H1, shared navigation, four labeled disabled controls, placeholder, appropriate status/alert, and no private path exposed. Static HTML inspection does not verify HTTP startup, hydration, or visual layout. |
| `node /tmp/task001-browser-check.cjs` | **Environment-blocked**: Chromium exited on `setsockopt: Operation not permitted` before page inspection. Desktop/mobile screenshots and visual inspection could not be completed. |
| `python3 /tmp/task001-verify-preservation.py` | Passed: all original Examples, TASK-002, TASK-003, and unrelated docs/tasks unchanged; no WAL/SHM/journal sidecars created in Examples. |
| `rg -n 'new Database|readonly|fileMustExist|SELECT|INSERT|UPDATE|DELETE|PRAGMA' src/lib/data` | Only the read-only constructor and SELECT statements in application data code. Test-only writers target disposable temporary fixtures. |
| `git status --short` | Unavailable: workspace `.git` has no usable repository metadata. Used before/after SHA-256 comparison instead. |

Example database SHA-256 before and after:
`414502434cdfd26e9a4a92ce66d4e7a9f7333be4ae43f825cd6ca6224e826ec8`.
Initial Python schema inspection used SQLite URI `mode=ro` only; counts were
Saw 973, Form 32,566, horizontal changes 9,015, vertical changes 8,984,
and Comment 104. No production row contents were logged.

Earlier failed/intermediate validations and their resolutions:

- Registry queries (`npm view next version engines`,
  `npm view better-sqlite3 version engines`, `npm view react version`) could
  not reach npm. `curl -I --connect-timeout 5 https://registry.npmjs.org/next`
  confirmed DNS resolution was unavailable. Offline `npm view` calls using the
  original read-only cache also failed. Temporary cache inspection/reconstruction
  used already-cached package archives; no dependency source code was modified.
- `npm install --offline --cache /tmp/task001-npm-cache --no-audit --no-fund`
  initially failed on missing cache metadata (`@next/env`, then `@types/chai`);
  after restoring metadata from cached archives, it failed on esbuild's
  synchronous child-process check (`spawnSync ... EPERM`).
  `npm install --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund`
  passed (104 packages), followed by the matching cached native prebuild above.
- The first `npm run test:data` exhausted the worker heap when deep-comparing
  two 22 MB database buffers. Replaced that comparison with SHA-256 digests;
  the rerun passed 9/9. The original database was never the write-test target.
- The first `npm test` passed 10/15: fake timers did not advance imported
  `node:timers/promises` sleeps. Switched the retry wait to a Promise around
  global `setTimeout`; subsequent runs passed 15/15 with exact timing checks.
- The first production build exited 0 but warned about missing cross-platform
  SWC lockfile entries and overly broad dynamic-path file tracing. Restored exact
  SWC version/integrity metadata from an existing local lockfile and annotated the
  external runtime database path with `turbopackIgnore`. Subsequent builds passed
  without warnings.
- The first Node-24 `npm ci --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund`
  found additional optional-platform entries missing from the npm-9-generated
  lockfile. `npm install --package-lock-only --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund`
  regenerated it with npm 11. The next clean install passed. The final lockfile
  has 184 package entries, all resolved URLs on the npm registry, and no local
  cache paths. Tests, types, and build were rerun after that clean install.
- `npm install --prefix /tmp/task001-browser --offline --cache /tmp/task001-npm-cache --ignore-scripts --no-audit --no-fund playwright@1.60.0`
  passed (2 packages) for the attempted browser check; no browser dependency was
  added to this project. Chromium itself could not start under the sandbox.

Temporary validation helpers and cache repairs were kept in `/tmp`, not in the
project. Normal online `npm ci` including lifecycle scripts remains to be checked
in an unrestricted development environment; application commands and lockfile
resolution were validated as described above.

### Acceptance criteria evidence

- Startup command and placeholder: implemented/documented; production build and
  actual server-component HTML rendering pass. **Live HTTP startup and manual
  browser confirmation remain unverified because of sandbox socket restrictions.**
- Configurable data source: test switches to a distinct synthetic Saw database
  and observes its sole row without code changes; default example path and
  missing-file behavior also tested.
- Read-only access: driver flags asserted, attempted DELETE rejected on a
  disposable copy, copy/example digests unchanged, application SQL SELECT-only.
- Busy/locked handling: four simulated SQLite error variants exhaust four
  attempts and render the actual home-page unavailable alert; real exclusive-lock
  recovery and WAL reading also pass on disposable fixtures.
- Typed entities/comment join: all five example-backed queries pass; nullable
  fields, left joins, legacy name fallback, and boolean conversion are covered.
- Shared layout/filter shells: implemented in home/layout and present in actual
  rendered HTML; **visual/browser inspection remains outstanding**.
- Development documentation: reflects actual commands, layout, runtime behavior,
  environment configuration, test scope, and driver/platform constraints.

Acceptance checklist remains for independent review. No human acceptance was
recorded by the implementer.

### Assumptions and deviations

- Selected the task-suggested `better-sqlite3` driver, without introducing an ORM.
  Versions were selected from available cached packages and pinned. Native-driver
  read-only enforcement and WAL reading were verified on local temporary files.
- Preserve database TEXT dates/deviations and nulls verbatim; do not infer time
  zones, duration units, or person normalization in the scaffold. Horizontal
  changes have benchman/fitter; the actual vertical table has neither. The
  example's dateRemoved is required TEXT (including empty strings).
- Filter shells are explicitly disabled and navigation destinations are text
  placeholders until later tasks implement them. Charting dependencies are
  deferred with report visuals; the documented Recharts/ECharts choice is intact.
- The task was already approved, assigned, and in `tasks/in-progress/`; no
  redundant approved-to-in-progress transition was performed.
- No feature-scope deviations. Validation deviates only where environment
  restrictions prevent normal dependency lifecycle scripts and live/browser checks.

### Unresolved risks

- Complete the documented live startup and desktop/mobile browser smoke check
  outside this sandbox before accepting the task. Neither successful socket
  binding nor hydration/visual layout has been verified here.
- Real SMB locking/concurrent writer behavior is still unvalidated, per the
  accepted ADR-001 risk. Local WAL and simulated/real local-lock tests do not
  establish SMB reliability. WAL companion files must be accessible on the host.
- Full-table queries are adequate for this scaffold/example; later report tasks
  should scope aggregation/filtering to their needs. Native-driver reads are
  synchronous; retry delays yield, but OS/network filesystem stalls are not
  bounded by the retry schedule.

### Documentation updated

`docs/DEVELOPMENT.md` and this implementation handoff. TASK-002/TASK-003,
foundational guidance, ADRs, and the example data were preserved. Task moved from
`tasks/in-progress/` to `tasks/review/`; independent review and human acceptance
remain pending.

## Review

Not reviewed.

## Human acceptance

Pending.
