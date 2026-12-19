# TASK-008: Industrial HMI restyle and display settings page

Owner role: Implementation (UX)
Assigned agent: openai-coder (OpenAI Codex)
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

TASK-008 · openai-coder (OpenAI Codex) · 2026-12-18

### Changes made

- Added `src/lib/display.ts`, `src/app/settings/page.tsx` and `tests/display.test.tsx`.
- Updated `src/app/{layout.tsx,globals.css,saw-changes/page.module.css,side-grinding/page.module.css}`
  and `src/components/{dashboard-shell,hours-charts,comparison-charts,total-hours-charts}.tsx`.
- Moved this record from approved through in-progress to review. The checkout's
  Git metadata was read-only so both git mv operations used a temporary copy
  of the index. The working tree move is unstaged.

### Validation performed

Used `source ~/.nvm/nvm.sh && nvm use` (Node 26.14.0) before npm commands.

- `npx vitest run tests/display.test.tsx` passed 4/4.
- `npm run test:data` passed 9/9.
- `npm test` passed 75/75 across 13 files on both runs.
- `npm run typecheck` passed three times with zero diagnostics.
- `npm run build` passed twice, generating 3/3 static pages including Settings.
- `npm run dev` declined a duplicate instance. Used the checkout's existing
  server at 127.0.0.1:3000. `node /tmp/check008.cjs` checked home and the five
  chart routes before interruption on the large all-history Saw Changes page.
  `node /tmp/detail008.cjs` passed Early Changes (rechecked after hot reload),
  Saw Changes and Side Grinding (Jan 1–10 2024), and Settings.
  Across both Chromium runs all nine routes fit at 375 and 1440 px in both
  densities and six palettes (216 combinations). The harness switched root
  attributes in place, checked document width and sampled SVG colors.
  All five chart routes showed six distinct computed series colors per width.
  Reviewed narrow Settings and Hours Ran screenshots. Tested keyboard skip to
  main, active navigation, radio selection, persistence, live OS switching and reset.
  No external requests or hydration errors observed. A local 404 and initial
  Recharts sizing warnings appeared during development.
- `npm start -- --port 3018` served the production build. `node /tmp/paint008.cjs`
  passed 3/3 before hydration with JS bundles blocked (saved, corrupt and
  inaccessible storage). Stopped the temporary server.
- `git diff --check` passed. Browser and contrast helpers were temporary.

### Acceptance criteria evidence

SCADA Dark Normal is the fallback. Native fieldsets, radios, links and buttons
support keyboard use. Compact changes spacing only. The shared shell marks the
active screen and uses existing request outcomes without polling. SVG variables
repaint live. Existing tests, dependencies, report logic and queries are unchanged.

`python3 /tmp/contrast008.py` computed WCAG relative luminance ratios from CSS
tokens. Each cell is the minimum against base, panel and header strip, expressed
as a ratio to 1. All text exceeds 4.5 and control borders exceed 3.

| Theme and mode | Main | Muted | Accent / focus | OK | Warning | Border |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| scada dark | 9.19 | 6.66 | 6.39 | 6.58 | 7.43 | 3.84 |
| scada light | 11.69 | 6.18 | 6.05 | 5.58 | 6.12 | 3.71 |
| classic dark | 10.13 | 6.90 | 7.75 | 6.30 | 7.12 | 4.47 |
| classic light | 11.24 | 5.32 | 5.75 | 6.19 | 6.79 | 4.04 |
| high-performance dark | 9.93 | 6.59 | 10.37 | 9.93 | 6.83 | 3.64 |
| high-performance light | 10.95 | 6.19 | 13.09 | 10.95 | 5.45 | 3.78 |

### Assumptions and deviations

Preferences are shared per browser. Settings has no data request so it omits
connection status. High-Performance keeps subdued category colors for saw
identification. CSS variables worked in SVG without a JS redraw. Browser
automation and selected manual screenshot checks replaced a fully manual matrix.

### Unresolved risks

All-history detail rendering was slow and the full unfiltered matrix remains
unverified. Chromium only. Similar saw hues are possible with hundreds of IDs,
so retain the labeled key and tooltips. Header status assumes report filters
remain enabled only after successful reads. Independent accessibility and
floor-display review remain pending.

### Documentation updated

Updated `docs/DEVELOPMENT.md` with token, persistence and theme extension
guidance. `docs/ARCHITECTURE.md` contains no UI description.

### Review fixes (2026-12-18)

Implemented by openai-coder (OpenAI Codex). Items 2 and 4 below were
human-approved additions to scope.

1. Restored 0.75 fill opacity on per-saw Cells in comparison-charts.tsx and
   total-hours-charts.tsx while retaining the theme colors.
2. Added the header Menu button and collapsible navigation in dashboard-shell.tsx
   and globals.css. Through 850 px it starts closed and closes on navigation.
   Wider screens retain the sidebar. Added the ARIA relationship and default
   state test in tests/display.test.tsx.
