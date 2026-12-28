# PowerWalker UPS Card

`custom:powerwalker-ups-card` is a dependency-free, single-file Lovelace card for the [PowerWalker UPS integration](https://github.com/marcpst/powerwalker-ups-integration). It is **presentation-only and read-only**, automatically discovers devices from its own `powerwalker_ups` integration, supports several UPS units and manual alternative entities, and derives every colour/typography/surface from the active Home Assistant theme (including Halcyon).

[Polski README](README.pl.md) · [Changelog](CHANGELOG.md) · [Release notes 2.0.0](docs/RELEASE_NOTES_2.0.0.md)

## Install with HACS (recommended)

This directory is a standalone HACS **Dashboard/Plugin** repository named `powerwalker-ups-card`; the intended public repository is `marcpst/powerwalker-ups-card` release `v2.0.0`.

1. HACS → **⋮ → Custom repositories** → add the plugin repository URL, category **Dashboard**.
2. Install **PowerWalker UPS Card** `2.0.0`.
3. HACS copies `dist/powerwalker-ups-card.js` and registers/updates its Lovelace module resource under `/hacsfiles/powerwalker-ups-card/powerwalker-ups-card.js?hacstag=…` (or offers to add it; accept if asked). The HACS tag is the cache-busting value — never edit a published JS file under the same URL.
4. Reload the browser page / clear the dashboard cache if a dashboard was already open. No restart is normally needed for a static module.

Manual fallback: copy `dist/powerwalker-ups-card.js` to `/config/www/powerwalker-ups-card/powerwalker-ups-card.js` and add a **JavaScript module** resource `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=2.0.0`. The card is **not** delivered by installing the integration repo; they are independent HACS packages.

## Quick start

```yaml
type: custom:powerwalker-ups-card
```

The card discovers only entity registry entries whose `platform` is `powerwalker_ups`, groups them by own Device Registry device, and maps roles by the integration's stable `<entry_id>_<role>` unique IDs. It preserves manually renamed entity IDs and unavailable states. It never considers native `ups`, legacy `sensor.ups_*`, `binary_sensor.ups_na_baterii` or another UPS integration.

With one device, no selection is needed. With several devices, choose the desired one in the visual editor (**UPS device**) or set `device_id`:

```yaml
type: custom:powerwalker-ups-card
name: UPS rack
device_id: 0123456789abcdef0123456789abcdef  # selected device id (or states:2 in minimal no-registry fallback)
```

Automatic mode prefers the primary/unsuffixed device; an explicitly selected device that disappears is **not** silently replaced by another UPS — the card shows its neutral setup state until the selection is corrected. If a minimal frontend object exposes no registry, canonical states plus HA `_2`, `_3` duplicate suffixes provide a deterministic fallback (`states:2`, …).

### Manual mapping and no integration

Any role may be overridden with another HA entity in `entities:` or the editor. Unspecified roles still come from the selected own-integration UPS. Supplying manual entities alone works without the integration (for example a battery and temperature sensor), while unmapped roles stay unavailable. Connection status is `Connected` only when a card-owned integration device is available; manual third-party states alone never assert UPS connectivity.

```yaml
type: custom:powerwalker-ups-card
name: Solar UPS
entities:
  battery_level: sensor.my_ups_battery
  mode: sensor.my_ups_mode
  battery_runtime: sensor.my_ups_runtime
  temperature: sensor.my_ups_temperature
  output_load_r: sensor.my_ups_load
  warning_low_battery: binary_sensor.my_ups_low_battery
sections:
  main: true
  electrical: true
  battery: true
  diagnostics: true
```

Roles cover all integration outputs: `manufacturer`, `model`, `firmware`, `serial_number`, `mode`, `topology`, `battery_level`, `battery_status`, `battery_test_result`, `battery_runtime`, `battery_voltage_positive`, `battery_voltage_negative`, `temperature`, `input_frequency`, `bypass_frequency`, `bypass_voltage`, `input_phases`, `output_phases`, `input_source`, `bypass_phases`, `battery_cells`, `abm_status`, `rated_apparent_power`, `rated_active_power`, `nominal_output_voltage`, `nominal_output_frequency`, `load_segment_count`, `load_segment_supported`, the 22 `warning_*` bits, and phase families `<family>_<r|s|t>` for `input_voltage`, `output_voltage`, `output_current`, `output_real_power`, `output_apparent_power`, `output_load`. Defaults always target `sensor.powerwalker_ups_<role>` / `binary_sensor.powerwalker_ups_<role>`.

## What the card displays

- **Header:** commercial title, optional user name; no firmware clutter. Own-integration connection state as a small rounded status capsule with coloured dot (`Połączono` / `Rozłączono` / unknown), independent from UPS operating mode.
- **Main:** load tile with large value and **24 discrete segments**, battery tile with fluid height following the real SoC and two organic CSS-animated waves, runtime tile `HH:MM:SS` with `h`, `min`, `s` beneath digit groups. Battery `0%` hides liquid; missing/unavailable hides liquid; `prefers-reduced-motion` stops all motion.
- **Electrical/battery details:** input/output voltage, active/apparent power, currents, frequencies, battery test result, battery voltages. Unavailable readings are `—`; missing is never zero.
- **Temperature:** current value plus condensed history sparkline, colour green only for a positive battery-test result; failure uses error tone; unknown/default uses neutral muted.
- **Warnings/alerts:** only real active warnings and errors; there is no always-green “everything is OK” banner.
- **Diagnostics:** one collapsed native `<details>`; see below.
- All values for normal operation come exclusively from `hass.states`. Clicking a tile sends only read-only `hass-more-info`.

## Temperature history — real Home Assistant Recorder

The single controlled communication exception is the official authenticated frontend API:

```js
hass.callWS({
  type: "history/history_during_period",
  start_time, end_time, entity_ids: [mappedTemperatureEntity],
  include_start_time_state: true, significant_changes_only: false,
  minimal_response: true, no_attributes: true,
});
```

No raw WebSocket, fetch/XHR/REST, credential handling, UPS/Modbus client, service call, external chart library or extra HA entities are used.

- Fetches on component initialization for the **selected temperature entity only** (the same entity a tile click opens in HA more-info). Queries the latest **4 hours** (48 × 5 minutes).
- Parses real Recorder compact (`s`, `lu` epoch seconds) and full (`state`, `last_changed`/`last_updated` ISO) rows. `unknown`, `unavailable`, non-numeric/NaN/Infinity rows are not plotted.
- UTC-epoch-anchored **five-minute arithmetic mean** per bucket of valid real readings; timestamp is the mean observation time. No forward-fill, copy of current value, synthetic repetition or interpolation. At most the latest **48** aggregated samples are kept; the oldest are dropped.
- Missing or invalid buckets break the SVG path into separate `M` subpaths rather than joining across a gap. Isolated valid samples render as dots instead of invented lines. One real sample never becomes a full-width flat line. Truly equal multiple samples may draw a real horizontal line.
- X is time-scaled (not evenly spaced by record index). Y auto-scales to observed min/max with fixed viewBox `0 0 100 40` and `3.5` padding top/bottom; tiny real changes remain visible. Line stroke is `2px`, area is 18% tint, no transitions/animations are attached to paths.
- Cache is per component/entity in memory. The next request is allowed only after a controlled **5-minute refresh interval**, never per render; in-flight identical requests are deduplicated. New data refreshes in place keeping DOM nodes stable. A failed API retains the last correct samples/path; no cache means a neutral hidden graph (state `empty` for no history, `error` for failure). Theme change does not re-query because entity data is unchanged.
- Refresh/empty/error states are internal (`data-history-state`), not artificial visual status text. Recorder purge/retention or no configured history yields no graph, not fake data.

## Theme integration and gradients

Every token is resolved live from the active HA theme through the shadow DOM. No theme-specific selectors/templates, hard-coded new gradient stops or screenshot-sampled colours are used. Public Home Assistant tokens (`--primary-text-color`, `--secondary-text-color`, `--ha-card-*`, `--success-color`, `--warning-color`, `--error-color`, typography/spacing/radius) have existing fallbacks. Halcyon tokens are optional first choices; standard HA themes work without Halcyon. Changing the theme (including Halcyon light/dark and Gradients on/off) updates computed styles in place without page reload.

### Runtime tile (`Czas podtrzymania`)

- Semantic source: `--halcyon-warn` (optional alias) → `--warning-color` → `--pw-warn`; `--pw-warn` is `--halcyon-warn-text` → `--halcyon-orange` → `--warning-color` → existing fallback. Halcyon's generated YAML defines `halcyon-warn-text` and `warning-color` in light/dark blocks and documents an optional `halcyon-warn`; for example Modern dark `warning-color: #f2c35c` / `halcyon-orange: #ffb36b`, Modern light `warning-color: #c9971f` / `halcyon-orange: #d9822b`.
- Native gradient: Halcyon has **no dedicated runtime/amber gradient token**. Its generic coloured-tile sheen is `--hx-g: linear-gradient(160deg, rgb(255 255 255 / .2), rgb(255 255 255 / 0) 50%, rgb(0 0 0 / .16))` from `halcyon-ui.css`, controlled by `--halcyon-gradients: on` and `--halcyon-gradients-pick`. The card layers `var(--hx-g, none)` first when the theme supplies it.
- Token-built wash: `radial-gradient(140% 160% at 0% 0%, color-mix(in srgb, var(--pw-runtime-tint) 10%, transparent) 0%, transparent 58%)` over neutral theme `--halcyon-surface-2`/HA surface. This follows Halcyon's native active `ha-tile-card` radial-tint pattern but is deliberately subtle. Hover changes only the base surface, not the gradient recipe.
- Standard HA themes receive the radial wash from HA `--warning-color`; Halcyon themes with explicit `--halcyon-gradients: off` or pick `off` get `background-image: none` (no decorative gradient), while pick `on` restores it. Variants that do not expose native sheen still receive the subtle real-token wash rather than a bespoke colour.

### Battery-test result tile

- Positive `no_failure`/`ok`: `--halcyon-green` → `--success-color` → existing `--pw-ok`; e.g. Modern dark `halcyon-green: #7ee2a8`, light `#1f9e5f`. Radial wash is the same native-pattern formula at **11%** plus optional native `--hx-g`. No green for any other result.
- Negative `failure_or_warning`/`failure`: **warning surface**, not red/danger and not green: same warning token chain as runtime at **10%** radial wash plus optional native sheen. Unified text uses `--halcyon-strong` → primary text for contrast.
- Unknown/idle/unavailable/missing: plain neutral `surface-2`, `background-image: none`, no tint or sheen.
- Same explicit gradients-off/pick rules as runtime apply to both positive/negative decoration.

### Temperature sparkline

Green only when battery test is OK: `--halcyon-green` → `--success-color` → `--state-active-color` → `--pw-ok`. Failed test: `--halcyon-red` → `--error-color` → `--pw-danger`. Neutral default/missing: `--pw-muted`. Area fill is 18% of the line colour. No check icon, no “OK” text, no chart animation.

## Diagnostics section (complete redesign)

The prior problem was structural, not just the heading: every diagnostic used `.pw-tile-meta` with bare 16px icons, dense type (12/14px), 58px minimum height, 8px grid gaps and no shared component pattern, while the rest of the card used Halcyon/WANAS circular wells and full tile typography.

The entire section now uses the shared tile/icon-well system:

- Summary is a roomy surface tile (`min-height: 64px`, 10–12px scaled padding, 11px gap, tile radius, no border) with the `information-outline` glyph inside the same **40px circular `pw-icon-well`** as other status tiles, a readable title and a 28px circular chevron well that rotates when open. Native `<details>` remains collapsed by default.
- Expanded body uses the same two-column borderless tile grid as electrical/battery measurements (one column below 230px container). Three hierarchy labels organise **all 20 fields** without extra nested panels or arbitrary separators: device information (commercial model + manufacturer, raw model diagnostic, firmware, serial, topology), nominal/configuration (apparent/active rated power, nominal output V/Hz, input/output/bypass phases, battery cells, load segment count/supported), technical (input source, ABM, fan, charger).
- Every metric tile has a 40px circular well, 18px MDI glyph, theme surface/radius/shadow, minimum 84px height, shared label/value hierarchy, no border. Unavailable values remain muted `—` with proven contrast; values wrap without horizontal overflow. Every previous role and static value is retained; mapping/logic and entity click behavior are unchanged.

## Responsive, accessibility and safety

- Container-query layout keeps two load/battery columns where width permits and collapses to one at very narrow widths; tabs/pills/values do not overflow. Tested widths: 240, 320, 390, 768, 1024, 1366 CSS px.
- Visible focus outlines, `aria-label`s on interactive tiles, `aria-hidden` decorative graph/waves, semantic buttons and native disclosure.
- `prefers-reduced-motion: reduce` disables wave swell/drift and transitions.
- Runtime has no dependencies, telemetry, network fetch, writes, entities or services. Only official `hass.callWS` for temperature history and `hass-more-info` on click.

## Development and tests

Requires Node.js 22+ for the dependency-free DOM harness. Browser tests additionally require local Firefox; they use Marionette with JSON DOM/computed-style metrics and **never use screenshots**.

```bash
npm run syntax       # node --check dist JS + test harness
npm run validate     # HACS plugin layout/metadata/read-only boundary
npm test             # Node DOM + async lifecycle + discovery/editor checks
```

Repository CI (`.github/workflows/validate.yml`) runs syntax/metadata/tests on every push/PR. The maintained project test suite also exercises Firefox against mock themes/states and fake official Recorder responses; it is not a real HA frontend or physical-UPS test.

## Compatibility, updates and limitations

- Integration companion: `powerwalker_ups` 2.0.0 (same product release). Card can also work entirely via manual entities. Does not depend on WANAS/Halcyon/other cards.
- HACS updates the JS file under a new `hacstag`; keep the existing resource entry and let HACS update it, don't create duplicates.
- Remove via HACS/delete resource and remove card configs if desired; no entities or backend data are created.
- Tested against captured real device states, captured theme token profiles including HA light/dark and Halcyon Modern/Tactile/Glass/Condensed/Minimal/Night, and browser mock Recorder responses. Not tested on a physical phone or live production frontend by this release preparation; no actual production deployment occurred. Recorder data availability/retention remains a Home Assistant setting.
- MIT license — see [LICENSE](LICENSE).
