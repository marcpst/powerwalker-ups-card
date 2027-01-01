# Changelog

## 3.3.4 — 2027-01-01

### Runtime rhythm, load gauge and physical battery wave

- The runtime tile wraps its clock and empty state in `.pw-runtime-main` with `padding-block: var(--pw-gap)`, zero auto margins and the Halcyon-scaled tile gap, matching the measured vertical rhythm of Power Outages while preserving the existing battery-only highlight and styling.
- The load gauge uses a larger responsive diameter (`clamp(56px, 36cqw, 176px)`, with `clamp(44px, 42cqw, 64px)` in the narrow tile container), stays right-aligned and is centred vertically in the content area with balanced top and bottom margins. Gauge colours, 24-tick semantics and load calculations are unchanged.
- The 100-square battery wave now physically lifts each square (`translateY` up to a responsive `clamp(1.5px, 0.7cqw, 3px)`) in sync with the existing brightness phase, column stagger and row stagger. Reduced motion, unavailable data and forced colors disable the transform and animation; active count, order and SOC remain untouched.
- Extended Node functional contracts to 118 assertions and the optional Chromium visual regression to 2702 assertions with real `getBoundingClientRect()` vertical-motion measurements, live-running animation checks, load gauge size/position/collision checks and runtime spacing checks. Card version: `3.3.4`. Configuration format, entity mapping, Modbus/read-only behaviour, SOC/runtime calculations and publication metadata structure remain unchanged.

## 3.3.3 — 2027-01-01

### Runtime highlight, battery health pill and meter wave

- The **Czas podtrzymania** runtime tile now uses the ordinary tile surface and ink during line operation and receives the existing active Halcyon gradient/ink/shadow only when the existing operating-mode state reports battery operation. Unknown, unavailable and non-battery modes stay neutral; layout, dimensions and padding are unchanged.
- The full battery-test result tile is replaced by a compact **Bateria OK** / **Battery OK** header pill styled like the **Połączono** pill, with a green dot only for confirmed passing results, an error-coloured dot and readable failure label for failed tests, and neutral no-data status for unknown/unavailable/missing results. The existing test-result tone interpretation and `tile_display_modes`/section/legacy visibility settings are preserved. When the test tile was previously visible in the battery-details grid, its vacated slot stays as an empty spacer so the remaining voltage tiles keep their previous track widths and metric font scaling.
- The duplicated battery status description inside the battery tile is removed. The percentage is centred vertically between the tile title and the 100-square meter by a flexible middle row without width-dependent margins, preserving percentage typography, left alignment, square size, tile padding and minimum height.
- The 100 squares now run a subtle CSS-only left-to-right brightness wave (20 columns, 5 staggered rows, 3.2 s linear loop) using the existing square colours as the base; active count, order and SOC are untouched. `prefers-reduced-motion` disables the wave and filter while preserving static colours; unavailable data stays static. No JavaScript timer, DOM mutation or extra read was added.
- Extended the Node functional suite to 108 assertions and added an optional Chromium/Playwright visual regression (`tests/card-visual-browser.py`) covering four themes, four widths, line/battery/error/unavailable/missing states, SOC 0/50/100 %, configuration compatibility, animation direction/row synchronisation/smoothness and reduced motion. Card version: `3.3.3`. Configuration format, entity mapping, Modbus/read-only behaviour, SOC/runtime calculations and publication metadata structure remain unchanged.

## 3.3.2 — 2027-01-01

### One external 12 px gap token

- Replaced the separate 10 px tile gap and 14 px group gap roles with one canonical `--pw-gap: calc(12px * var(--halcyon-gap, 1))` on the card host. `.pw-tile-grid`, `.pw-visual-grid`, `.pw-section` and `.pw-content` now all consume this token through container `gap`; no width-dependent or per-grid gap override remains.
- Base value and `--halcyon-gap` fallback `1` match Power Outages. Tile padding, typography, radii, icons, functionality and configuration remain unchanged. Added an optional Chromium/Playwright regression (`tests/card-spacing-browser.py`) measuring actual DOM gaps across six themes, four widths and conditional states. Card version: `3.3.2`. No changes to functionality, configuration format, entity discovery, runtime calculations, history, diagnostics, editor, read-only behaviour or UPS controls.

## 3.3.1 — 2027-01-01

### Unified external tile spacing

- Added two semantic spacing roles on the card host: `--pw-tile-gap: calc(10px * var(--halcyon-gap, 1))` for tile grids and `--pw-group-gap: calc(14px * var(--halcyon-gap, 1))` for separate card groups. Both read Halcyon's gap scale first and keep a local factor `1` fallback for standard Home Assistant themes; no card logic detects or requires Halcyon.
- `.pw-tile-grid` and `.pw-section` now consume `--pw-tile-gap`, and `.pw-content` consumes `--pw-group-gap`. The `.pw-tile-grid.pw-visual-grid` rule no longer overrides spacing with a viewport-fluid `clamp(8px, 2.2cqw, 12px)` value, so the main load/battery/runtime grid shares exactly the same horizontal and vertical tile gap as the electrical and battery-detail grids at every width.
- Measured in Chromium at 360, 390, 640 and 1440 px: Halcyon Modern Dark/Light and default HA themes now use 10 px for the main visual grid (previously 8 / 8.536 / 12 / 12 px), while electrical and battery grids remain 10 px. Halcyon Minimal Light uses 14 px (previously 11.188 / 11.938 / 16.797 px for the visual grid), Tactile Dark uses 11.5 px (previously 9.188 / 9.813 / 13.797 px). Separate group gaps remain 14 / 16.1 / 19.6 px respectively and the existing header hierarchy is unchanged.
- Tile padding, typography, colours, radii, icons, internal component spacing, tile layout rules, runtime calculations, entity discovery, history, diagnostics, editor and read-only behaviour remain unchanged. As a direct result of the wider two-column grid gap, the fluid load and battery columns redistribute by about 1 px at affected widths; no fixed tile size rule was changed.
- Extended the compact functional Node suite with eight CSS-contract regression assertions (now 50 total) covering the shared roles, Halcyon fallbacks, absence of a visual-grid gap override and zero outer tile margins.