3. Added var(--gap) below calculation disclosures in globals.css.
4. Added src/app/favicon.ico, a generic SCADA cyan gear in three sizes.

Validation used `source ~/.nvm/nvm.sh && nvm use` (Node 26.14.0).

- `npx vitest run tests/display.test.tsx` passed 5/5.
- `npm run test:data` passed 9/9.
- `npm run typecheck` passed with zero diagnostics.
- `npm test` passed 76/76 in 13 files.
- `npm run build` passed with 4/4 static pages generated.
- `npm start -- --port 3128` served the build and was stopped after testing.
  The existing development server on port 3000 was left running.
- `node /tmp/review008.cjs` passed in Chromium. All nine routes fit at 375 px
  with the menu open and closed in both densities (36/36). Checked keyboard
  focus, opening and navigating to Settings, automatic closing, current link,
  850/851 px breakpoint, computed bubble opacity on three routes and disclosure
  gaps of 19.2 and 10.4 px. Both /favicon.ico and the linked icon returned
  HTTP 200 with zero browser console errors or 404 responses.
- `git diff --check` and `git diff --exit-code -- next-env.d.ts` passed.

The Git index was read-only, so lifecycle moves were working-tree only.
The build-generated next-env.d.ts was restored from the index. Browser coverage
was limited to Chromium with Jan 1–10 2024 filters on both detail logs.
Existing Recharts initial sizing warnings remain in server output.

## Review

Reviewer: Claude (QA), 2026-12-18. Human final review pending.

Independent validation on Node 26.14.0 (production build, `next start` on
port 3100, headless Chromium via Playwright):

- `npm run typecheck`: pass. `npm test`: 75/75 pass (13 files).
  `npm run build`: pass, `/settings` generated as static.
- No hard-coded colors remain outside the token blocks in `globals.css`.
  `src/lib/data`, `src/lib/reports`, and `package.json` are unchanged.
- Browser checks (all pass): defaults SCADA/Dark/Normal; saved preferences
  applied by the inline script with all JS chunks blocked (proves pre-paint,
  not hydration); corrupt storage falls back to defaults with no errors;
  settings apply immediately, persist across navigation, and are reflected
  on return; Reset restores defaults; Auto follows a live OS scheme change;
  chart bar fill and per-saw `hsl(calc(var()))` colors resolve to real
  colors (40/40 distinct) and recolor live on mode change; ONLINE shown /
  OFFLINE hidden on a report page; current page marked in nav; first Tab
  focuses the skip link and Enter moves focus to `main`; visible focus
  outline; no horizontal page overflow at 375 px on all 9 routes in both
  densities; no hydration warnings.
- Screenshots reviewed for all 6 theme × mode combinations, compact, mobile,
  and settings.

Findings:

1. **Minor regression:** `fillOpacity={0.75}` was removed from the per-saw
   bubble cells in `comparison-charts.tsx` and `total-hours-charts.tsx`.
   Overlapping bubbles in the dense low-count region now fully hide each
   other. Not required by the task; recommend restoring the opacity.
2. **Nit (mobile):** at 375 px the nav is a 2-column grid of 9 buttons that
   fills most of the first screen before the page content. Meets "usable",
   but a collapsible toggle would match the task's intent better.
3. **Nit:** the "How these comparisons are calculated" disclosure sits flush
   against the following panel (no gap).
4. **Design note:** the header ONLINE / DATA UNAVAILABLE indicator is
   inferred in CSS (`:has()`) from enabled filters or the home status
   element; it is coupled to that markup and will silently show nothing if
   it changes.
5. **Pre-existing, not this task:** `/favicon.ico` returns 404 (console
   error on first load).

Verdict: acceptance criteria met; recommend fixing finding 1 before
acceptance. Findings 2–4 at the human's discretion.

Human decisions on findings (2026-12-18): fix 1, 2 (nav toggle), 3, and 5
(favicon placeholder) in this task; finding 4 split out as TASK-010
(proposed).

### Re-review after fixes (2026-12-18)

Reviewer: Claude (QA). Same environment as above; production build on port
3100.

- `npm run typecheck`: pass. `npm test`: 76/76 pass (13 files).
  `npm run build`: pass.
- Original 21 browser checks re-run: all pass, including no console errors
  on all 9 routes (favicon 404 gone).
- Fix checks (all pass): `/favicon.ico` 200; bubble computed
  `fill-opacity` 0.75; 19.2 px gap after the calculation disclosure; wide
  screens hide the Menu toggle and always show the nav; at 375 px in both
  densities the nav is collapsed by default (page title at 130 px normal /
  90 px compact), Enter on Menu opens it with `aria-expanded="true"`, the
  current page and Settings are shown, and it closes after navigating with
  no horizontal overflow.
- Unfiltered all-history detail pages (not covered by the implementer):
  `/saw-changes` renders 17,999 rows in 5.6 s; `/side-grinding` renders 506
  rows in 0.2 s; no page errors.

Verdict: findings 1, 2, 3, 5 resolved. Ready for human final review.
