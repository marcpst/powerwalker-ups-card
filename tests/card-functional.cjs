#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const code = fs.readFileSync(path.join(root, "dist", pkg.filename || "powerwalker-ups-card.js"), "utf8");

// The card only needs HTMLElement at load time. No browser, DOM library or network is involved.
const context = { HTMLElement: class {} };
vm.createContext(context);
vm.runInContext(code, context, { filename: "powerwalker-ups-card.js" });
const I = context.PowerWalkerUpsCardInternals;
let assertions = 0;
function ok(condition, message) {
  assertions += 1;
  if (!condition) throw new Error(message);
}
function throws(fn, pattern, message) {
  let thrown = null;
  try { fn(); } catch (error) { thrown = error; }
  ok(thrown && pattern.test(thrown.message), message);
}

const now = "2026-12-30T10:00:00.000Z";
const state = (value, attributes = {}) => ({ state: String(value), attributes, last_changed: now, last_updated: now });
function states(values) {
  return Object.fromEntries(Object.entries(values).map(([id, entry]) => [id, state(entry[0], entry[1] || {})]));
}

// Registration, version and pure formatting contracts.
ok(I.VERSION === pkg.version && I.VERSION === "3.3.1", "runtime version matches package version");
ok(I.CARD_TYPE === "powerwalker-ups-card" && I.OFFICIAL_MODEL === "PowerWalker VFI 1500 ICT IoT", "custom card type and supported model are preserved");
ok(I.GAUGE_TICKS === 24, "load gauge keeps 24 ticks");
ok(I.normalizeLanguage({ locale: { language: "pl-PL" } }) === "pl" && I.normalizeLanguage({ language: "de" }) === "en", "language normalization");
ok(I.formatDuration(3725, "en") === "1 h 2 min 5 s", "duration formatting");
ok(I.formatRuntimeClock(3725).text === "01:02:05" && I.formatRuntimeClock(null).available === false, "runtime clock formatting and unavailable value");

// Configuration compatibility: legacy switches migrate, current display modes and mappings persist.
throws(() => I.normalizeConfig(null), /configuration must be an object/, "invalid configuration is rejected");
const defaults = I.normalizeConfig({});
ok(defaults.type === "custom:powerwalker-ups-card" && defaults.name === "" && defaults.device_id === "", "default configuration");
ok(I.SECTIONS.every((section) => defaults.sections[section] === true), "all sections are visible by default");
ok(defaults.tile_order.length === I.TILE_IDS.length && defaults.tile_layout.length === I.TILE_IDS.length, "default tile layout is complete");
const configured = I.normalizeConfig({
  name: "  Rack UPS  ",
  device_id: "  device-1 ",
  entities: { mode: " sensor.custom_mode ", unknown_role: "sensor.ignored" },
  sections: { diagnostics: false },
  tiles: { temperature: false },
  tile_display_modes: { battery_level: "always_show", bypass_voltage: "always_hide" },
});
ok(configured.name === "Rack UPS" && configured.device_id === "device-1", "name and selected device are trimmed and preserved");
ok(configured.entities.mode === "sensor.custom_mode" && configured.entities.unknown_role === undefined, "manual role mapping only accepts supported roles");
ok(configured.sections.diagnostics === false && configured.tile_display_modes.temperature === "always_hide", "legacy tile false and section disable migrate to display model");
ok(configured.tile_display_modes.battery_level === "always_show" && configured.tile_display_modes.bypass_voltage === "always_hide", "current display modes are retained");
ok(configured.tiles.battery_level === true && configured.tiles.bypass_voltage === false && configured.tiles.temperature === false, "legacy tile visibility remains synchronized");
ok(configured.tile_layout.every((record) => record.section && Number.isInteger(record.position)), "layout records keep section and position");
ok(configured.custom_option === undefined && configured.type === "custom:powerwalker-ups-card", "normalization does not invent options");

const moved = I.moveTileInLayout(defaults.tile_layout, "battery_level", "down");
ok(moved.some((record, index) => record.id === "battery_level" && record.position === defaults.tile_layout.find((item) => item.id === "battery_level").position + 1), "layout movement is deterministic");
ok(I.normalizeConfig({ ...configured, tile_layout: moved }).tile_layout.find((record) => record.id === "battery_level").position === moved.find((record) => record.id === "battery_level").position, "moved layout survives normalization");

