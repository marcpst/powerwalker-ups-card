# PowerWalker UPS Card

A read-only Lovelace card for PowerWalker UPS devices created by the companion [PowerWalker UPS integration](https://github.com/marcpst/powerwalker-ups-integration). It shows measurements, battery state, active warnings, temperature history and diagnostics. It never writes to the UPS or changes Home Assistant entities.

## Requirements

- Home Assistant 2026.10.0 or newer.
- The companion integration is recommended for automatic device discovery and connection status.
- `powerwalker_ups >= 2.0.0` for automatic discovery. Manual entity mapping can be used for other sources.

## Installation

### Home Assistant Marketplace

1. Open **Settings → Marketplace → Add from link**.
2. Enter `https://github.com/marcpst/powerwalker-ups-card`.
3. Install **PowerWalker UPS Card** and add its JavaScript module as a dashboard resource if Home Assistant does not add it automatically.

### Manual installation

1. Copy `dist/powerwalker-ups-card.js` to `/config/www/powerwalker-ups-card/powerwalker-ups-card.js`.
2. Open **Settings → Dashboards → Resources → Add resource**.
3. Enter `/local/powerwalker-ups-card/powerwalker-ups-card.js?v=3.2.1` and choose **JavaScript module**.
4. Refresh the dashboard.

## Configuration

Add the card with the visual editor or YAML:

```yaml
type: custom:powerwalker-ups-card
name: PowerWalker UPS
```

The editor provides UPS selection, tile visibility, display modes, ordering, section placement and optional manual entity mapping. All settings are optional.

```yaml
type: custom:powerwalker-ups-card
name: PowerWalker UPS
device_id: optional-device-id
entities:
  mode: sensor.alternative_mode
  battery_level: sensor.alternative_battery
tiles:
  temperature: false
tile_display_modes:
  battery_voltage_negative: always_show
```

- An empty manual entity field keeps automatic detection. A filled field overrides only that role.
- Missing, unknown and unavailable readings are shown without inventing values; real zero remains zero.
- Hidden tiles stay in the editor and keep their section and order. Existing configurations remain compatible.
- The card follows the active Home Assistant theme and optional Halcyon styling without requiring Halcyon.

## Features

- Header with UPS name, connection status and operating mode. A green dot is used only for confirmed communication and confirmed line operation.
- Load gauge, battery percentage with a 100-square meter and runtime.
- Electrical measurements, battery details, temperature graph from Recorder and battery test result.
- Battery test result tile titled **Battery test**. The header’s round battery-check action is intentionally disabled: the available documentation does not establish a safe remote test procedure.
- Active warnings only, with text, value and icon carrying severity.
- Native Diagnostics panel with `more-info` access to available entities.
- Keyboard, screen-reader labels, reduced motion, high contrast and responsive layouts.

## License

MIT — see [LICENSE](LICENSE).
