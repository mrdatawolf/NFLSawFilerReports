# TASK-008: Industrial HMI restyle and display settings page

Owner role: Implementation (UX)
Assigned agent: TBD (proposed: interface-designer)
Proposed by: Claude
Proposed date: 2026-12-18
Approved by: Patrick
Approved date: 2026-12-18
Related contracts: None
Related ADRs: ADR-001
Dependencies: TASK-001 through TASK-007 (completed)

## Desired outcome

The dashboard looks and feels like an industrial HMI / SCADA screen (in the
spirit of a Node-RED dashboard or PLC operator panel) instead of a generic
light web page, and users can choose their display preferences — light /
dark / auto mode, a color theme, and a compact / normal layout — from a Settings page reached by a
settings button in the navigation.

## Context

- The human chose the **"Dark SCADA panel"** direction over an ISA-101
  high-performance (gray, color-for-alarms-only) direction, and then asked
  for a settings page offering light/dark/auto and themes. On review the
  human added a compact / normal layout setting, confirmed the three themes,
  and confirmed SCADA in Dark mode as the default. A font-size setting was
  considered and deliberately excluded (likely to cause layout problems in
  practice).
- Current styling is small and centralized: `src/app/globals.css` (43 lines),
  two page CSS modules (`saw-changes`, `side-grinding`), the nav in
  `src/components/dashboard-shell.tsx`, and hard-coded Recharts colors in
  `src/components/{hours,comparison,total-hours}-charts.tsx`
  (`#168bd2`, `#776ba5`, `#777`, and the `sawColor()` palette exported from
  `comparison-charts.tsx`).
- The database is read-only (`readonly: true` in `src/lib/data/database.ts`)
  and the app has no user accounts, so preferences cannot be stored
  server-side; they are per-browser.
- All users are on the mill's local network; no external fonts/CDNs should
  be introduced.

### Target look ("Dark SCADA panel")

- Dark slate background (~`#1b2228`), raised panels (~`#252e36`), light
  text (~`#d8e0e6`).
- Square-cornered panels with a titled header strip (e.g. `FILTERS`,
  `SUMMARY`, `TREND`) and thin borders — no soft cards or large radii.
- Uppercase, letter-spaced labels and headings; tabular / monospace
  numerals for values in tables and readouts.
- Bright, high-contrast data colors: cyan primary series (~`#2ec4e6`),
  green for OK/available (~`#3ccf6e`), amber for warnings/unavailable
  (~`#f0b429`), red reserved for alarms/errors.
- Left-side vertical navigation styled like HMI screen-select buttons, with
  a clear active-screen indicator, plus a header bar showing the app name and
  a data-status indicator (e.g. `● ONLINE` / `● DATA UNAVAILABLE`) driven
  by existing data-status information only.
- Collapses to a usable layout on narrow screens (nav becomes a top bar or
  toggle).

## Scope

### Included

1. **Theme system**
   - All colors, borders, and surface values in CSS custom properties
     (design tokens) set on `<html>` via attributes, e.g.
     `data-theme="scada"` and `data-mode="dark|light"`.
   - Replace hard-coded colors in `globals.css`, the page CSS modules, and
     the three chart components with tokens. Charts must follow the active
     theme and mode, including after a change without a full reload.
   - Per-saw categorical colors (`sawColor`) remain distinguishable in every
     theme × mode combination.
2. **Industrial restyle** of the shell, nav, filters, tables, panels,
   status messages, buttons, inputs, and charts, per "Target look" above.
3. **Themes** — three to start, each with a light and dark variant:
   - `SCADA` (default) — the target look above.
   - `High-Performance (ISA-101)` — neutral grays, color reserved for
     exceptions.
   - `Classic` — the current green palette, kept for users who prefer it.
4. **Mode**: `Light`, `Dark`, `Auto` (follows the OS
   `prefers-color-scheme`, and updates live when the OS setting changes).
   Default: `Dark`.
5. **Layout density**: `Normal` (default) and `Compact`. Compact reduces
   spacing tokens only — panel/page padding, gaps, table cell padding, and
   control heights — so more rows and charts fit on screen. It must not
   change font sizes, hide content, or alter column sets. Set via an
   attribute on `<html>` (e.g. `data-density="compact|normal"`).
6. **Settings button** (gear icon with accessible label "Settings") in the
   navigation on every page, linking to a new **`/settings`** page.
