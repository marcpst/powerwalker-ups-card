# PowerWalker UPS Card

`custom:powerwalker-ups-card` is a dependency-free, single-file Lovelace card for a PowerWalker UPS. It is **read-only**: it displays measurements, a compact temperature history chart and diagnostics without changing the UPS, automations, entities or Home Assistant configuration.

The card automatically discovers devices created by its companion [PowerWalker UPS integration](https://github.com/marcpst/powerwalker-ups-integration), supports several UPS devices, and lets you assign alternative entities manually. It is presentation-only and follows the active Home Assistant theme; it can also consume real Halcyon styling tokens when that theme is active, but no custom theme or dependency is required.

[Polski README](README.pl.md) · [Changelog](CHANGELOG.md) · [Release notes 3.0.0](docs/RELEASE_NOTES_3.0.0.md) · [Companion integration](https://github.com/marcpst/powerwalker-ups-integration)

## Features

- Compact header with device name, connection capsule (dot and text) and separate operating mode. Firmware is available in Diagnostics, not in the header.
- Load tile with a large percentage and a circular 24-segment gauge scaled from real load.
- Battery tile with **exactly 100 plain HTML/CSS squares** (20 columns by 5 rows), one per integer percent. Filled squares use the resolved theme accent-text colour and a darker accent tint for the track; unknown and unavailable stay neutral and never claim 0%.
- Runtime in `HH:MM:SS` format with hour, minute and second units on an accent-tinted native theme surface. When the active theme provides the real `--hx-g` sheen (for example Halcyon with gradients ON), the card uses that theme-authored light; it paints no substitute gradient.
- Separate input/output voltage, active power, apparent power and other electrical readings.
- Temperature tile with the current value and an SVG history line based on Home Assistant Recorder.
- Real active warnings only; when none are active there is no “everything is OK” banner.
- Collapsed-by-default **theme-native Diagnostics**: the compact monospace terminal structure is preserved, but its surface, single frame, elevation, corner radius, fonts, inks, prompt and interaction states now follow the active Home Assistant or Halcyon theme panel rather than a separate green-on-black palette.
- Responsive layout for narrow cards and desktop dashboards, Polish and English UI, keyboard-accessible controls and reduced-motion support.
- **Complete theme-driven visual layer:** ordinary tiles use native theme surfaces, elevation, radius and typography; highlighted runtime/result tiles use a local accent tint plus the optional theme sheen. Text, values and icons carry state meaning; there is no card-owned green/red/amber/blue status palette. The native editor follows the same theme surfaces, fonts, corners and shadows.
- Single-column visual editor that relies on **Home Assistant’s native card preview** outside the editor. It ships no embedded card preview, iframe, nested card or preview navigation state.
- Independent **Automatic / Always show / Always hide** display mode for every real tile, plus the existing whole-section switches. Automatic is the default and hides only parameters with reliable unsupported evidence; transient unavailability and missing entities remain visible with honest no-data treatment.
- **Free tile placement across all three tile sections** through native drag and drop or accessible up/down buttons, with insertion-line and section drop-zone feedback, a per-tile placement/visibility model and a default-layout reset. Full-width runtime and temperature rows and hidden tiles move too; existing 2.3.0 configurations migrate without losing order, visibility or mappings.
- Complete manual entity mapping behind an optional Advanced disclosure, grouped by purpose and harmless when left empty.
- Explicit no-data handling: real zero stays `0` with its unit, while missing, unknown, unavailable and malformed values never become zero and expose a localized reason in the tile label and `data-reading-state`. Always-show tiles display a readable **Niedostępne** / **Unavailable** label when no value exists.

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
2. Go to **Settings → Dashboards → Resources → Add resource**, enter `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=3.0.0`, and select **JavaScript module**.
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

### Tile visibility modes and backward compatibility

Each real top-level tile has one independent presentation mode in the optional top-level `tile_display_modes` map. It is separate from the completed placement model in `tile_layout`, so changing a mode never moves a tile, resets its order or edits manual mappings. Missing modes default to `auto`.

```yaml
type: custom:powerwalker-ups-card
# Existing layout, mappings, sections, name, device and unknown options are untouched.
tile_display_modes:
  output_load_r: auto          # default when omitted
  battery_level: always_show
  battery_runtime: auto
  input_voltage_r: auto
  output_voltage_r: auto
  output_real_power_r: auto
  output_apparent_power_r: auto
  input_frequency: auto
  bypass_frequency: always_hide
  output_current_r: auto
  bypass_voltage: auto
  temperature: always_show
  battery_test_result: auto
  battery_voltage_positive: auto
  battery_voltage_negative: auto
```

| Mode | Behavior |
|---|---|
| `auto` — **Automatic** | Default. Hides only a tile with reliable confirmation that the UPS/integration does not support that parameter. Correct values, real zero, malformed values, missing entities and ordinary transient `unavailable` remain visible with existing no-data treatment. If a valid reading returns, the tile returns automatically. |
| `always_show` — **Always show** | Tile remains visible regardless of availability. With a real value it renders normally; with no value it displays localized **Niedostępne** / **Unavailable**, no unit and no fabricated zero. Existing unavailable `hass-more-info` remains available where the entity exists; a missing entity stays disabled. |
| `always_hide` — **Always hide** | Tile stays hidden regardless of entity state, including valid readings. It keeps its section/position, is still listed and movable in the editor and occupies no space in the grid. |

A tile is rendered only when its mode permits it and its assigned section switch is enabled. Sections whose effective tiles are all hidden collapse without leaving a gap. Presentation settings never alter integration polling, Recorder history, active warnings or entity availability.

**How Automatic distinguishes causes.** The card does not treat every `unavailable` state as proof that a parameter is unsupported:

- **Confirmed unsupported:** recognised only from explicit namespaced entity metadata `powerwalker_ups_parameter_supported: false` or `powerwalker_ups_supported: false`, or from a narrowly scoped confirmed-device rule. The implemented rule covers `battery_voltage_negative`: the integration reads register `0x00AB` as invalid sentinel `0xFFFF`, decodes it to no value and exposes `unavailable`. The card applies that rule only to the selected own-integration device while another own entity/reading on that device is valid, proving a snapshot was received. Manual mapping to a third-party entity is not classified by this hardware rule.
- **Transient unavailability:** communication loss, integration restart, coordinator errors or any other unavailable state without positive unsupported evidence stays visible in Automatic. During a whole-device outage no sibling reading is healthy, so even `battery_voltage_negative` reappears as temporarily unavailable instead of being mislabelled unsupported.
- **Missing entity / unknown / invalid:** never classified as unsupported automatically. A missing entity remains explicit and disabled; unknown or malformed values retain their precise reading state and dash.
- **Supported / recovering:** any valid numeric value, including `0`, wins over stale metadata. Auto-hidden tiles reappear without reload as soon as a valid value returns.

The current companion integration `>=2.0.0` exposes no general per-parameter capability attributes. Consequently Automatic does not guess that other merely unavailable parameters are unsupported: unless a future integration supplies the namespaced metadata above or a confirmed rule is added, they remain visible as before. An isolated forced `unavailable` on the known negative-voltage entity while all other own readings are healthy is indistinguishable at card level from the confirmed invalid-register result; a real device outage/restart is distinguishable because all readings become unavailable together.

Legacy compatibility: old `tiles` and `tile_layout.visible` stay synchronized mirrors (`true` for `auto`/`always_show`, `false` for `always_hide`). A 2.3/2.4 explicit `false` migrates to `always_hide`; old `true` or omission becomes `auto`, allowing the new automatic rule to work without losing an explicit hide. Existing mappings, placement, section switches, name, device and unknown options are preserved. **Restore default layout** still restores only placement, not modes or visibility.

### Tile layout and backward compatibility

Placement and per-tile visibility are stored in the optional `tile_layout` list in the card’s Lovelace configuration. Every real tile has exactly one record with its stable `id`, assigned `section`, zero-based `position` within that section and `visible` flag. This is presentation-only data: section visibility, `entities`, `name`, `device_id`, unknown options, Recorder history, automatic discovery and the companion integration are independent of it.

```yaml
type: custom:powerwalker-ups-card
# Other settings are unchanged. Diagnostics is not a tile and stays the final disclosure.
tile_layout:
  - {id: battery_runtime, section: main, position: 0, visible: true}
  - {id: output_load_r, section: main, position: 1, visible: true}
  - {id: battery_level, section: main, position: 2, visible: false}
  - {id: temperature, section: electrical, position: 0, visible: true}
  - {id: output_voltage_r, section: electrical, position: 1, visible: true}
  - {id: input_voltage_r, section: electrical, position: 2, visible: true}
  - {id: output_real_power_r, section: electrical, position: 3, visible: true}
  - {id: output_apparent_power_r, section: electrical, position: 4, visible: true}
  - {id: bypass_frequency, section: electrical, position: 5, visible: true}
  - {id: input_frequency, section: electrical, position: 6, visible: true}
  - {id: bypass_voltage, section: electrical, position: 7, visible: true}
  - {id: output_current_r, section: electrical, position: 8, visible: true}
  - {id: battery_test_result, section: battery, position: 0, visible: true}
  - {id: battery_voltage_positive, section: battery, position: 1, visible: true}
  - {id: battery_voltage_negative, section: battery, position: 2, visible: true}
```

The three tile-bearing sections are main status (`main`), electrical parameters (`electrical`) and battery details (`battery`). Their order is fixed, and Diagnostics remains the final disclosure.

- **Any tile can move to any tile section.** Moving between `main`, `electrical` and `battery` changes the tile’s section and position; moving within one section changes only its order. Self drops and invalid targets are no-ops. Visibility never changes as a side effect of a move.
- **Drag and drop:** drop onto a row to insert before or after it according to the pointer’s position relative to the row’s midpoint, or onto a section’s end drop-zone to append. A visible insertion line, destination row/section highlight and subdued source show the exact result before release. Cancelled or invalid drags are cleaned up without a stuck state.
- **Keyboard:** **Move up** / **Move down** move one reading-order step, including across a section boundary. Only the globally first up and last down controls are disabled. Focus returns to the moved row’s control, and a polite live region announces the readable tile name with its assigned section and position (for example “Temperatura UPS: Parametry elektryczne, pozycja 1 z 9”).
- **Full-width rows:** runtime and temperature always span the complete grid wherever they are placed. They keep their configured order and never stretch halves. A lone half-width tile simply occupies one column of its row; the CSS Grid gap is not filled by reordering or widening it.
- **Hidden tiles:** a hidden tile keeps its assigned section, position and visibility in the editor and in saved configuration. It leaves no dashboard hole, and it can be dragged, reordered or restored. Whether a tile is effectively visible depends on its own flag, its record flag and the section switch for its assigned section.
- **Restore default layout:** restores only default sections and positions. Visibility, manual mappings, title, device selection, section switches and unknown configuration options are preserved.

The legacy `tiles` map and flat `tile_order` array remain accepted and are kept as synchronized compatibility mirrors when the editor saves `tile_layout`. A configuration from 2.3.0 without `tile_layout` is migrated automatically: tiles keep their previous section and relative order, hidden flags and manual mappings are preserved, and missing tiles are appended in default order. `tile_order` alone still describes a flat reading-order list; it is not required to be a rigid group layout.

Normalization accepts valid known IDs and sections, keeps the first duplicate, sorts by non-negative integer position (stable on ties), ignores malformed records and appends omitted real tiles in default relative order to their default section. Placement always contains all 15 real tiles exactly once. For visibility, an explicit boolean in the legacy `tiles` map takes precedence over `record.visible`; absent flags default to visible. Thus a configuration with no layout, order or visibility settings renders the established 2.1/2.2 defaults.

The default layout, also used by reset, is: **main** — load, battery level, runtime; **electrical** — input voltage, output voltage, active power, apparent power, input frequency, bypass frequency, output current, bypass voltage, temperature; **battery** — battery test result, positive battery voltage, negative battery voltage.

## Visual configuration editor

The editor is a compact single-column form using standard Home Assistant tokens. Home Assistant supplies the **only card preview**, in its own pane outside the card editor. The editor creates no second card, shadow preview stage, iframe or custom preview navigation.

- **Basics:** card title and UPS device selector. Automatic mode follows the first detected UPS; an explicitly selected device is preserved and a missing selection is reported instead of silently switching.
- **Tile visibility:** grouped as main status, electrical parameters, battery details and the whole Diagnostics switch. Every one of the 15 tiles shows its readable name, technical role and a native **Sposób wyświetlania / Display mode** selector with **Automatycznie / Automatic**, **Zawsze pokazuj / Always show** and **Zawsze ukrywaj / Always hide**. Changes emit a complete `tile_display_modes` map and synchronized legacy mirrors immediately, preserve placement/mappings/unknown settings and survive editor reopen and refresh. Automatic-hidden tiles remain in the order list with a discreet **Ukryty automatycznie / Hidden automatically** badge. Whole-section switches remain native checkboxes.
- **Tile layout:** three ordered lists display the tiles currently assigned to Main status, Electrical parameters and Battery details, in their configured positions. Each row shows a native drag handle, readable parameter name, technical role, assigned section and position, a discreet **Hidden** badge when applicable, and real **Move up** / **Move down** buttons. Native HTML5 dragging a row over another row inserts it before or after that row, across sections if needed; dragging over an empty area activates a clearly labelled end-of-section drop-zone that appends the tile. The source is subdued, the destination row or section is highlighted and a 3px insertion line marks the exact edge. Self and invalid drops do nothing and all drag decoration is cleared on leave, drop or drag end. Arrows reorder within a section or cross to the previous/next one, with only global boundaries disabled. Focus and the polite live-region announcement follow the moved tile. **Restore default layout** resets only sections and positions; it preserves visibility and every mapping. Hidden tiles stay listed in their assigned section with their badge so they remain movable and restorable.
- **Advanced → Manual entity mapping:** collapsed by default under Advanced. It explains in Polish and English when a manual override is useful, that a manual selection overrides automatic assignment for that parameter only, that an empty field keeps automatic detection and that filling every field is not required. The four optional groups are Status and identification, Electrical parameters, Battery details and Diagnostics. All 68 roles are present with a readable name, canonical technical entity ID and optional entity selector. Editing one value affects only that role, clearing it restores automatic discovery, and mapping edits never reset tile visibility or order.

The 2.2 embedded interactive preview remains removed. Previewing is solely Home Assistant’s responsibility; the card exposes the standard `getConfigElement()` editor contract and never makes extra history or service calls from the editor.

## Reading the tiles

### Connection and operating mode

The header pill shows a status dot and **Connected** / **Disconnected** / unknown text based on the integration's actual availability. It is not the UPS operating mode. Mode such as “Online” or “On battery” is a separate pill. An unavailable UPS never displays Connected even when a manual entity still has an old state.

### Load and battery

The load tile is a large lower-left percentage with a circular gauge on the right. Its 24 discrete segments fill proportionally for 0%, 1%, 50%, 100% and intermediate readings. Percentage formatting stays readable at both extremes.

The battery tile contains a fixed meter built from **exactly 100 plain HTML/CSS squares**, with no SVG, canvas, image, liquid or wave layers. The grid has 20 columns and 5 rows of equal square cells. A real numeric percentage is clamped to 0–100, rounded to a whole percent and shown in the tile using the same rounded value; exactly that many leading squares are filled. Thus 0, 1, 50, 75, 99 and 100 fill 0, 1, 50, 75, 99 and 100 squares respectively; 54.6 rounds to 55, 99.4 to 99 and 99.5 to 100. Filled squares use the resolved theme accent-text ink; remaining squares use a darker accent tint over the native nested surface. A healthy battery is not painted green and a low battery is not painted red: the numeric percentage and label carry the reading. `unknown` and `unavailable` show a dash, no percent unit, no count attribute, zero filled squares and a subdued neutral meter at 48% opacity; they are not presented as 0%. Only 0% has an empty real reading and count `0`. The same 100 nodes are created once and only class changes for the difference between consecutive integer counts are applied; unrelated updates and unchanged percentages cause no segment mutations. There is no fill animation or wave motion. In forced-colors mode squares use `Canvas`/`CanvasText` system colors and a contrasting 1px outline so filled and empty cells remain distinguishable, and the unavailable fade is removed.

### Runtime, temperature and other measurements

Runtime uses an `HH:MM:SS` clock with units beneath the hour, minute and second groups. Input and output voltage, active and apparent power, current, frequencies and battery details are separate tiles. The temperature tile shows the current numeric value plus a line chart behind the lower part of the tile. Its line, area and delta symbol use the resolved theme accent text, never a temperature-dependent red/blue palette; invalid or unavailable readings use muted theme ink or a neutral empty state.

A real numeric zero is a valid reading: it displays `0` or the role’s decimal formatting with its unit, and a real 0% battery lights zero squares at full opacity. Negative temperatures and currents stay signed when the numeric value is valid; a minus sign is never mistaken for missing data. Missing entities, `unknown`, `unavailable`, `null`/absent state, empty text and malformed or non-finite numbers instead show an explicit dash with no unit and no chart point. They never turn into zero or fall back to another entity. Each tile exposes the precise state as `data-reading-state` (`ok`, `missing`, `unknown`, `unavailable` or `invalid`) and its accessible label includes the localized reason. A missing entity is disabled for `hass-more-info`; an existing but unavailable entity remains inspectable. This applies to every numeric tile and numeric diagnostic reading, including positive and negative battery voltages, which are read from their own integration sensors. A manual mapping is authoritative for its role: if it points to an absent or malformed entity, the tile reports that condition rather than silently using the automatic sensor. In `always_show` mode those unavailable states render the readable status label **Niedostępne** / **Unavailable** instead of a dash, still without a unit or number. Tile DOM exposes `data-display-mode`, `data-support` (`supported`, `unknown`, `unsupported`), `data-support-evidence`, `data-effective-visible` and `data-forced-unavailable`, in addition to `data-reading-state`.

### Warnings

Only real active warnings and communication errors add alerts. There is no success message when the list is empty. Warning chips remain tied to actual binary sensor states. Alerts, warning symbols and the overload hint use the normal nested theme surface, theme text and accent-text icon; severity and safety-critical ordering remain explicit in text, icon and `data-severity`, not in a red/amber palette.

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

## Theme-driven visual layer and accessibility

The complete visual layer follows the active Home Assistant theme. The card defines local roles in two tiers: semantic roles resolve to official Home Assistant tokens (`--ha-card-background`, `--card-background-color`, `--secondary-background-color`, `--primary-text-color`, `--secondary-text-color`, `--ha-card-border-color`, `--divider-color`, `--primary-color`, `--accent-color`, `--ha-font-family-*`, `--ha-font-weight-*`, `--ha-font-size-*`, `--ha-border-radius-md`, `--ha-tile-border-radius`, `--ha-card-border-width` and `--ha-card-box-shadow`). When the active theme actually publishes real Halcyon tokens, their values are consumed in the same role layer, with an explicit fallback for every one: `--halcyon-text`, `--halcyon-muted`, `--halcyon-strong`, `--halcyon-surface-2`, `--halcyon-surface-3`, `--halcyon-line`, `--halcyon-tile-shadow`, `--halcyon-well-shadow`, `--halcyon-on-shadow`, `--halcyon-accent`, `--halcyon-accent-text`, `--halcyon-num-font`, `--halcyon-label-font`, `--halcyon-font-mono`, `--halcyon-number-weight`/`--halcyon-num-weight`, `--halcyon-weight-shift`, `--halcyon-display-spacing`, `--halcyon-num-spacing`, `--halcyon-label-case`, `--halcyon-label-spacing`, `--halcyon-round`, `--halcyon-pill`, `--halcyon-circle`, `--halcyon-pad`, `--halcyon-gap` and `--halcyon-blur`.

The card does not import Halcyon, detect it by theme name, selector or flag, or require it. The same roles work with the native HA Light/Dark theme and any theme exposing the standard tokens. Theme changes update CSS custom properties in one loaded card without emitting configuration, rebuilding DOM or fetching history again. All visual declarations in the card’s style block are token expressions: there are no literal hex/rgb palette values and no card-authored linear, radial or conic gradients.

- **Surfaces and elevation:** ordinary tiles, headers and warnings use the theme’s nested surface and tile shadow/radius treatment. In Tactile/Glass the real raised/inset shadow tokens and radii reach the controls; Minimal resolves to flat corners/shadows; Mission/Condensed/Dot typography and spacing reach labels, values and controls; Glass’s real `--halcyon-blur` depth frosts the card only when greater than one. HA Light/Dark use their normal card frame, background, shadow and typography.
- **State without a status palette:** green, red, yellow, orange and blue no longer encode load, temperature, quality, connection, battery result or warning severity. State is carried by localized text, values, symbols and existing `data-*` hooks. Positive and negative battery-test outcomes share exactly the same highlighted theme surface; only their label, value, icon and date differ. Battery segments, gauge ticks, temperature line/area and warning icons use the resolved theme accent text (or neutral text when unavailable). Alert items and the overload warning stay on the neutral nested surface regardless of severity; ordering remains the only difference.
- **Runtime and battery-test highlight:** an accent tint over the active native surface supplies the depth: `color-mix(in srgb, accent 22%, surface-2)` normally, 18% accent over surface-3 on hover and 16% over surface-3 when pressed. Text/icons use the theme’s strong highlight ink. The tile consumes only the active theme’s real sheen token, `--pw-sheen: var(--hx-g, none)`, above that solid surface and uses the theme on-shadow/elevation. It never copies Halcyon’s CSS or invents an alternative gradient when `--hx-g` is absent.
- **Halcyon gradients ON/OFF:** Halcyon publishes `--hx-g` only while its real gradient mechanism is enabled (default ON for Modern/Night and selectable for other themes; OFF or `gradients-pick: off` removes it). The card respects the resolved value automatically: ON applies the theme-authored light over the tinted surface; OFF leaves a flat theme surface with no gradient image. Native HA defines no `--hx-g`, so highlighted tiles remain flat. Text, digits and icons stay above WCAG AA across the strongest sheen stop in every tested profile. Unavailable/neutral/unknown states never receive the highlight or sheen.
- **Charts and meters:** the load gauge uses theme accent text for active ticks and a dark accent-tinted native track for idle ticks. The 100-square battery meter uses accent text for filled squares and a 20% accent tint for empty squares. The temperature line/area uses accent text; the delta bubble is a low-opacity accent tint with accent-text symbol. These graphics follow the theme rather than measured-value thresholds.

`prefers-contrast: more` and `prefers-reduced-transparency: reduce` remove the card backdrop filter and replace highlighted runtime/result surfaces with the plain nested theme surface, theme text and no gradient image. `forced-colors: active` maps text, gauge and battery graphics to `Canvas`/`CanvasText`/`Highlight` and drops decoration. `prefers-reduced-motion: reduce` disables nonessential transitions and transforms. Interactive controls retain native button semantics, visible focus on theme accent, keyboard access, labels and live announcements.

## Diagnostics

Diagnostics is one native collapsible `<details>` element, closed by default and labelled **Diagnostyka** / **Diagnostics**. It keeps its compact terminal layout — prompt, monospace technical values, normal-case muted labels, larger/heavier values and one discreet container — but is now a native theme panel, not a fixed dark-green terminal. Its container uses the active card’s nested surface, tile radius and theme shadow/inset or flat treatment; there is no card-owned green, black or red palette.

- **Roles:** local `--pw-terminal-*` aliases map to existing theme roles: background = nested surface, border/rule = theme line, hover = surface 3, pressed = accent-tinted surface, chevron well = surface 3, labels = theme muted ink, title = strong theme ink, values = primary theme ink, prompt/accents = accessible accent text, warning text = strong ink (not red). Code/technical identifiers use the active theme’s real mono/code family (JetBrains Mono in Mission, Doto in Dot, theme code fallback in native HA), while headings/labels/numbers follow the same theme typography as the rest of the card.
- **Layout and content:** labels stay normal spelling/case unless the selected theme’s own label transform requests uppercase. Rows remain responsive and long serial/model strings wrap without overflow. All **20 fields**, three groups, 17 native `hass-more-info` buttons, three static rows, disabled missing entities and read-only boundary are unchanged.
- **Interaction and accessibility:** hover/pressed rows use theme surface and well-shadow states with AA contrast; summary and rows use the same solid 2px theme focus outline. Under `forced-colors: active` all aliases map to system colors; reduced motion disables transitions. Disclosure works by pointer and keyboard.

All **20 fields** are preserved in three groups:

1. **Device information:** commercial model, manufacturer, raw Modbus model, firmware, serial number, topology.
2. **Nominal parameters and configuration:** rated apparent power, rated active power, nominal output voltage, nominal output frequency, input/output/bypass phases, battery cells, load segment count, load-segmentation support.
3. **Raw data and technical information:** input source, ABM status, fan status, charger status.

The 17 entity-backed parameters remain native `<button>` controls. Clicking one sends `hass-more-info` for its existing entity, including when currently unavailable. A missing entity is disabled. The three static values (commercial model, fan, charger) are non-interactive. No diagnostic row calls a service or writes to Modbus.

## Development and tests

Requires Node.js 22 or newer for the dependency-free Node harness. The Firefox suite is part of the repository and runs in CI with a pinned Mozilla Firefox ESR. Browser tests use headless browsers over loopback and inspect DOM/computed styles and real events only; they never generate screenshots and never connect to a UPS or production Home Assistant.

```bash
npm run syntax       # syntax check runtime and Node harness
npm run validate     # Marketplace package, version, docs, editor contract, read-only boundary
npm test             # Node DOM/lifecycle/discovery/history/diagnostics/editor/data checks
POWERWALKER_FIREFOX=/path/to/firefox python3 -m unittest tests.test_powerwalker_ups_card_browser
```

CI runs syntax, package validation, Node tests and the real Firefox computed-style suite. The Firefox job downloads Mozilla Firefox ESR because recent Ubuntu runners no longer provide the `firefox-esr` apt package. CI checks repository packaging and behavior; it does not publish a release.

The Node suite currently passes **7569 checks**. The visual contracts assert that the entire local style block has no literal hex/rgb palette, card-authored gradients or semantic success/warning/error/info role; every real Halcyon token used has an explicit fallback; only the real optional sheen token is consumed; runtime/result highlights mix accent into native surfaces; neutral states have no sheen; and forced-colors/reduced-transparency/reduced-motion fallbacks remain present. All previous functional checks remain: tri-state display modes and evidence, every section transfer, hidden/full-width moves, reset, migration from 2.3.0/2.5.0, all 68 mapping roles, real zero and signed/missing/unavailable/unknown/invalid values, Recorder aggregation, battery boundary rounding and lifecycle. The no-dependency harness uses a fake DOM and complements, rather than replaces, real browser layout checks.

The real browser suite currently passes **29 tests** in headless Firefox. Live theme switching runs in one loaded document across **44 explicit variants**: all 21 real Halcyon base theme/mode profiles with gradients ON and OFF, plus native HA Light/Dark. It reads actual computed colors, images, shadows, radii, fonts, transforms, backdrop filters, contrast and geometry from the card DOM — no screenshots. Checks cover runtime, result ok/danger/neutral, warnings and overload, gauge, 100-segment battery, temperature, representative metric tiles, hover/pressed/focus states, native Diagnostics panel and native editor controls across every base theme. Existing checks still cover editor widths 320–1100 px, all visibility/order/drag-and-drop interactions and persistence, manual mapping, Recorder lifecycle, no-data states and long values. CI repeats the Firefox ESR suite on `main`.

Controlled browser tests use a local HA/Recorder frontend mock and a captured copy of real public theme tokens, not production Home Assistant, a physical UPS or physical mobile hardware. Native HA and Halcyon profiles are tested for computed styles only; no fonts, images or theme code are bundled. OS-level forced-colors, reduced-transparency and high-contrast activation cannot be toggled identically on macOS, so their CSS media contracts are checked statically; real OS assistive-technology sessions remain a manual check. Version 3.0.0 was verified in real headless Firefox only; Chromium was not rerun for this visual refactor and no Chromium result is claimed for it. No screenshots are generated or inspected.

## Updates, removal and limitations

- Install updates through Marketplace and follow its cache-busted module resource. For manual updates replace the JS file, change the resource query string and update the existing resource; never create a duplicate. A hard browser reload may be needed after changing the resource URL.
- To remove the card, delete its dashboard configuration and its single module resource, then uninstall it from Marketplace or delete the copied JS file. No Home Assistant entities, services, backend storage or Recorder data are created or removed by the card.
- Companion integration recommended for automatic discovery and genuine connection state. `powerwalker_ups >=2.0.0` is the compatible entity contract; release 3.0.0 advances the card independently and does not update a production Home Assistant installation. Manual mapping can display other entities but cannot claim that device is connected.
- Previewing is owned entirely by Home Assistant outside this editor. Its placement, dimensions and theme are native frontend concerns; the editor itself is a single-column form that fits the available pane without horizontal overflow. Browser tests use a controlled frontend mock without Home Assistant’s outer editor chrome or native preview pane.
- Reordering is limited to the three existing layout groups. Diagnostics and sections cannot be reordered. Runtime and temperature are always full-width rows; the UI swaps rows rather than allowing a full-width tile to be squeezed into a half slot. At the narrowest container breakpoint (230px and below) all tiles fall back to a single column in configured DOM order.
- The battery meter depends on CSS Grid, `aspect-ratio` and CSS custom properties in addition to the features below. The card requires a modern browser with Custom Elements, Shadow DOM, container queries, CSS `color-mix()`, `aspect-ratio` and SVG. Very old browsers may lack these features.
- The card has no runtime npm dependencies, build step, telemetry, external requests or cloud connection. Only official Home Assistant frontend APIs described above are used. MIT license — see [LICENSE](LICENSE).
