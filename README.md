# PowerWalker UPS Card

`custom:powerwalker-ups-card` is a dependency-free, single-file Lovelace card for a PowerWalker UPS. It is **read-only**: it displays measurements, a compact temperature history chart and diagnostics without changing the UPS, automations, entities or Home Assistant configuration.

The card automatically discovers devices created by its companion [PowerWalker UPS integration](https://github.com/marcpst/powerwalker-ups-integration), supports several UPS devices, and lets you assign alternative entities manually. It is presentation-only and uses standard Home Assistant theme variables; no custom theme is required.

[Polski README](README.pl.md) · [Changelog](CHANGELOG.md) · [Release notes 2.2.0](docs/RELEASE_NOTES_2.2.0.md) · [Companion integration](https://github.com/marcpst/powerwalker-ups-integration)

## Features

- Compact header with device name, connection capsule (dot and text) and separate operating mode. Firmware is available in Diagnostics, not in the header.
- Load tile with a large percentage and a circular 24-segment gauge scaled from real load.
- Battery tile with green animated liquid rising proportionally to state of charge. The header stays clear; at 0% no liquid is shown.
- Runtime in `HH:MM:SS` format with hour, minute and second units under the digits.
- Separate input/output voltage, active power, apparent power and other electrical readings.
- Temperature tile with the current value and an SVG history line based on Home Assistant Recorder.
- Real active warnings only; when none are active there is no “everything is OK” banner.
- Collapsed-by-default monospace terminal-style Diagnostics containing all device and configuration fields.
- Responsive layout for narrow cards and desktop dashboards, Polish and English UI, keyboard-accessible controls and reduced-motion support.
- Two-pane visual editor with a live, read-only preview of the actual card. Click any tile in the preview to open, scroll to and highlight its visibility setting without changing it.
- Independent show/hide control for every real tile, plus the existing whole-section switches. Settings are presentation-only and legacy configurations keep every tile visible by default.
- Complete manual entity mapping behind an optional Advanced disclosure, grouped by purpose and harmless when left empty.

## Installation

The card and integration are independent packages: installing one does **not** install the other. The card works best with the companion integration, but manual entity mapping also works without it.

### Home Assistant Marketplace

On Home Assistant versions with native **Marketplace** (confirmed in production Home Assistant 2026.12.3):

1. Go to **Settings → Marketplace → Add from link**.
2. Enter `https://github.com/marcpst/powerwalker-ups-card` and create the custom repository. Marketplace recognizes the plugin from `dist/powerwalker-ups-card.js` and `hacs.json`.
3. Open **PowerWalker UPS Card** in Marketplace, select **Install**, and allow it to register the single module resource. Do not add a second resource for the same card.

The `hacs.json` filename is the repository metadata contract still read by native Marketplace; it does **not** mean HACS is required. HACS is not supported on Home Assistant 2026.11 and newer.

### Manual installation

1. Copy `dist/powerwalker-ups-card.js` to `/config/www/powerwalker-ups-card/powerwalker-ups-card.js` on the Home Assistant host.
2. Go to **Settings → Dashboards → Resources → Add resource**, enter `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=2.2.0`, and select **JavaScript module**.
3. Add the card to a dashboard and reload the page. No Home Assistant restart is normally needed for a browser module.

The `?v=` value is cache busting, not proof of the installed version. Whenever a manually installed file is replaced, change the query value to a new unique string for that build. Never overwrite content while reusing the old URL: Home Assistant can serve static files with a long browser cache lifetime. Do not add duplicate resources; update the existing one. The card itself is also unique as `custom:powerwalker-ups-card`.

## Quick start

```yaml
type: custom:powerwalker-ups-card
```

Automatic discovery uses the Home Assistant entity and device registries. It considers only entities owned by the `powerwalker_ups` integration and groups them by that integration's own device. It does not adopt entities from Home Assistant's native `ups` integration, legacy `sensor.ups_*`, another UPS card or another vendor integration.

With one UPS, no further configuration is needed. The visual card editor lets you choose a device, choose which tiles are visible, inspect a live preview and optionally assign individual entities. Equivalent YAML for an explicitly selected device:

```yaml
type: custom:powerwalker-ups-card
name: UPS rack
device_id: 0123456789abcdef0123456789abcdef
```

`device_id` is the Home Assistant device registry ID of the selected UPS. If it is omitted, the card deterministically chooses the primary candidate. If an explicitly selected device disappears, the card shows its setup state instead of silently switching to another UPS.

### Manual or alternative entities

Every displayed value can be overridden in the visual editor or with `entities:`. This is useful for renamed entities or for using the card without the companion integration. Unspecified roles continue to come from the selected UPS device; a card configured with manual entities alone leaves unmapped roles unavailable.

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

Available entity roles are:

- `manufacturer`, `model`, `firmware`, `serial_number`, `mode`, `topology`, `input_source`, `input_phases`, `output_phases`, `bypass_phases`, `battery_cells`, `abm_status`;
- `battery_level`, `battery_status`, `battery_test_result`, `battery_runtime`, `battery_voltage_positive`, `battery_voltage_negative`, `temperature`;
- `input_frequency`, `bypass_frequency`, `bypass_voltage`, `rated_apparent_power`, `rated_active_power`, `nominal_output_voltage`, `nominal_output_frequency`, `load_segment_count`, `load_segment_supported`;
- per-phase readings for `r`, `s` and `t`: `input_voltage_<phase>`, `output_voltage_<phase>`, `output_current_<phase>`, `output_real_power_<phase>`, `output_apparent_power_<phase>`, `output_load_<phase>`;
- warning bits `warning_power_failure`, `warning_low_battery`, `warning_ups_failed`, `warning_on_battery`, `warning_battery_test_in_progress`, `warning_bypass_active`, `warning_communication_lost`, `warning_going_shutdown`, `warning_overtemperature`, `warning_overload`, `warning_epo_active`, `warning_main_neutral_loss`, `warning_main_phase_error`, `warning_site_fault`, `warning_bypass_abnormal`, `warning_bypass_phase_error`, `warning_battery_open`, `warning_battery_overcharge`, `warning_overload_warning`, `warning_fan_lock`, `warning_maintain_cover_open`, `warning_charger_fault`.

`sections` accepts booleans for `main`, `electrical`, `battery` and `diagnostics`; all default to visible. Diagnostics also holds identification/configuration and fan/charger information. The connection capsule is not inferred from manual third-party states: only a card-owned `powerwalker_ups` device can report Connected, and its real availability is respected.

### Tile visibility and backward compatibility

Each real top-level tile has an independent `tiles` switch. Omitting a key or omitting `tiles` entirely keeps the tile visible, exactly like the earlier 2.1 appearance. Existing `name`, `device_id`, `entities` and `sections` settings are preserved.

```yaml
type: custom:powerwalker-ups-card
sections:
  main: true
  electrical: true
  battery: true
  diagnostics: false   # hides the whole Diagnostics report
tiles:
  output_load_r: true
  battery_level: true
  battery_runtime: true
  input_voltage_r: true
  output_voltage_r: true
  output_real_power_r: true
  output_apparent_power_r: true
  input_frequency: true
  bypass_frequency: true
  output_current_r: true
  bypass_voltage: true
  temperature: true
  battery_test_result: true
  battery_voltage_positive: true
  battery_voltage_negative: false   # independent presentation switch
```

A tile needs both its whole section and its own switch to be visible. Sections whose tiles are all hidden collapse without leaving an empty gap. Hiding is strictly a presentation filter: it does not change integration polling, entity availability, active safety alerts or Recorder history. Temperature history continues to be managed by the component even when that tile is not currently shown.

## Visual configuration editor

The editor keeps first-use configuration compact and puts manual entity mapping out of the way until it is needed.

- **Default panel:** card title, UPS device selector, tile visibility and the actual read-only card preview. No manual entity inputs are visible here. The layout responds to the actual width of the editor pane: at 840 px or wider the settings occupy the left column and the sticky preview is on the right; in a narrower pane they stack vertically without horizontal overflow, regardless of the browser window width.
- **Tile visibility:** grouped as main status (load, battery level, runtime), electrical parameters (input/output voltage, active/apparent power, input/bypass frequency, output current, bypass voltage), battery details (temperature, battery test result, battery positive/negative voltage) and the whole Diagnostics switch. Every row shows its readable name and technical tile key. The four existing whole-section switches remain available.
- **Interactive preview:** the preview is the real card component configured with all sections and tiles temporarily visible. Clicking a tile or Diagnostics in the preview is navigation only. It opens the matching visibility group, smoothly scrolls its setting into view (instant with reduced motion), focuses the checkbox and applies a temporary pulse with a persistent selection outline to the setting and tile. Clicking never toggles visibility, never emits `config-changed` and never sends `hass-more-info`. A hidden tile is dimmed with a subtle dashed outline inside the preview, never removed, so it remains easy to find and re-enable. The actual dashboard hides that tile normally.
- **Advanced → Manual entity mapping:** collapsed by default. It explains in Polish and English when a manual override is useful, that it overrides automatic assignment for one parameter only, that an empty field keeps automatic detection and that filling all fields is not required. The four optional groups are Status and identification, Electrical parameters, Battery details and Diagnostics. Each of the 68 existing roles shows a readable parameter name, its canonical technical entity ID and an optional entity selector. Entering one value affects only that role, clearing it restores automatic discovery and all other roles remain unchanged.

The preview is read-only and uses only the same official Recorder request as the dashboard card. It is a controlled rendering in the editor, not an additional card on the dashboard.

## Reading the tiles

### Connection and operating mode

The header pill shows a status dot and **Connected** / **Disconnected** / unknown text based on the integration's actual availability. It is not the UPS operating mode. Mode such as “Online” or “On battery” is a separate pill. An unavailable UPS never displays Connected even when a manual entity still has an old state.

### Load and battery

The load tile is a large lower-left percentage with a circular gauge on the right. Its 24 discrete segments fill proportionally for 0%, 1%, 50%, 100% and intermediate readings. Percentage formatting stays readable at both extremes.

The battery tile uses two animated wave layers above a lower-anchored liquid level proportional to SoC. The liquid reaches only the area below the header, so the label, icon and percentage stay readable. At 0% there is no visible fill. Unavailable readings do not fabricate a level. `prefers-reduced-motion: reduce` stops wave and decorative motion.

### Runtime, temperature and other measurements

Runtime uses an `HH:MM:SS` clock with units beneath the hour, minute and second groups. Input and output voltage, active and apparent power, current, frequencies and battery details are separate tiles. Unavailable measurements display an unavailable marker, never a misleading zero. The temperature tile shows the current numeric value plus a line chart behind the lower part of the tile; its colour follows the battery-test result using semantic theme colours.

### Warnings

Only real active warnings and communication errors add alerts. There is no success message when the list is empty. Warning chips remain tied to actual binary sensor states.

## Temperature history from Recorder

The line uses real Home Assistant Recorder data for the mapped temperature entity and nothing else. The only additional Home Assistant communication is the official authenticated frontend call:

```js
hass.callWS({
  type: "history/history_during_period",
  start_time, end_time,
  entity_ids: [mappedTemperatureEntity],
  include_start_time_state: true,
  significant_changes_only: false,
  minimal_response: true,
  no_attributes: true,
});
```

No `fetch`, XHR, custom WebSocket, external service or chart library is used, and no entity is created. All service calls remain forbidden; clicking a tile only sends native read-only `hass-more-info`.

- The query covers the latest **4 hours** and is issued once on initialization, then refreshed after a controlled five-minute interval. Identical in-flight requests are deduplicated. Theme changes do not refetch.
- Real numeric Recorder rows are aggregated to UTC-anchored **five-minute arithmetic means**. At most the latest **48** real aggregated samples are kept in component memory; older ones are discarded. `unknown`, `unavailable`, non-numeric and non-finite readings are not plotted as numbers.
- Recorder stores state changes, not a row every five minutes when a value stays the same. An empty bucket is therefore not treated as an outage or discontinuity: neighbouring real observations with unchanged temperature join into one continuous line. No value is invented for the empty interval.
- Explicit invalid/unavailable records break the line into real segments; no value is interpolated across that break. Isolated real samples appear as dots instead of an invented line. A single sample never becomes a fabricated flat line.
- X is proportional to observation time; Y auto-scales to visible values so small real changes remain readable. The stroke is 2px, the area uses an 18% tint, and there is no artificial chart animation.
- After a successful query the history is cached in memory. A later API error keeps the last good graph. With no cached data the graph stays hidden in its neutral empty/error state. Page reload starts history from memory empty and queries Recorder again. Recorder retention/purge and `recorder:` configuration remain Home Assistant settings.

## Theme and accessibility

The card inherits native Home Assistant variables live through its shadow DOM. Standard surface, text, typography, radius and semantic colours are used with neutral fallbacks, including `--primary-text-color`, `--secondary-text-color`, `--ha-card-*`, `--card-background-color`, `--success-color`, `--warning-color`, `--error-color`, `--info-color`, `--primary-color` and the `--ha-font-*` family. Light and dark themes, the default HA theme and custom themes that define these standard variables work without any card-specific theme.

Decorative colour is semantic and lightweight:

- Runtime tile: a deeper solid base tinted from the active `--warning-color` token over the theme surface, with two translucent radial pools of native-token light layered above it. The result has tonal depth and a soft highlight instead of a flat block of color.
- Battery-test result: positive uses the same layered construction with a tinted native `--success-color` base and two radial light layers; negative uses a tinted `--warning-color` base and warning light layers (never green or a hard red alarm); unknown/idle/unavailable stays a flat neutral surface.
- Temperature graph: active `--success-color` only for positive battery test, `--error-color` for failure, muted theme colour otherwise. Area fill is tinted from the stroke.
- No private theme selectors, screenshot-sampled colours, `--hx-*` layers or bespoke diagonal sheen are used. Themes including Halcyon can of course still style the surrounding dashboard, but the card does not read Halcyon-specific flags and does not require Halcyon, WANAS or any other card.

Theme changes are applied by normal CSS inheritance without rebuilding the card or reloading the page. Where a theme's secondary text is too dim on the tinted Diagnostics screen, terminal labels use an adaptive mix of the theme primary text and surface to keep measured contrast readable. `prefers-contrast: more`, `prefers-reduced-transparency: reduce` and `forced-colors: active` restore neutral flat surfaces and remove decorative washes. `prefers-reduced-motion: reduce` removes nonessential animation and selects instant editor scrolling instead of smooth motion. Interactive controls keep native button semantics, visible focus and accessible labels.

## Diagnostics terminal

Diagnostics is one native collapsible `<details>` element, closed by default and labelled **Diagnostyka** / **Diagnostics**. Its summary has a compact monospace prompt `>_`, title, functional chevron and rounded terminal-style border. Expanded content is a readable light/dark surface derived from the active theme, not a hard-coded black terminal theme.

All **20 fields** are preserved in three groups:

1. **Device information:** commercial model, manufacturer, raw Modbus model, firmware, serial number, topology.
2. **Nominal parameters and configuration:** rated apparent power, rated active power, nominal output voltage, nominal output frequency, input/output/bypass phases, battery cells, load segment count, load-segmentation support.
3. **Raw data and technical information:** input source, ABM status, fan status, charger status.

Each row shows an uppercase muted key and a readable value. Unavailable, missing and unknown values have explicit localized text instead of looking like a measurement. The terminal has no tile grid, rounded statistic cards or decorative parameter icons. On narrow cards keys stack above values; above the narrow threshold they use two columns; long values wrap without horizontal overflow.

The 17 entity-backed parameters remain native `<button>` controls. Clicking one sends `hass-more-info` for its existing entity, including when the entity is currently unavailable. A missing entity is disabled. The three static values (commercial model, fan, charger) are non-interactive rows; they do not emit events. Expand/collapse works with pointer and keyboard through the native summary. No diagnostic row calls a service or writes to Modbus.

## Development and tests

Requires Node.js 22 or newer for the dependency-free Node harness. The optional browser suite requires Firefox ESR or newer. Browser tests use headless Firefox over loopback and emit DOM/computed-style metrics only; they never generate screenshots and never connect to a UPS or production Home Assistant.

```bash
npm run syntax       # syntax check runtime and Node harness
npm run validate     # Marketplace package, version, docs, editor contract, read-only boundary
npm test             # Node DOM/lifecycle/discovery/history/diagnostics/editor checks
POWERWALKER_FIREFOX=/path/to/firefox python3 -m unittest tests.test_powerwalker_ups_card_browser
```

CI runs syntax, package validation, Node tests and the real Firefox computed-style suite. The Firefox job downloads Mozilla Firefox ESR because recent Ubuntu runners no longer provide the `firefox-esr` apt package. CI checks repository packaging and behavior; it does not publish a release.

Node tests cover all 15 independent tile switches, missing/legacy settings, no-op preview navigation and complete grouped manual mapping. The real Firefox harness additionally drives the editor UI: actual preview clicks for all 16 targets (15 tiles and Diagnostics), smooth scrolling and focus/highlight, real checkbox toggles for every tile, dimmed hidden preview state, expanding advanced mapping and editing a live manual override, five widths from 320 to 1100 px and native light/dark/custom themes. It covers captured real device states, live theme switches, Recorder sparse/invalid/history lifecycle responses, tinted semantic gradient bases with two radial layers, text/icon contrast, reduced motion, dynamic state changes and all Diagnostics rows and interactions. It is a controlled Home Assistant frontend mock, not a live production frontend or physical phone test. Production Home Assistant and UPS hardware remain outside this local suite. No screenshots are generated.

## Updates, removal and limitations

- Install updates through Marketplace and follow its cache-busted module resource. For manual updates replace the JS file, change the resource query string and update the existing resource; never create a duplicate. A hard browser reload may be needed after changing the resource URL.
- To remove the card, delete its dashboard configuration and its single module resource, then uninstall it from Marketplace or delete the copied JS file. No Home Assistant entities, services, backend storage or Recorder data are created or removed by the card.
- Companion integration recommended for automatic discovery and genuine connection state. `powerwalker_ups >=2.0.0` is the compatible entity contract; release 2.2.0 advances the card independently and does not update a production Home Assistant installation. Manual mapping can display other entities but cannot claim that device is connected.
- The embedded editor preview renders at the width available inside Home Assistant's configuration pane. On a narrow pane it stacks below the settings; wider editor surfaces show the two-column layout. Browser tests use a controlled frontend mock, so native Home Assistant UI chrome around the editor is not part of this repository's test page.
- The card requires a modern browser with Custom Elements, Shadow DOM, container queries, CSS `color-mix()` and SVG. Very old browsers may lack these features.
- The card has no runtime npm dependencies, build step, telemetry, external requests or cloud connection. Only official Home Assistant frontend APIs described above are used. MIT license — see [LICENSE](LICENSE).