7. **`/settings` page** with grouped controls for Mode, Theme, and Layout, a live
   preview (choices apply immediately), and a "Reset to defaults" action.
8. **Persistence** in `localStorage` (per browser). The saved preference is
   applied before first paint (small inline script in the root layout) so
   pages do not flash the wrong theme. If storage is unavailable or the value
   is invalid, fall back to defaults silently.
9. Update `docs/DEVELOPMENT.md` (and `docs/ARCHITECTURE.md` if it describes
   UI structure) with the token / theme approach and how to add a theme.

### Excluded

- Any change to queries, report calculations, filters' semantics, routes of
  existing pages, or the data layer.
- Any database write or server-side preference storage; user accounts.
- Settings beyond Mode, Theme, and Layout density — in particular a
  font-size setting (excluded by the human), default filters, or units.
- New runtime dependencies (UI kits, icon libraries, theme libraries).
  An inline SVG gear icon is sufficient.
- Live/real-time data polling; the "ONLINE" indicator reflects only the
  existing per-request data-status result.

## Plan

1. Define token set (surface, panel, border, text, muted text, accent,
   series-1..n, ok, warn, alarm, focus, plus spacing / control-height
   tokens) and the theme × mode and density value tables.
2. Refactor `globals.css` and the two CSS modules onto tokens; restyle to the
   SCADA look.
3. Rework `dashboard-shell.tsx` into header + left nav with active-screen
   state and the Settings button.
4. Add a small client-side theme module: read/validate/save preference,
   resolve Auto, set `<html>` theme / mode / density attributes, notify listeners; inline pre-paint
   script in `layout.tsx`.
5. Make the chart components read token values (e.g. computed CSS
   variables) and re-render on theme/mode change.
6. Build `/settings` with accessible radio groups for Mode, Theme, and
   Layout, and a reset action.
7. Add tests; update docs.

## Acceptance criteria

- [ ] Default appearance (no saved preference) is the SCADA theme in Dark
      mode with Normal layout, as described in "Target look".
- [ ] Every page shows a Settings button in the navigation that leads to
      `/settings`; the current page is visibly indicated in the nav.
- [ ] `/settings` lets the user choose Mode (Light / Dark / Auto) and Theme
      (SCADA / High-Performance / Classic), and Layout (Normal / Compact);
      choices apply immediately,
      persist across reloads and pages, and "Reset to defaults" restores the
      defaults.
- [ ] Auto follows the OS color scheme, including a live OS change.
- [ ] No flash of the wrong theme on load when a preference is saved.
- [ ] Charts, tables, inputs, status messages, and focus outlines use the
      active theme in all six theme × mode combinations; no hard-coded colors
      remain outside the token definitions.
- [ ] Text and essential UI meet WCAG 2.1 AA contrast in all six
      combinations; all controls are keyboard operable with visible focus;
      the skip link still works.
- [ ] Compact layout visibly tightens spacing on every page without changing
      font sizes or hiding content, and works with every theme and mode.
- [ ] Invalid or missing stored preferences fall back to defaults without
      errors.
- [ ] Layout remains usable at ~375 px wide and on desktop, in both
      densities.
- [ ] No changes to report numbers: all existing tests pass unchanged.
- [ ] No new runtime dependencies; no external network requests.

## Validation requirements

On Node 26 (`nvm use`):

- `npm run typecheck`, `npm test`, `npm run build` all pass.
- New tests cover: preference parsing/validation and defaults, Auto
  resolution, density preference, settings page rendering with the Settings link present in the
  shell.
- Manual check with `npm run dev` of every report page in each theme × mode
  combination, both densities, plus the narrow-screen layout; record the result and a
  contrast check summary in the implementation handoff.

## Risks and assumptions

- Recharts SVG `fill`/`stroke` props may not resolve `var(--token)`
  reliably; reading computed values in the client chart components is the
  assumed approach.
- The pre-paint inline script must be compatible with Next 16 App Router
  rendering and not cause hydration warnings (e.g. `suppressHydrationWarning`
  on `<html>`).
- Per-browser storage means shared floor PCs share one preference; assumed
  acceptable.

## Resolved questions

1. Extra settings: add a Compact / Normal layout setting. Font-size setting
   excluded — likely difficult to support in practice.
2. Default: SCADA theme in Dark mode (confirmed).
3. Themes: SCADA, High-Performance (ISA-101), Classic (confirmed).

## Blocker

None.

## Implementation handoff

Not started.

## Review

Not reviewed.
