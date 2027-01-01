# PowerWalker UPS Card

An independent, read-only Lovelace card for **PowerWalker VFI 1500 ICT IoT** UPS units in Home Assistant. It is designed for the companion [PowerWalker UPS integration](https://github.com/marcpst/powerwalker-ups-integration) and presents UPS telemetry, battery state, runtime, active warnings, Recorder temperature history and diagnostics in one dashboard card.

The card only reads Home Assistant states and history. It does not write to the UPS, call control services or change Home Assistant entities.

## Requirements

- Home Assistant **2026.10.0 or newer** (the minimum declared in [`hacs.json`](hacs.json)).
- For automatic device discovery, connection status and native entities: the companion [PowerWalker UPS integration](https://github.com/marcpst/powerwalker-ups-integration), version `powerwalker_ups >= 2.0.0`, installed and configured.
- Without the companion integration, provide Home Assistant entities through the card's manual entity mapping. The card cannot read Modbus or contact the UPS directly.
- No npm packages, CDN resources or build tools are required to use the card.

**Halcyon is optional. PowerWalker UPS Card works without Halcyon and uses Home Assistant-compatible fallback styles.**

## Optional Halcyon styling

When [Halcyon](https://github.com/M1ck0/halcyon) is installed and active, the card automatically reads inherited Halcyon CSS tokens when they are present. Typography roles (body, display, labels and numbers), font weights and `weight-shift`, letter spacing, padding, gaps, radii, semantic surfaces and ink, shadows, optional glass blur and active states follow the active profile and light/dark mode. The visual contract is aligned with **Halcyon v1.15.2**.

When Halcyon is not installed, or when an individual token is absent, the same roles fall back to standard Home Assistant tokens and then to local neutral values. The card does not import Halcyon code, add a runtime dependency, detect the theme in JavaScript or require Halcyon elements or scripts. Changing or removing the theme changes appearance only; every function remains available.

Standard Home Assistant light and dark themes are fully supported. The bundled `hacs.json` and single JavaScript module are the complete distribution.

## Installation

Install the card with one of the methods below. Home Assistant must be reloaded in the browser afterwards; a restart is not normally needed for a static Dashboard resource.

### Home Assistant Marketplace or HACS

- **Home Assistant Marketplace:** open **Settings → Marketplace → Add from link**, enter `https://github.com/marcpst/powerwalker-ups-card`, and install **PowerWalker UPS Card** (Dashboard/plugin category when asked).
- **HACS:** add the same repository URL as a **Dashboard** custom repository, then install **PowerWalker UPS Card**. On Home Assistant versions that still use HACS for plugins, this is the equivalent path.

Marketplace/HACS installs the repository's single `dist/powerwalker-ups-card.js` module as declared in `hacs.json`. If the dashboard resource is not registered automatically, add the installed module under **Settings → Dashboards → Resources** as **JavaScript module**. Updates are offered by the same installer when a newer GitHub Release is published.

### Manual installation

1. Download `powerwalker-ups-card.js` from the [latest GitHub Release](https://github.com/marcpst/powerwalker-ups-card/releases/latest). The attached asset is the built `dist/powerwalker-ups-card.js` file.
2. Copy it to `/config/www/powerwalker-ups-card/powerwalker-ups-card.js`.
3. Open **Settings → Dashboards → Resources → Add resource**, enter `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=3.3.4`, and choose **JavaScript module**.
4. Reload the browser and add the card to a dashboard.

### Updating

Update through the same channel you used to install. For a manual installation, replace `powerwalker-ups-card.js` with the asset from the new release, change the resource query from `?v=3.3.3` to the new version (for example `?v=3.3.4`), and hard-refresh the browser so it does not keep a cached module. Existing card configuration does not need to be rewritten.

## Configuration

Add the card with the dashboard visual editor or YAML. All options are optional:

```yaml
type: custom:powerwalker-ups-card
name: PowerWalker UPS
```

The card automatically discovers devices created by the `powerwalker_ups` integration. With more than one UPS, select the device in the visual editor or set its Home Assistant device registry ID:

```yaml
type: custom:powerwalker-ups-card
name: Rack UPS
device_id: your-device-registry-id
```

The visual editor provides card title, UPS selection, sections and tile display modes, tile ordering and section placement, and manual entity mapping. Hidden tiles retain their position and settings. A representative configuration:

```yaml
type: custom:powerwalker-ups-card
name: PowerWalker UPS
sections:
  main: true
  electrical: true
  battery: true
  diagnostics: true
entities:
  mode: sensor.alternative_mode
  battery_level: sensor.alternative_battery
  temperature: sensor.alternative_temperature
tiles:
  bypass_voltage: false
tile_display_modes:
  battery_level: always_show
  battery_voltage_negative: always_hide
```

- `entities` overrides individual roles. An empty field keeps automatic detection; a filled field replaces only that role. The editor lists supported roles and their default entity IDs.
- `sections` toggles the `main`, `electrical`, `battery` and `diagnostics` areas. All default to `true`.
- `tile_display_modes` accepts `auto` (default), `always_show` and `always_hide` for each tile. `auto` hides only parameters confirmed as unsupported by the selected UPS; temporary unavailability stays visible. `always_show` keeps the tile with an honest **Unavailable** reading.
- Legacy `tiles: { tile_id: false }` remains supported and maps to `always_hide`. Tile order and section placement created by the editor are preserved.
- Real zero is displayed as zero. Missing entities, unknown values, invalid values and unavailable readings are never replaced with invented numbers.

## Features

- **Header and status:** card title, connection pill, operating-mode pill and compact battery-health pill. The green dot is used only for confirmed communication with the selected own-integration device, confirmed line operation and a confirmed passing battery test; failed tests use an error-coloured dot and neutral tests or unavailable/unknown results never claim **Bateria OK**.
- **Load and battery:** enlarged responsive 24-tick load gauge, vertically centred in the tile content area while remaining right-aligned, plus battery level with a 100-square meter, voltage details, and a separate runtime tile with hours, minutes and seconds. The battery tile shows only the title and percentage above the meter; the percentage is vertically centred between them, and the squares run a subtle, calm left-to-right stadium wave with gentle vertical lift and a matching brightness pulse, staggered across rows (disabled by `prefers-reduced-motion`). The runtime tile uses ordinary tile styling, receives the active Halcyon highlight only when the existing operating-mode entity reports battery operation, and spaces its clock with the shared Halcyon gap inside a centred content wrapper like Power Outages.
- **Electrical and battery readings:** input/output voltages, current, real and apparent power, input and bypass frequency, bypass voltage, temperature and cell details. A multi-phase table appears when the device reports multiple phases.
- **Temperature history:** the temperature tile plots real Recorder history through Home Assistant's authenticated `history/history_during_period` WebSocket call. Samples are aggregated into five-minute buckets; unavailable stretches become gaps rather than interpolated lines. No direct network request is made by the card.
- **Battery test status:** presented as a compact header pill (**Bateria OK** / **Battery OK**) styled like the connection pill, not as a telemetry tile. Passing, failed, neutral and unavailable/unknown results remain distinct and honest; clicking the pill opens Home Assistant's native `more-info` dialog when the test entity exists. The round battery-check action button in the header is intentionally disabled because the available documentation does not establish a safe remote test procedure. The card is read-only.
- **Warnings:** only active warnings are listed, ordered by severity. Severity is conveyed by text, icon and order, without a card-owned status palette.
- **Diagnostics:** a collapsible terminal-style panel below the tiles. It groups device information, nominal parameters and raw technical values; interactive rows open Home Assistant's native `more-info` dialog for available entities. Missing, unavailable, unknown and invalid readings remain distinguishable.
- **Visual editor:** configure name, device, section visibility, per-tile display mode, layout order/section and manual mappings. Changes are emitted as normal Home Assistant card configuration and preserved on save.
- **Accessibility and preferences:** keyboard-operable buttons and disclosures, accessible labels, visible focus, reduced-motion handling, high-contrast/reduced-transparency and forced-colors fallbacks.

## Compatibility and architecture

- **Version 3.3.4** makes the 100-square battery wave a real vertical stadium wave while keeping the subtle brightness pulse, enlarges and vertically centres the right-aligned load gauge, and aligns the runtime tile's vertical rhythm with Power Outages through a padded `.pw-runtime-main` wrapper. No functional, configuration, entity, integration or control changes are included.
- **Version 3.3.3** adds the conditional runtime-tile highlight, replaces the battery-test tile with a compact status pill in the header, removes the duplicated battery-status description, centres the battery percentage between title and meter, and adds the CSS-only 100-square brightness wave with reduced-motion support. No functional, configuration, entity, integration or control changes are included.
- **Version 3.3.2** completes external spacing unification with one `--pw-gap: calc(12px * var(--halcyon-gap, 1))` token for every tile grid, section and card group, matching the Power Outages 12 px base with a local fallback `1`. Legacy tile/group split tokens and the responsive visual-grid override are gone. No functional, configuration, entity, integration or control changes are included.
- **Version 3.3.1** unifies external tile spacing: every tile grid (main load/battery/runtime, electrical readings and battery details) uses the same Halcyon-scaled tile gap, while distinct card groups keep their wider group gap. No functional, configuration, entity, integration or control changes are included.
- **Version 3.3.0** is a visual architecture and packaging refactor. Card functionality, entity roles, device discovery, read-only behaviour, Recorder history aggregation and configuration options are unchanged from 3.2.1. No changes were made to the companion integration, backend, Modbus communication, UPS controls or Home Assistant services.
- The existing public custom elements `powerwalker-ups-card` and `powerwalker-ups-card-editor` and the `custom:powerwalker-ups-card` configuration type are preserved. Existing YAML remains valid; there is no configuration schema bump.
- The visual layer uses one shared set of semantic roles for typography, geometry, surfaces, ink, elevation and active state. Native Halcyon tokens are read first when available, then Home Assistant tokens, then local fallbacks. No card-owned colour palette competes with the active theme.
- External tile spacing uses one canonical `--pw-gap: calc(12px * var(--halcyon-gap, 1))` for every tile grid, section and card group, matching the Power Outages 12 px standard with a local fallback `1`. Internal padding continues to use `--halcyon-pad`; shape uses `--halcyon-round`, with neutral factors otherwise. Active tiles use the native `--halcyon-on`, `--halcyon-on-ink`, `--halcyon-on-shadow` and optional `--hx-g` gradient when available.
- Responsive layout is local: the card, each data tile and the editor are CSS query containers. Fluid `clamp()`, container units and natural grid reflow adapt to the card width without viewport breakpoints or JavaScript resize handling. `--halcyon-zoom` is applied on the card when a theme provides it.
- The source is split into `src/powerwalker-ups-card.js` and `src/powerwalker-ups-card.css`; `npm run build` produces the single dependency-free `dist/powerwalker-ups-card.js` distributed to users.

## Troubleshooting

- **Missing entities or no UPS detected:** confirm the companion integration is loaded and its entities exist, or map the entities manually in the editor. Automatic discovery only considers devices from the `powerwalker_ups` integration; a selected device that disappears is not silently replaced by another UPS.
- **Readings show Unavailable, Unknown or —:** inspect the source entity in Home Assistant and the integration connection/logs. The card keeps the layout and reports absence honestly; it does not repair backend data. Temporary unavailability does not auto-hide a tile, while `always_hide` hides it regardless of state.
- **Card is not shown or the resource fails to load:** verify the JavaScript file is reachable at the resource URL (`/local/powerwalker-ups-card/powerwalker-ups-card.js?v=3.3.4` for manual installs), the resource type is **JavaScript module**, and the browser console has no 404 or syntax error. Users do not need Node.js or a local build; download the built release asset.
- **Old version still appears after updating:** remove duplicate resources, update the `?v=` cache-busting query after replacing a manual file (or update through Marketplace/HACS), then hard-refresh. A stale cached module can keep the previous version active.
- **Card did not refresh after a Home Assistant restart or edit:** reload the browser page, confirm the dashboard resource points to one current file and check the source entity state. The card renders from Home Assistant state updates and Recorder responses.
- **Appearance differs between dashboards or machines:** that is expected with different active themes, Halcyon profiles or light/dark modes. Halcyon changes typography, radii, spacing, shadows and active colours by design; standard Home Assistant uses its fonts/colours with local fallbacks. Missing web fonts may fall back to system fonts. These differences do not change behaviour.

## Development and testing

Node.js 22 or newer is only needed for development:

```sh
npm ci
npm run check    # build, syntax check, package validation and compact functional tests
```

The functional suite loads the built distribution in Node and covers initialization metadata, configuration compatibility, telemetry/view-model behaviour, connection and warning states, missing/unavailable values, real zero, runtime formatting, Recorder history aggregation, the external-spacing CSS contract and the battery-health/runtime-highlight/wave visual contracts. Optional Chromium verification measures real DOM gaps (`python3 tests/card-spacing-browser.py`) and checks the runtime highlight, header pill, battery-tile centring, wave direction/rows/smoothness, different SOC values, reduced motion, overflow and console output (`python3 tests/card-visual-browser.py`) across themes, widths and states. Both browser suites require Playwright with Chromium and are not part of CI. CI performs only checkout, Node setup, `npm ci`, build and package validation.

## License

MIT — see [LICENSE](LICENSE).