// Main telemetry, connection semantics and no invented values.
const liveHass = {
  states: states({
    "sensor.powerwalker_ups_mode": ["line"],
    "sensor.powerwalker_ups_battery_level": [87, { unit_of_measurement: "%" }],
    "sensor.powerwalker_ups_battery_status": ["normal"],
    "sensor.powerwalker_ups_battery_runtime": [3725, { unit_of_measurement: "s" }],
    "sensor.powerwalker_ups_output_load_r": [87, { unit_of_measurement: "%" }],
    "sensor.powerwalker_ups_output_voltage_r": [230.6, { unit_of_measurement: "V" }],
    "sensor.powerwalker_ups_input_frequency": [50, { unit_of_measurement: "Hz" }],
    "sensor.powerwalker_ups_temperature": [26.8, { unit_of_measurement: "°C" }],
    "sensor.powerwalker_ups_battery_test_result": ["no_failure"],
    "binary_sensor.powerwalker_ups_warning_low_battery": ["off"],
  }),
  entities: {},
  devices: {},
};
const liveConfig = I.normalizeConfig({ name: "PowerWalker UPS" });
const view = I.computeViewModel(liveHass, liveConfig, "en");
ok(view.connection.tone === "ok" && view.connection.label === "Connected", "confirmed own readings produce connected state");
ok(view.workMode.state === "line" && view.status.tone === "ok", "line operation is reported");
ok(view.load.valueText === "87" && view.load.unitText === "%" && view.load.activeTicks === 21, "load reading and 24-tick gauge");
ok(view.battery.available && view.battery.level === 87 && view.battery.statusLabel === "Normal", "battery level and status");
ok(view.runtime.clockText === "01:02:05" && view.runtime.text === "1 h 2 min 5 s", "runtime reading");
ok(view.roleData.output_voltage_r.text === "230.6 V" && view.roleData.input_frequency.text === "50.0 Hz", "electrical readings keep units");
ok(view.roleData.temperature.available && view.roleData.temperature.valueText === "26.8", "temperature reading");
ok(view.batteryTest.tone === "ok" && view.batteryTest.available, "positive battery test result");
ok(!view.commError && view.phaseCount === 1, "single-phase healthy device");

const zeroHass = { ...liveHass, states: states({ "sensor.powerwalker_ups_battery_level": [0, { unit_of_measurement: "%" }], "sensor.powerwalker_ups_output_load_r": [0, { unit_of_measurement: "%" }] }) };
const zero = I.computeViewModel(zeroHass, liveConfig, "en");
ok(zero.battery.available && zero.battery.level === 0 && zero.load.valueText === "0" && zero.load.activeTicks === 0, "real zero is preserved as zero");
ok(zero.roleData.output_voltage_r.status === "missing" && !zero.roleData.output_voltage_r.available && zero.roleData.output_voltage_r.text === "—", "missing entity stays missing");

const emptyHass = { states: {}, entities: {}, devices: {}, language: "en" };
const empty = I.computeViewModel(emptyHass, liveConfig, "en");
ok(empty.noEntities === true && empty.connection.tone === "neutral" && empty.battery.available === false, "no entities produce a neutral empty state");
ok(!empty.hasAlerts && empty.activeWarnings.length === 0 && empty.temperatureStatus.known === false, "absent diagnostics are not treated as alarms");

const downHass = {
  ...liveHass,
  states: states({
    "sensor.powerwalker_ups_manufacturer": ["PowerWalker"],
    "sensor.powerwalker_ups_mode": ["unavailable"],
    "sensor.powerwalker_ups_battery_level": ["unavailable"],
    "sensor.powerwalker_ups_battery_runtime": ["unavailable"],
    "sensor.powerwalker_ups_output_load_r": ["unavailable"],
  }),
};
const down = I.computeViewModel(downHass, liveConfig, "en");
ok(down.commError === true && down.connection.tone === "danger" && down.status.tone === "danger", "unavailable core identifies a communication error");
ok(down.load.available === false && down.battery.available === false && down.runtime.clock.available === false, "unavailable readings are not replaced with values");

