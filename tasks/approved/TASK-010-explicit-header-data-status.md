# TASK-010: Explicit data-source status in a fixed status footer with app version

Owner role: Implementation (UX)
Assigned agent: TBD
Proposed by: Claude
Proposed date: 2026-12-18
Approved by: Patrick
Approved date: 2026-12-18
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-008 (completed pending human acceptance)

## Desired outcome

Every page has a fixed, HMI-style status bar at the bottom of the screen
that shows:

- the data-source status (`● ONLINE` / `● DATA UNAVAILABLE`), driven by an
  explicit, tested per-page state instead of being inferred from unrelated
  page markup; and
- the application's current version from `package.json`.

The status indicator moves out of the header into this footer.

## Context

- TASK-008 added the indicator in the header of
  `src/components/dashboard-shell.tsx`. Its visibility is decided entirely
  in CSS (`src/app/globals.css`):
  - ONLINE shows when `main` contains an enabled filter `fieldset` or a
    `[role="status"].data-status` element.
  - DATA UNAVAILABLE shows when `main > .unavailable` exists and no enabled
    filter `fieldset` exists.
- That inference is coupled to incidental markup:
  - The `.data-status.unavailable` class is also used for **filter
    validation errors** (e.g. invalid dates), not just data-source failures.
  - The "filters enabled" signal comes from `report-filters.tsx` disabling
    its fieldset when options failed to load.
  - Renaming a class, moving the filters, or adding a page with neither
    element makes the indicator show nothing, with no test failing.
  This was TASK-008 Review finding 4.
- Data reads already return a typed `DataResult` (`ok: true` or
  `{ ok: false, error: { code: "DATA_UNAVAILABLE" } }`) from
  `src/lib/data/database.ts`; pages render `DataStatus` on failure.
- The shell is rendered by the root layout and cannot receive props from
  pages directly (Next App Router server components).
- The home page renders a "Data source available." status line
  (`DataStatus` in `src/app/page.tsx`). Data pages render `DataStatus` as an
  alert in the page content when a read fails.
- `package.json` version is currently `0.1.0`; `tsconfig.json` already has
  `resolveJsonModule`.
- On 2026-12-18 the human folded a separate footer request (drafted as
  TASK-011, now withdrawn) into this task, chose a footer **fixed to the
  bottom of the screen**, and approved removing the home page's
  "Data source available." line.
- Approval note: the human approved the original header-only version of
  this task on 2026-12-18, then directed that the footer and version work be
  folded into it on the same day. This file is that combined scope.

## Scope

### Included

1. **One explicit status contract.** Each page states the overall
   data-source state for that request as one of `available`, `unavailable`,
   or `none` (the page makes no reads, e.g. `/settings`). It does this
   through a single dedicated marker that has no other purpose, e.g. a small
   `SourceState` component rendering
   `<meta name="data-source-state" content="…">` or an element with a
   `data-source-state` attribute.
2. **Derive the state from `DataResult`s,** not from UI: `available` only
   when every read the page made succeeded; `unavailable` if any read
   failed. Filter validation errors and "no rows match" results never
   affect it.
3. **Every data page renders the marker:** `/`, `/hours-ran`,
   `/hours-ran/saw`, `/times-ran-vs-total-hours`, `/times-ran`,
   `/early-changes`, `/saw-changes`, `/side-grinding`; `/settings` renders
   `none`.
4. **Fixed status footer.** A `<footer>` rendered by the shared shell on
   every page, fixed to the bottom of the viewport, styled as an HMI status
   bar using TASK-008 tokens only (no hard-coded colors), and following the
   active theme, mode, and density.
5. **Status moves to the footer.** Remove the indicator from the header.
   The footer indicator reads only the dedicated marker (CSS keyed on the
   marker, or a small client reader); with no marker or `none` the status
   slot is hidden. Replace the TASK-008 `:has()` inference rules entirely.
6. **Version display**, e.g. `v0.1.0`, read from `package.json` at build
   time so it always matches the version field with no manual copy. Only the
   version string reaches the browser, not the rest of `package.json`.
7. **Home page:** remove the "Data source available." success line; keep
   its failure alert.
