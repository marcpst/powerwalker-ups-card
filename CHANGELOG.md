# Changelog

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
