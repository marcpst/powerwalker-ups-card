# PowerWalker UPS Card

`custom:powerwalker-ups-card` is a dependency-free, single-file Lovelace card for a PowerWalker UPS. It is **read-only**: it displays measurements, a compact temperature history chart and diagnostics without changing the UPS, automations, entities or Home Assistant configuration.

The card automatically discovers devices created by its companion [PowerWalker UPS integration](https://github.com/marcpst/powerwalker-ups-integration), supports several UPS devices, and lets you assign alternative entities manually. It is presentation-only and uses standard Home Assistant theme variables; no custom theme is required.

[Polski README](README.pl.md) · [Changelog](CHANGELOG.md) · [Release notes 2.3.0](docs/RELEASE_NOTES_2.3.0.md) · [Companion integration](https://github.com/marcpst/powerwalker-ups-integration)

## Features

- Compact header with device name, connection capsule (dot and text) and separate operating mode. Firmware is available in Diagnostics, not in the header.
- Load tile with a large percentage and a circular 24-segment gauge scaled from real load.
- Battery tile with **exactly 100 plain HTML/CSS squares** (20 columns by 5 rows), one per integer percent. Filled squares use the semantic success tint with a distinct neutral track; unknown and unavailable stay neutral and never claim 0%.
- Runtime in `HH:MM:SS` format with hour, minute and second units under the digits.
- Separate input/output voltage, active power, apparent power and other electrical readings.
- Temperature tile with the current value and an SVG history line based on Home Assistant Recorder.
- Real active warnings only; when none are active there is no “everything is OK” banner.
- Collapsed-by-default monospace terminal-style Diagnostics containing all device and configuration fields.
- Responsive layout for narrow cards and desktop dashboards, Polish and English UI, keyboard-accessible controls and reduced-motion support.
- Layered native-token surfaces: deep semantic runtime and battery-test bases under three subtle radial light layers, with ordinary data tiles kept borderless inside the theme’s card frame.
- Single-column visual editor that relies on **Home Assistant’s native card preview** outside the editor. It ships no embedded card preview, iframe, nested card or preview navigation state.
- Independent show/hide control for every real tile, plus the existing whole-section switches. Settings are presentation-only and legacy configurations keep every tile visible by default.
- Tile reordering inside each layout group with drag handles, accessible up/down buttons and a global default-order reset. Hidden tiles stay in the order list; layouts with full-width runtime and temperature tiles never produce holes or stretched halves.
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
2. Go to **Settings → Dashboards → Resources → Add resource**, enter `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=2.3.0`, and select **JavaScript module**.
3. Add the card to a dashboard and reload the page. No Home Assistant restart is normally needed for a browser module.

The `?v=` value is cache busting, not proof of the installed version. Whenever a manually installed file is replaced, change the query value to a new unique string for that build. Never overwrite content while reusing the old URL: Home Assistant can serve static files with a long browser cache lifetime. Do not add duplicate resources; update the existing one. The card itself is also unique as `custom:powerwalker-ups-card`.

## Quick start

```yaml
type: custom:powerwalker-ups-card
```

Automatic discovery uses the Home Assistant entity and device registries. It considers only entities owned by the `powerwalker_ups` integration and groups them by that integration's own device. It does not adopt entities from Home Assistant's native `ups` integration, legacy `sensor.ups_*`, another UPS card or another vendor integration.

With one UPS, no further configuration is needed. The visual card editor lets you choose a device, choose which tiles are visible, reorder tiles and optionally assign individual entities. Home Assistant’s native preview pane shows the card outside the editor. Equivalent YAML for an explicitly selected device:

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

### Tile order and backward compatibility

Tile order is stored in the optional flat `tile_order` array in the card’s Lovelace configuration. It is presentation-only and independent of `entities`, `tiles` and `sections`. Existing configurations without `tile_order` keep the original 2.1/2.2 order; unknown top-level options are preserved.

```yaml
type: custom:powerwalker-ups-card
# Other settings are unchanged. Only the real top-level tile IDs below are used.
tiles:
  battery_runtime: true
  battery_level: false   # hidden, but its place in tile_order is retained
tile_order:
  # Main status
  - battery_runtime
  - output_load_r
  - battery_level
  # Electrical section
  - temperature
  - output_voltage_r
  - input_voltage_r
  - output_real_power_r
  - output_apparent_power_r
  - bypass_frequency
  - input_frequency
  - bypass_voltage
  - output_current_r
  # Battery details
  - battery_test_result
  - battery_voltage_positive
  - battery_voltage_negative
```

The three reorderable layout groups are fixed by the physical grid: main status (`output_load_r`, `battery_level`, `battery_runtime`), electrical readings (the eight half-width electrical tiles plus `temperature`) and battery details (`battery_test_result`, `battery_voltage_positive`, `battery_voltage_negative`). Sections themselves stay in their established order and Diagnostics remains the final disclosure; it is not a tile and cannot be inserted into `tile_order`.

- Ordering is scoped to a layout group. A tile cannot be moved into another section, and dragging across groups is rejected.
- Runtime and temperature are full-width rows. Half-width tiles are paired in rows without holes. If hand-written YAML interleaves an odd half-width tile with a full-width tile, normalization moves that lone half next to the following half after the full-width row instead of stretching it.
- Invalid or absent arrays fall back to defaults. Unknown, duplicate or misplaced IDs are ignored; omitted tiles from a supplied order are appended in their default relative order so the normalized result always contains every real tile exactly once.
- A hidden tile retains its stored position in the editor and reappears there when shown again. While hidden, it occupies no blank hole on the dashboard. Clicking a visibility checkbox never changes `tile_order`.
- Reordering never changes entity mapping, sections, title, device selection, visibility or unknown configuration keys. “Restore default order” changes only `tile_order`.

The default order, also used by the reset button, is: load, battery level, runtime; input voltage, output voltage, active power, apparent power, input frequency, bypass frequency, output current, bypass voltage, temperature; battery test result, positive battery voltage, negative battery voltage.

## Visual configuration editor

The editor is a compact single-column form using standard Home Assistant tokens. Home Assistant supplies the **only card preview**, in its own pane outside the card editor. The editor creates no second card, shadow preview stage, iframe or custom preview navigation.

- **Basics:** card title and UPS device selector. Automatic mode follows the first detected UPS; an explicitly selected device is preserved and a missing selection is reported instead of silently switching.
- **Tile visibility:** grouped as main status (load, battery level, runtime), electrical parameters (input/output voltage, active/apparent power, input/bypass frequency, output current, bypass voltage), battery details (temperature, battery test result, battery positive/negative voltage) and the whole Diagnostics switch. Every one of the 15 tiles has its own checkbox with a readable name and technical key. The four existing whole-section switches remain available. Hiding a tile changes only presentation.
- **Tile order:** three ordered groups mirror the real physical grids: Main layout, Electrical section and Battery section. Each row shows a drag handle, readable parameter name, technical role, an optional discreet **Hidden** badge and real **Move up** / **Move down** buttons. Dragging (native HTML5 drag and drop) swaps equal-sized tiles in place within the same group; when either tile is a full-width row, their complete rows exchange positions. Cross-group and self drops do nothing and leave no stuck drag state. The arrow buttons move one reading-order step, never cross a group boundary and are disabled at that boundary. Full-width runtime and temperature rows move as whole rows, so reordering cannot create gaps or stretched tiles. Focus returns to the corresponding control after a move and a polite live region announces the new position. **Restore default order** resets only `tile_order`; it does not alter visibility, manual mapping, sections or the title. Hidden tiles are still listed in their positions with their badge, so they can be moved or restored without disappearing from the editor.
- **Advanced → Manual entity mapping:** collapsed by default under Advanced. It explains in Polish and English when a manual override is useful, that a manual selection overrides automatic assignment for that parameter only, that an empty field keeps automatic detection and that filling every field is not required. The four optional groups are Status and identification, Electrical parameters, Battery details and Diagnostics. All 68 roles are present with a readable name, canonical technical entity ID and optional entity selector. Editing one value affects only that role, clearing it restores automatic discovery, and mapping edits never reset tile visibility or order.

The 2.2 embedded interactive preview and its selected/hover-navigation presentation were removed in 2.3.0. Previewing is now solely Home Assistant’s responsibility; the card exposes the standard `getConfigElement()` editor contract and never makes extra history or service calls from the editor.

## Reading the tiles

### Connection and operating mode

The header pill shows a status dot and **Connected** / **Disconnected** / unknown text based on the integration's actual availability. It is not the UPS operating mode. Mode such as “Online” or “On battery” is a separate pill. An unavailable UPS never displays Connected even when a manual entity still has an old state.

### Load and battery

The load tile is a large lower-left percentage with a circular gauge on the right. Its 24 discrete segments fill proportionally for 0%, 1%, 50%, 100% and intermediate readings. Percentage formatting stays readable at both extremes.

The battery tile contains a fixed meter built from **exactly 100 plain HTML/CSS squares**, with no SVG, canvas, image, liquid or wave layers. The grid has 20 columns and 5 rows of equal square cells. A real numeric percentage is clamped to 0–100, rounded to a whole percent and shown in the tile using the same rounded value; exactly that many leading squares are filled. Thus 0, 1, 50, 75, 99 and 100 fill 0, 1, 50, 75, 99 and 100 squares respectively; 54.6 rounds to 55, 99.4 to 99 and 99.5 to 100. Filled squares use the semantic battery tint (success green for an OK battery), while remaining squares use a neutral track derived from native text and surface tokens. `unknown` and `unavailable` show a dash, no percent unit, no count attribute, zero filled squares and a subdued neutral meter at 48% opacity; they are not presented as 0%. Only 0% has an empty real reading and count `0`. The same 100 nodes are created once and only class changes for the difference between consecutive integer counts are applied; unrelated updates and unchanged percentages cause no segment mutations. There is no fill animation or wave motion. In forced-colors mode squares use `Canvas`/`CanvasText` system colors and a contrasting 1px outline so filled and empty cells remain distinguishable, and the unavailable fade is removed.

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

Decorative colour is semantic and layered:

- Runtime tile: a solid base mixed from 14% of the active `--warning-color` token into the theme surface, with three translucent radial light layers made only from that native token (a broad upper-left main light, a smaller upper-right lift and a low-right fill). Hover deepens the base to 20%; the three layers stay unchanged. The tile has no regular border or outer shadow: depth comes from the tinted base and light, not a framed gradient box.
- Battery-test result: a positive result uses the same construction with `--success-color` and green light layers; a negative result uses `--warning-color` light layers (preserving the existing warning semantics, never green or a hard red alarm). Both use a 14% semantic base, 30/16/20/22% light layer strengths and a 20% hover base, with zero border width and no box shadow. Unknown, idle and unavailable stay on the flat neutral theme surface with no gradient.
- Temperature graph: active `--success-color` only for positive battery test, `--error-color` for failure, muted theme colour otherwise. Area fill is tinted from the stroke.
- Surface hierarchy: ordinary data tiles are borderless tinted theme surfaces. Runtime and positive/negative test surfaces are borderless light washes. The theme’s outer `ha-card` supplies the single 1px outer card frame. Status pills have no border. Diagnostics keeps a functional 1px boundary on its collapsible summary and terminal screen because those boundaries delimit an interactive disclosure and reading surface. There are no arbitrary transparent borders used as geometry placeholders.
- No private theme selectors, screenshot-sampled colours, `--hx-*`/`--halcyon-*` variables, imported theme CSS or bespoke diagonal sheen are used. Themes including Halcyon can style the surrounding dashboard, but the card does not read Halcyon-specific flags and does not require Halcyon, WANAS or any other card.

Theme changes are applied by normal CSS inheritance without rebuilding the card or reloading the page. Where a theme’s secondary text is too dim on the tinted Diagnostics screen, terminal labels use an adaptive mix of the theme primary text and surface to keep measured contrast readable. Text and icons over runtime and test surfaces are measured against the strongest translucent layer, not only the base color. `prefers-contrast: more` and `prefers-reduced-transparency: reduce` replace runtime and test washes with the plain theme surface and remove their gradient images. `forced-colors: active` does the same and gives battery squares explicit system-color fills and outlines; editor boundaries also map to system colors. `prefers-reduced-motion: reduce` removes nonessential transitions and animation, including battery color easing and tile transforms; the editor has no custom smooth-scroll or preview pulse. Interactive controls keep native button semantics, visible focus, keyboard access and accessible labels.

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

The Node suite currently passes **5340 checks**. It covers the ordering helpers (normalization, deduplication, missing IDs, half/full-row packing, every move and swap invariant, drag rejection), all 15 independent tile switches and legacy settings, persistence and defensive config copies, grouped manual mapping (all 68 roles), the absence of custom preview runtime/CSS and the exact 100-segment battery DOM. Battery checks include every boundary value, fractional rounding, negative and over-100 clamping, unknown/unavailable neutrality, stable node identity and exact changed-class write counts. Static CSS checks cover native semantic gradients, border/shadow hierarchy, and the contrast/transparency/forced-colors/reduced-motion media contracts. The no-dependency harness uses a fake DOM; it is not a substitute for real browser layout.

The real browser suite currently passes **22 tests** in headless Firefox. It drives the editor through real DOM controls: clicks each of the 15 visibility checkboxes and four section switches independently and restores them, uses actual up/down/reset button clicks, dispatches real `DragEvent`/`DataTransfer` drag sequences and asserts cancellation, drop effect, styling, event counts and cleanup, checks live-region announcements and focus restoration, edits/clears a manual override while 68 inputs are visible, switches native/custom themes live without losing state, and covers five editor widths from 320 to 1100 px plus narrow cards from 240 px. It verifies no nested preview/card exists, no preview methods remain, and the editor causes no WebSocket, service call, network request, `hass-more-info` or `config-changed` beyond a user control’s expected config emission. It also measures computed contrast over composited translucent gradient layers, actual border widths/shadows and changed styles across 14 light/dark/custom theme profiles (one initial plus 13 live switches), and checks real 100-square layout, computed colors, square aspect ratio, exact counts for 0/1/50/75/99/100 and fractional/clamped readings, neutral unknown/unavailable states and zero segment mutations for repeat temperature updates. Recorder sparse/invalid/history lifecycle responses, reduced motion, live state updates, reordered runtime rendering, wide-tile responsiveness and all Diagnostics rows/interactions are covered too. CI repeats the suite in Mozilla Firefox ESR. This is a controlled Home Assistant frontend mock with headless programmatic DOM interactions, not the production frontend, a physical pointer session or UPS hardware; forced-colors is a CSS contract here because the macOS test host does not activate Windows forced-colors mode. No screenshots are generated or inspected.

## Updates, removal and limitations

- Install updates through Marketplace and follow its cache-busted module resource. For manual updates replace the JS file, change the resource query string and update the existing resource; never create a duplicate. A hard browser reload may be needed after changing the resource URL.
- To remove the card, delete its dashboard configuration and its single module resource, then uninstall it from Marketplace or delete the copied JS file. No Home Assistant entities, services, backend storage or Recorder data are created or removed by the card.
- Companion integration recommended for automatic discovery and genuine connection state. `powerwalker_ups >=2.0.0` is the compatible entity contract; release 2.3.0 advances the card independently and does not update a production Home Assistant installation. Manual mapping can display other entities but cannot claim that device is connected.
- Previewing is owned entirely by Home Assistant outside this editor. Its placement, dimensions and theme are native frontend concerns; the editor itself is a single-column form that fits the available pane without horizontal overflow. Browser tests use a controlled frontend mock without Home Assistant’s outer editor chrome or native preview pane.
- Reordering is limited to the three existing layout groups. Diagnostics and sections cannot be reordered. Runtime and temperature are always full-width rows; the UI swaps rows rather than allowing a full-width tile to be squeezed into a half slot. At the narrowest container breakpoint (230px and below) all tiles fall back to a single column in configured DOM order.
- The battery meter depends on CSS Grid, `aspect-ratio` and CSS custom properties in addition to the features below. The card requires a modern browser with Custom Elements, Shadow DOM, container queries, CSS `color-mix()`, `aspect-ratio` and SVG. Very old browsers may lack these features.
- The card has no runtime npm dependencies, build step, telemetry, external requests or cloud connection. Only official Home Assistant frontend APIs described above are used. MIT license — see [LICENSE](LICENSE).