## 3.3.0 — 2026-12-30

### Visual architecture and optional Halcyon integration

- Rebuilt the card's presentation around shared semantic roles instead of component-specific colours and measurements. With Halcyon active, the card reads native tokens from the theme for fonts, numeric and label typography, weight shift, letter spacing, padding, gaps, radii, semantic surfaces and ink, shadows, glass depth and active states. Halcyon **v1.15.2** is the compatibility target; it remains optional and is never imported or detected by JavaScript.
- Typography now uses Halcyon role tokens first (`--halcyon-font`, `--halcyon-font-display`, `--halcyon-label-font`, `--halcyon-number-font` / `--halcyon-num-font`) with Home Assistant and local fallbacks. Numeric weight follows `--halcyon-number-weight`, `--halcyon-num-weight` and `--halcyon-weight-shift` exactly once; labels and units have their own roles and readable hierarchy.
- Geometry follows `--halcyon-pad`, `--halcyon-gap` and `--halcyon-round` across tiles, pills, metric cells, terminal and editor. Tile padding uses fluid local values multiplied by the native factor. Fixed gaps at or above 6 px follow the theme gap, and small micro-spacing stays explicit. No negative margins or artificial width compensations are used.
- Surfaces use Halcyon surface/surface-2/surface-3 and ink roles with standard Home Assistant fallbacks: neutral icon wells use the well surface and secondary ink; status pills, metrics, alerts and the terminal follow the same hierarchy. Runtime and battery-test result tiles share the native active role (`--halcyon-on`, `--halcyon-on-ink`, `--halcyon-on-shadow`, optional `--hx-g` gradient), with `--state-active-color`, `--primary-color`, `--text-primary-color` and no decorative gradient as neutral fallbacks. The dedicated green connection/line-mode dot is preserved.
- Responsiveness now comes from local named CSS containers on the card, every data tile and the editor. Fluid `clamp()`/container units adjust horizontal card padding, round button geometry and narrow tile interiors; natural auto-fit grids replace fixed column counts; the main load/battery pair remains side by side from 280 px and reflows below that width. Narrow load tiles use a compact two-row arrangement without px compensation. `--halcyon-zoom` is applied natively to the card with a neutral fallback.
- Preserved the existing read-only feature set and behaviour: telemetry, 24-tick load gauge, animated 100-square battery meter, runtime clock, Recorder temperature chart with gaps, battery test result, active warnings, terminal diagnostics with native `more-info`, visual editor ordering/visibility/mapping, keyboard/focus and reduced-motion/high-contrast/forced-colors handling.
- Separated sources into `src/powerwalker-ups-card.js` and `src/powerwalker-ups-card.css`; `npm run build` generates the standalone `dist/powerwalker-ups-card.js`. Kept verification deliberately small: extended package integrity/fallback validation, added a compact 42-assertion functional Node suite, and added one minimal GitHub Actions workflow for checkout, Node setup, dependency install, build and package validation. No large legacy assertion suite or browser matrix was added; optional browser checks are not part of CI or runtime dependencies.
- Updated README for end users: supported model, honest backend/entity requirements, optional Halcyon styling, current Marketplace/HACS/manual installation and updating, supported configuration, troubleshooting and development commands. No `README.pl.md` existed, so no Polish variant was maintained.

### Compatibility

- Card version: `3.3.0`. No changes to the companion integration/backend, Modbus communication, entity IDs or role mapping, entity discovery, services, UPS controls, configuration format, public custom elements or read-only behaviour. The card has no device schedule or write controls, and none were added.
- Halcyon is not required. Standard Home Assistant supplies base tokens and every optional Halcyon/`--hx-*` use has a complete fallback; removing the theme does not affect rendering or interactions.
- Existing Marketplace metadata remains valid: `hacs.json` declares the single `powerwalker-ups-card.js` module and Home Assistant minimum `2026.10.0`.

## 3.2.1 — 2026-12-28

- Metric tiles and the temperature tile use neutral theme-surface icon discs with secondary-text icons, matching the Rekuperacja reference instead of accent-tinted circles.
- Kept tile geometry, typography, values, chart colors and the 3.2.0 header unchanged.

## 3.2.0 — 2026-12-28

- Header geometry aligned with the Rekuperacja reference: centered wrapping title, 44 × 44 px round action, 22 px icon and matching hover/focus treatment.
- Preserved existing configuration and theme-driven card behaviour.

## 3.1.0 — 2026-12-28

- Green status dot only for confirmed communication and confirmed line mode.
- Battery test tile titled “Battery test” with a visible round icon background.
- Added the header battery-check action in its safe inactive state; no UPS write path exists.
- Simplified repository documentation and release checks.

## 3.0.0 — 2026-12-28

- Complete theme-driven visual layer following Home Assistant and optional Halcyon tokens.
- Removed the card-owned status palette and card-authored gradients.