8. **Layout:** the fixed footer never covers page content. Reserve space
   for it (e.g. bottom padding on the page equal to the footer height) so
   the end of long tables, sticky table footers (`saw-changes` totals row),
   and scroll containers remain fully visible. It works with the TASK-008
   narrow-screen Menu toggle and causes no horizontal overflow at 375 px in
   both densities.
9. **Accessibility:** `<footer>` landmark; status conveyed by text, not
   color alone; sufficient contrast; status is not announced repeatedly to
   screen readers.
10. **Tests** that fail if the contract breaks:
    - for each data page, rendered output contains the marker with the
      correct state for an available source, a missing source
      (`SAW_DB_PATH` to a non-existent file), and an invalid-filter request
      (must stay `available`);
    - `/settings` renders `none`;
    - the footer is present on every page, shows the version equal to
      `package.json`'s, and the header contains no status indicator.
11. Update the "Display settings" section of `docs/DEVELOPMENT.md` to
    describe the status contract, how a new page must declare its state, the
    footer, and the version source.

### Excluded

- Live or periodic health checks, polling, or a status API endpoint
  (declined by the human; status reflects page load only).
- Changes to queries, report logic, `DataResult`, or retry behavior.
- Page-level failure alerts (`DataStatus` with `role="alert"` on data
  pages) stay in the page content.
- Git commit hash, build date, or environment name in the footer; version
  bump or release process.

## Plan

1. Add a `SourceState` component and a helper that combines a page's
   `DataResult`s into `available | unavailable`; render it on every data
   page and `none` on `/settings`.
2. Add a `StatusFooter` to the shell with the status slot and version;
   expose only the version string from `package.json` via a server-side
   module.
3. Remove the header indicator and the `:has()` inference CSS; add
   marker-keyed footer rules (or a tiny client reader).
4. Remove the home page success line.
5. Style the fixed footer; reserve page space; check long tables, sticky
   table footers, and the narrow-screen menu.
6. Add tests; update docs.

## Acceptance criteria

- [ ] Every page, including `/settings`, shows the footer fixed to the
      bottom of the screen.
- [ ] The footer shows `v` + the exact `package.json` version; changing the
      version and rebuilding updates it with no other edits.
- [ ] The status indicator's visibility depends only on the dedicated
      marker; no status rule references `.filters`, `fieldset`,
      `.data-status`, or `.unavailable`.
- [ ] ONLINE shows in the footer on every data page when all its reads
      succeed; DATA UNAVAILABLE when any read fails; invalid filters and
      empty results keep ONLINE; `/settings` shows neither.
- [ ] The header no longer shows the status.
- [ ] The home page no longer shows "Data source available."; failure
      alerts on all pages are unchanged.
- [ ] The footer follows all 6 theme × mode combinations and both densities
      with WCAG AA text contrast.
- [ ] No content is hidden behind the footer, including the last rows and
      the sticky totals row on `/saw-changes`; no horizontal overflow at
      375 px; the narrow-screen Menu still works.
- [ ] Tests cover all data pages × {available, unavailable, invalid filter},
      `/settings`, footer presence, and version, and fail if a page omits
      the marker.
- [ ] Typecheck, full test suite, and build pass on Node 26; no new
      dependencies.

## Validation requirements

- `npm run typecheck`, `npm test`, `npm run build`.
- Browser check of every page at desktop and 375 px, both densities, with an
  available data source and with `SAW_DB_PATH` pointing at a missing file;
  scroll to the end of `/saw-changes` (unfiltered) to confirm nothing is
  hidden behind the footer; record in the handoff.

## Risks and assumptions

- "Status for this request" is the intended meaning; the indicator does not
  reflect database availability after the page loads.
- Importing `package.json` into client code would ship the whole file; only
  the version string may be exposed.
- If TASK-009 (synthetic test database) lands first, the new tests should
  use its fixture rather than `Examples/`.

## Resolved questions

1. Periodic re-check of the database: **no**. Status reflects page load
   only (human, 2026-12-18).

## Blocker

None.

## Implementation handoff

Not started.

## Review

Not reviewed.