const alarmedHass = {
  ...liveHass,
  states: { ...liveHass.states, ...states({
    "binary_sensor.powerwalker_ups_warning_low_battery": ["on"],
    "binary_sensor.powerwalker_ups_warning_communication_lost": ["off"],
  }) },
};
const alarmed = I.computeViewModel(alarmedHass, liveConfig, "en");
ok(alarmed.activeWarnings.includes("warning_low_battery") && alarmed.hasAlerts && alarmed.alerts[0].severity === "danger", "active warning is surfaced as an alert");
ok(alarmed.connection.tone === "ok" && alarmed.status.tone === "ok", "non-communication warning does not falsify confirmed connection or line mode");
const commLostHass = { ...liveHass, states: { ...liveHass.states, ...states({ "binary_sensor.powerwalker_ups_warning_communication_lost": ["on"] }) } };
const commLost = I.computeViewModel(commLostHass, liveConfig, "en");
ok(commLost.connection.tone === "danger" && commLost.workMode.tone === "neutral" && commLost.activeWarnings.includes("warning_communication_lost"), "communication-lost warning withholds confirmed connection and line tone");

// Recorder history: only real rows, time bucketing, uncertainty gap and chart path.
const start = Date.parse("2026-12-30T09:00:00.000Z");
const rows = [
  { s: "25.0", lu: start + 60_000 },
  { s: "27.0", lu: start + 120_000 },
  { s: "unavailable", lu: start + 6 * 60_000 },
  { s: "26.0", lu: start + 11 * 60_000 },
];
const parsed = I.parseTemperatureHistory({ "sensor.powerwalker_ups_temperature": rows }, "sensor.powerwalker_ups_temperature", start, start + 20 * 60_000);
const samples = I.aggregateTemperatureHistory(parsed);
const spark = I.buildTemperatureSparkline(samples);
ok(parsed.length === 4 && parsed.filter((row) => row.valid).length === 3, "Recorder parsing retains valid and uncertain rows from the requested entity");
ok(samples.length === 2 && Math.abs(samples[0].value - 26) < 0.001 && samples[1].gapBefore, "five-minute aggregation and unavailable gap");
ok(spark.points === 2 && spark.segments === 0 && spark.dots.length === 2 && spark.line === "", "uncertainty gap keeps valid readings as isolated dots instead of joining them");
const continuous = I.aggregateTemperatureHistory([
  { timestamp: start + 60_000, value: 25, valid: true },
  { timestamp: start + 360_000, value: 26.5, valid: true },
  { timestamp: start + 660_000, value: 28, valid: true },
]);
const curve = I.buildTemperatureSparkline(continuous);
ok(curve.points === 3 && curve.segments === 1 && curve.line.includes("M") && curve.area.includes("Z"), "historical samples produce a time-shaped chart and filled area");
ok(I.aggregateTemperatureHistory([...parsed, { s: "not-a-number", lu: start + 12 * 60_000 }]).length === 2, "invalid readings never become fabricated values");

// External spacing contract: container-owned Halcyon-scaled tile and group gaps.
const embeddedCss = (code.match(/const STYLES = `([\s\S]*?)`;/) || [])[1] || "";
ok(/--pw-tile-gap:\s*calc\(10px \* var\(--halcyon-gap, 1\)\);/.test(embeddedCss), "shared tile-gap role uses the Halcyon gap scale with local fallback");
ok(/--pw-group-gap:\s*calc\(14px \* var\(--halcyon-gap, 1\)\);/.test(embeddedCss), "distinct group-gap role uses the Halcyon gap scale with local fallback");
const cssRule = (selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = embeddedCss.match(new RegExp(escaped + "\\s*\\{([^}]*)\\}"));
  return match ? match[1] : "";
};
ok(/gap:\s*var\(--pw-tile-gap\);/.test(cssRule(".pw-tile-grid")), "all tile grids consume the shared tile-gap role");
ok(!/\bgap\s*:/.test(cssRule(".pw-tile-grid.pw-visual-grid")), "visual grid does not override the shared tile-gap role");
ok(/gap:\s*var\(--pw-tile-gap\);/.test(cssRule(".pw-section")), "tile sections consume the shared tile-gap role");
ok(/gap:\s*var\(--pw-group-gap\);/.test(cssRule(".pw-content")), "card groups consume the group-gap role");
ok(!/clamp\(8px,\s*2\.2cqw,\s*12px\)/.test(embeddedCss), "no viewport-fluid override remains on visual-grid tile spacing");
const tileBaseRule = embeddedCss.match(/\.pw-load-tile,\s*\.pw-battery-tile,\s*\.pw-runtime-tile,\s*\.pw-metric-tile\s*\{([^}]*)\}/);
ok(!!tileBaseRule && /\bmargin:\s*0;/.test(tileBaseRule[1]), "tile components add no independent outer margins");

console.log(`OK PowerWalker UPS Card ${pkg.version}: ${assertions} functional assertions passed`);
