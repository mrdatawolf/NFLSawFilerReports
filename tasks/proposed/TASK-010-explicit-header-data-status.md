# TASK-010: Explicit data-source status for the header indicator

Owner role: Implementation
Assigned agent: TBD
Proposed by: Claude
Proposed date: 2026-12-18
Approved by:
Approved date:
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-008 (header indicator introduced there)

## Desired outcome

The header's `● ONLINE` / `● DATA UNAVAILABLE` indicator is driven by an
explicit, tested data-source state instead of being inferred from unrelated
page markup, so changes to filters, status messages, or page layout cannot
silently break it.

## Context

- TASK-008 added the indicator in `src/components/dashboard-shell.tsx`. Its
  visibility is decided entirely in CSS (`src/app/globals.css`):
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
- Data reads already return a typed `DataResult` (`ok: true` or
  `{ ok: false, error: { code: "DATA_UNAVAILABLE" } }`) from
  `src/lib/data/database.ts`; pages render `DataStatus` on failure.
- The shell is rendered by the root layout and cannot receive props from
  pages directly (Next App Router server components).
- Found during QA review of TASK-008 (Review finding 4).

## Scope

### Included

1. **One explicit status contract.** Each page states the overall data-source
   state for that request as one of `available`, `unavailable`, or `none`
   (the page makes no reads, e.g. `/settings`). It does this through a single
   dedicated marker that has no other purpose, e.g. a small
   `SourceState` component rendering
   `<meta name="data-source-state" content="…">` or an element with a
   `data-source-state` attribute.
2. **Derive the state from `DataResult`s,** not from UI: `available` only
   when every read the page made succeeded; `unavailable` if any read failed.
   Filter validation errors and "no rows match" results never affect it.
3. **Header reads only that marker.** Replace the `:has()` inference rules in
   `globals.css` with rules (or a small client component) keyed on the
   dedicated marker alone. With no marker or `none`, the indicator is hidden.
4. **Every data page renders the marker:** `/`, `/hours-ran`,
   `/hours-ran/saw`, `/times-ran-vs-total-hours`, `/times-ran`,
   `/early-changes`, `/saw-changes`, `/side-grinding`; `/settings` renders
   `none`.
5. **Tests** that fail if the contract breaks: for each data page,
   rendered output contains the marker with the correct state for an
   available source, a missing source (`SAW_DB_PATH` to a non-existent
   file), and an invalid-filter request (must stay `available`).
6. Update the "Display settings" section of `docs/DEVELOPMENT.md` to describe
   the contract and how a new page must declare its state.

### Excluded

- Live / periodic health checks, polling, or a status API endpoint (see Open
  questions).
- Changes to queries, report logic, `DataResult`, or retry behavior.
- Visual redesign of the indicator beyond what the contract requires.

## Plan

1. Add a `SourceState` component and a helper that combines a page's
   `DataResult`s into `available | unavailable`.
2. Render it on each data page, and `none` on `/settings`.
3. Replace the CSS inference in `globals.css` with marker-keyed rules (or a
   tiny client reader in the shell).
4. Add tests per page for the three cases; update docs.

## Acceptance criteria

- [ ] The indicator's visibility depends only on the dedicated marker; no
      header rule references `.filters`, `fieldset`, `.data-status`, or
      `.unavailable`.
- [ ] ONLINE shows on every data page when all its reads succeed.
- [ ] DATA UNAVAILABLE shows on every data page when any read fails.
- [ ] Invalid filters and empty results keep ONLINE.
- [ ] `/settings` shows neither.
- [ ] Tests cover all data pages × {available, unavailable, invalid filter}
      and fail if a page omits the marker.
- [ ] Typecheck, full test suite, and build pass on Node 26; no new
      dependencies.

## Validation requirements

- `npm run typecheck`, `npm test`, `npm run build`.
- Browser check of the indicator on each page with the real/fake database
  and with `SAW_DB_PATH` pointing at a missing file; record in the handoff.

## Risks and assumptions

- Assumes "status for this request" is the right meaning; the indicator
  does not reflect database availability after the page loads.
- If TASK-009 (synthetic test database) lands first, the new tests should
  use its fixture rather than `Examples/`.

## Open questions for the human

1. Is per-request status enough, or should the header also re-check the
   database periodically (e.g. a lightweight status endpoint polled every
   minute) so a long-open page notices an outage? Proposed: per-request only.

## Blocker

None.

## Implementation handoff

Not started.

## Review

Not reviewed.
