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
ok(I.VERSION === pkg.version && I.VERSION === "3.3.4", "runtime version matches package version");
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

// External spacing contract: one container-owned Halcyon-scaled 12 px tile gap.
const embeddedCss = (code.match(/const STYLES = `([\s\S]*?)`;/) || [])[1] || "";
ok(/--pw-gap:\s*calc\(12px \* var\(--halcyon-gap, 1\)\);/.test(embeddedCss), "shared tile-gap token uses the 12 px base and Halcyon gap scale with local fallback");
ok(!/--pw-(?:tile|group)-gap/.test(embeddedCss), "separate tile/group gap tokens are removed");
const cssRule = (selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = embeddedCss.match(new RegExp(escaped + "\\s*\\{([^}]*)\\}"));
  return match ? match[1] : "";
};
ok(/gap:\s*var\(--pw-gap\);/.test(cssRule(".pw-tile-grid")), "all tile grids consume the shared gap token");
ok(!/\bgap\s*:/.test(cssRule(".pw-tile-grid.pw-visual-grid")), "visual grid does not override the shared gap token");
ok(/gap:\s*var\(--pw-gap\);/.test(cssRule(".pw-section")), "tile sections consume the shared gap token");
ok(/gap:\s*var\(--pw-gap\);/.test(cssRule(".pw-content")), "card groups consume the shared gap token");
ok(!/clamp\(8px,\s*2\.2cqw,\s*12px\)/.test(embeddedCss), "no width-dependent override remains on tile spacing");
const tileBaseRule = embeddedCss.match(/\.pw-load-tile,\s*\.pw-battery-tile,\s*\.pw-runtime-tile,\s*\.pw-metric-tile\s*\{([^}]*)\}/);
ok(!!tileBaseRule && /\bmargin:\s*0;/.test(tileBaseRule[1]), "tile components add no independent outer margins");

// Visual regression contracts: battery health pill, conditional runtime highlight and battery meter wave.
const sourceCode = fs.readFileSync(path.join(root, "src", "powerwalker-ups-card.js"), "utf8");
const rule = cssRule;
const withStates = (baseHass, values) => ({ ...baseHass, states: { ...baseHass.states, ...states(values) } });

// Battery test result: existing tone mapping is unchanged, while presentation gets its own status model.
const plView = I.computeViewModel(liveHass, liveConfig, "pl");
ok(plView.batteryTest.tone === "ok" && plView.batteryHealth.tone === "ok" && plView.batteryHealth.label === "Bateria OK", "passing battery test maps to the green Bateria OK status");
ok(view.batteryHealth.tone === "ok" && view.batteryHealth.label === "Battery OK", "battery health status is localised to English");
for (const raw of ["no_failure", "ok"]) {
  const okRaw = I.computeViewModel(withStates(liveHass, { "sensor.powerwalker_ups_battery_test_result": [raw] }), liveConfig, "pl");
  ok(okRaw.batteryTest.tone === "ok" && okRaw.batteryHealth.tone === "ok" && okRaw.batteryHealth.label === "Bateria OK", `positive battery test register ${raw} shows Bateria OK`);
}
for (const raw of ["failure_or_warning", "failure", "failed"]) {
  const failed = I.computeViewModel(withStates(liveHass, { "sensor.powerwalker_ups_battery_test_result": [raw] }), liveConfig, "pl");
  ok(failed.batteryTest.tone === "danger" && failed.batteryHealth.tone === "danger" && failed.batteryHealth.label === "Bateria: błąd", `failed battery test register ${raw} shows a failure status and never Bateria OK`);
  ok(!/OK/.test(failed.batteryHealth.label), "failed battery test never announces OK");
}
for (const raw of ["idle", "processing", "reserve", "test_cancel"]) {
  const neutral = I.computeViewModel(withStates(liveHass, { "sensor.powerwalker_ups_battery_test_result": [raw] }), liveConfig, "pl");
  ok(neutral.batteryTest.tone === "neutral" && neutral.batteryHealth.tone === "neutral" && !/OK/.test(neutral.batteryHealth.label), `neutral battery test register ${raw} keeps a non-confirming status`);
}
const unknownTest = I.computeViewModel(withStates(liveHass, { "sensor.powerwalker_ups_battery_test_result": ["mystery"] }), liveConfig, "pl");
ok(unknownTest.batteryTest.tone === "neutral" && unknownTest.batteryHealth.tone === "neutral" && !/OK/.test(unknownTest.batteryHealth.label), "unknown battery test state does not claim Bateria OK");
const unavailableTest = I.computeViewModel(withStates(liveHass, { "sensor.powerwalker_ups_battery_test_result": ["unavailable"] }), liveConfig, "pl");
ok(!unavailableTest.batteryTest.available && unavailableTest.batteryHealth.tone === "neutral" && unavailableTest.batteryHealth.label === "Bateria: brak danych", "unavailable battery test result shows neutral no-data status");
const missingTestStates = { ...liveHass.states };
delete missingTestStates["sensor.powerwalker_ups_battery_test_result"];
const missingTest = I.computeViewModel({ ...liveHass, states: missingTestStates }, liveConfig, "pl");
ok(!missingTest.batteryTest.available && missingTest.batteryHealth.tone === "neutral" && missingTest.batteryHealth.label === "Bateria: brak danych", "missing battery test entity shows neutral no-data status");
ok(I.STRINGS["battery_health.ok"].pl === "Bateria OK" && I.STRINGS["battery_health.ok"].en === "Battery OK" && I.STRINGS["battery_health.danger"].pl === "Bateria: błąd" && I.STRINGS["battery_health.unavailable"].en === "Battery: no data", "battery health pill strings are complete in Polish and English");

// Runtime highlight: driven by the existing operating-mode state only.
const batteryHass = withStates(liveHass, { "sensor.powerwalker_ups_mode": ["battery"] });
const batteryView = I.computeViewModel(batteryHass, liveConfig, "pl");
ok(batteryView.workMode.state === "battery" && batteryView.workMode.tone === "danger", "battery operating mode is preserved in the view model");
for (const mode of ["bypass", "battery_test", "eco", "power_on", "stand_by", "unknown"]) {
  const modeView = I.computeViewModel(withStates(liveHass, { "sensor.powerwalker_ups_mode": [mode] }), liveConfig, "pl");
  ok(modeView.workMode.state !== "battery", `operating mode ${mode} is not treated as battery operation`);
}
const unavailableMode = I.computeViewModel(withStates(liveHass, { "sensor.powerwalker_ups_mode": ["unavailable"] }), liveConfig, "pl");
ok(unavailableMode.workMode.state === "", "unavailable operating mode cannot activate the runtime highlight");
const missingModeStates = { ...liveHass.states };
delete missingModeStates["sensor.powerwalker_ups_mode"];
const missingMode = I.computeViewModel({ ...liveHass, states: missingModeStates }, liveConfig, "pl");
ok(missingMode.workMode.state === "", "missing operating mode entity cannot activate the runtime highlight");
const batteryWithCommWarning = I.computeViewModel(withStates(batteryHass, { "binary_sensor.powerwalker_ups_warning_communication_lost": ["on"] }), liveConfig, "pl");
ok(batteryWithCommWarning.connection.tone === "danger" && batteryWithCommWarning.workMode.state === "battery", "runtime highlight follows the operating-mode reading, not the connection status");
const runtimeBase = rule(".pw-runtime-tile");
const runtimeActive = rule('.pw-runtime-tile[data-on-battery="true"]');
ok(/--pw-runtime-ink:\s*var\(--pw-ink\)/.test(runtimeBase) && /background-color:\s*var\(--pw-surface-tile\)/.test(runtimeBase) && /background-image:\s*none/.test(runtimeBase) && /box-shadow:\s*var\(--pw-tile-shadow\)/.test(runtimeBase), "runtime tile defaults to the ordinary tile surface and ink");
ok(/--pw-runtime-ink:\s*var\(--pw-active-ink\)/.test(runtimeActive) && /background-color:\s*var\(--pw-active-bg\)/.test(runtimeActive) && /background-image:\s*var\(--pw-active-gradient\)/.test(runtimeActive) && /box-shadow:\s*var\(--pw-active-shadow\)/.test(runtimeActive), "runtime tile restores the active Halcyon role only in battery mode");
ok(rule(".pw-runtime-tile:hover:not(:disabled)") === "" && /\[data-on-battery="true"\]:hover/.test(embeddedCss), "active hover styling is scoped to battery mode");
ok(/\[data-on-battery="true"\]:active/.test(embeddedCss), "active pressed styling is scoped to battery mode");
ok(sourceCode.includes('setAttr(refs.node.runtimeTile, "data-on-battery", view.workMode.state === "battery" ? "true" : "false")'), "runtime DOM state is derived from workMode.state");
ok(runtimeBase.includes("min-height: 96px") && /padding:\s*calc\(clamp\(8px, 8cqw, 11px\) \* var\(--halcyon-pad, 1\)\) calc\(clamp\(8px, 9cqw, 13px\) \* var\(--halcyon-pad, 1\)\)/.test(runtimeBase), "runtime tile geometry and padding remain unchanged");
ok(/gap:\s*calc\(5px \* var\(--halcyon-gap, 1\)\)/.test(runtimeBase), "runtime tile gap follows the Halcyon gap factor like Power Outages");
const runtimeMainRule = rule(".pw-runtime-main");
ok(/display:\s*flex/.test(runtimeMainRule) && /flex-direction:\s*column/.test(runtimeMainRule) && /align-items:\s*center/.test(runtimeMainRule) && /justify-content:\s*center/.test(runtimeMainRule) && /min-height:\s*0/.test(runtimeMainRule) && /padding-block:\s*var\(--pw-gap\)/.test(runtimeMainRule), "runtime-main uses the same centred wrapper and padding-block gap rhythm as Power Outages");
const runtimeClockRule = rule(".pw-runtime-clock");
const runtimeEmptyRule = [...embeddedCss.matchAll(/\.pw-runtime-empty\s*\{([^}]*)\}/g)].map((match) => match[1]).find((body) => /margin/.test(body)) || "";
ok(/margin:\s*0;/.test(runtimeClockRule) && !/margin:\s*auto/.test(runtimeClockRule), "runtime clock no longer relies on auto vertical margins");
ok(/margin:\s*0;/.test(runtimeEmptyRule) && !/margin:\s*auto/.test(runtimeEmptyRule), "runtime empty state no longer relies on auto vertical margins");
ok(sourceCode.includes('createElement("span", "pw-runtime-main")') && sourceCode.includes("append(runtimeMain, runtimeClock, runtimeEmpty)") && sourceCode.includes("append(runtimeTile, runtimeHead, runtimeMain)"), "runtime clock and empty state are wrapped in the vertical rhythm container");

// Load gauge: enlarged, right-aligned and vertically centred in the content area.
const loadGaugeRule = rule(".pw-gauge-wrap");
ok(/width:\s*clamp\(56px, 36cqw, 176px\)/.test(loadGaugeRule) && /aspect-ratio:\s*1/.test(loadGaugeRule), "load gauge uses the enlarged responsive proportional width");
ok(/align-self:\s*center/.test(loadGaugeRule) && /justify-self:\s*end/.test(loadGaugeRule), "load gauge remains right-aligned and centred vertically across the tile content");
const narrowGaugeRule = rule(".pw-load-tile .pw-gauge-wrap");
ok(/width:\s*clamp\(44px, 42cqw, 64px\)/.test(narrowGaugeRule) && !/align-self:\s*end/.test(narrowGaugeRule) && !/grid-row:\s*2/.test(narrowGaugeRule), "narrow load tile keeps the enlarged gauge centred instead of bottom-aligning it");
ok(/stroke:\s*var\(--pw-gauge-idle\)/.test(rule(".pw-gauge-tick")) && /stroke:\s*var\(--pw-gauge-active\)/.test(rule(".pw-gauge-tick.is-on")), "gauge segment colours and semantics remain unchanged");

// Battery tile cleanup and genuine vertical centring.
ok(!embeddedCss.includes("pw-battery-status") && !embeddedCss.includes("pw-status-dot") && !sourceCode.includes("batteryStatusBox") && !sourceCode.includes('_updateText("batteryStatus"'), "duplicated battery status description is removed from the battery tile DOM and styles");
const batteryMainRule = [...embeddedCss.matchAll(/\.pw-battery-main\s*\{([^}]*)\}/g)].map((match) => match[1]).find((body) => /flex/.test(body)) || "";
ok(/display:\s*flex/.test(batteryMainRule) && /align-items:\s*center/.test(batteryMainRule) && /flex:\s*1 1 auto/.test(batteryMainRule) && !/margin-top:\s*auto/.test(batteryMainRule), "battery reading is centred by a flexible middle row rather than auto margins");
const batteryTileRule = rule(".pw-battery-tile");
ok(/min-height:\s*152px/.test(batteryTileRule) && /padding:\s*calc\(clamp\(8px, 8cqw, 11px\) \* var\(--halcyon-pad, 1\)\) calc\(clamp\(8px, 9cqw, 13px\) \* var\(--halcyon-pad, 1\)\)/.test(batteryTileRule), "battery tile minimum height and padding remain unchanged");
ok(/margin-top:\s*4px/.test(rule(".pw-battery-meter")), "battery meter keeps its original top spacing");
ok(/font-size:\s*clamp\(calc\(var\(--pw-fs-xl\) \* 1\.55\), 27cqw, calc\(var\(--pw-fs-xl\) \* 2\.25\)\)/.test(rule(".pw-battery-value")), "battery percentage typography is unchanged");
ok(/grid-template-columns:\s*repeat\(20, minmax\(0, 1fr\)\)/.test(rule(".pw-battery-segments")) && /aspect-ratio:\s*1 \/ 1/.test(rule(".pw-battery-segment")), "100-square meter geometry is unchanged");

// Battery-test tile removal and compact header pill.
ok(!sourceCode.includes("pw-test-result-tile") && !sourceCode.includes("pw-test-date") && !sourceCode.includes("refs.node.batteryTestDate") && !sourceCode.includes('_updateText("batteryTestDate"') && !embeddedCss.includes("pw-test-result-tile") && !embeddedCss.includes("pw-test-date"), "the full battery-test result tile and its DOM are removed while its result model remains intact");
ok(sourceCode.includes('createElement("button", "pw-pill pw-battery-health")') && /append\(topRow, connection, workStatus, batteryHealth\)/.test(sourceCode), "battery health pill lives in the header top row beside connection and work status");
ok(sourceCode.includes('this._registerRoleNode("battery_test_result", batteryHealth, batteryHealthText, true, null)'), "battery health pill keeps the logical battery_test_result role for configuration and more-info");
ok(/\.pw-battery-details-grid\[data-reserve-test-slot="true"\]::after\s*\{\s*content:\s*"";\s*min-width:\s*0;\s*\}/.test(embeddedCss), "a visible battery test reserved slot preserves the remaining voltage tiles' track widths and metric scaling");
ok(sourceCode.includes('setAttr(\n      refs.grids.battery,\n      "data-reserve-test-slot",\n      !batteryHealthHidden && batteryHealthSection === "battery" ? "true" : "false"\n    )'), "the reserved slot is disabled when the test tile was already hidden or moved out of the battery grid");
ok(/--pw-error-dot:\s*var\(--error-color,\s*var\(--halcyon-red,\s*#c62828\)\)/.test(embeddedCss), "failed battery test dot uses the standard error token with a local fallback");
ok(/\.pw-battery-health\[data-tone="ok"\] \.pw-pill-dot/.test(embeddedCss) && /\.pw-battery-health\[data-tone="danger"\] \.pw-pill-dot \{ background: var\(--pw-error-dot\); \}/.test(embeddedCss), "battery health dot is green for confirmed success and error-coloured for failure");
ok(/\.pw-battery-health \{ appearance: none; cursor: pointer; \}/.test(embeddedCss) && /\.pw-battery-health:disabled \{ cursor: default; \}/.test(embeddedCss), "battery health button adopts pill chrome without native button styling");
const compatibilityConfig = I.normalizeConfig({ tile_display_modes: { battery_test_result: "always_hide" }, sections: { battery: false } });
ok(I.TILE_IDS.includes("battery_test_result") && compatibilityConfig.tile_display_modes.battery_test_result === "always_hide" && compatibilityConfig.sections.battery === false && compatibilityConfig.tile_layout.some((entry) => entry.id === "battery_test_result"), "legacy battery_test_result visibility, section and layout configuration remains accepted");
ok(sourceCode.includes("const tileNode = refs.node[tile.ref || `${tile.id}Tile`];\n      if (!tileNode) continue;") && /toggleHidden\(\s*refs\.node\.batteryHealth,/.test(sourceCode), "configuration visibility still controls the pill while the logical tile has no grid node");

// Battery wave: CSS-only left-to-right phase, row stagger, smooth loop and reduced-motion support.
const batterySegmentRule = rule(".pw-battery-segment");
ok(/filter:\s*brightness\(0\.9\)/.test(batterySegmentRule) && /animation:\s*pw-battery-wave 3\.2s linear infinite/.test(batterySegmentRule), "battery squares use the calm linear CSS brightness wave");
ok(/--pw-wave-lift:\s*clamp\(1\.5px, 0\.7cqw, 3px\)/.test(batterySegmentRule) && /transform:\s*translateY\(0\)/.test(batterySegmentRule), "battery squares define a responsive vertical lift and rest transform");
ok(/animation-delay:\s*calc\(\(var\(--pw-wave-col, 0\) \* 0\.045s\) \+ \(var\(--pw-wave-row, 0\) \* 0\.16s\) - 3\.2s\)/.test(batterySegmentRule), "wave phase advances by column and staggers each row with negative delay for seamless start");
ok(embeddedCss.includes(".pw-battery-segment:nth-child(20n+1) { --pw-wave-col: 0; }") && embeddedCss.includes(".pw-battery-segment:nth-child(20n+20) { --pw-wave-col: 19; }"), "all 20 columns receive increasing wave phase offsets");
ok(/nth-child\(n\+21\):nth-child\(-n\+40\) \{ --pw-wave-row: 1; \}/.test(embeddedCss) && /nth-child\(n\+81\):nth-child\(-n\+100\) \{ --pw-wave-row: 4; \}/.test(embeddedCss), "all five rows participate with distinct time offsets");
const waveKeyframes = (embeddedCss.match(/@keyframes pw-battery-wave \{([\s\S]*?)\n\}/) || [])[1] || "";
ok(/0%, 38%, 62%, 100% \{ filter: brightness\(0\.9\); transform: translateY\(0\); \}/.test(waveKeyframes) && /50% \{ filter: brightness\(1\.08\); transform: translateY\(calc\(-1 \* var\(--pw-wave-lift\)\)\); \}/.test(waveKeyframes), "wave keyframes combine the brightness pulse with real vertical lift without new colours");
ok(/\.pw-battery-tile\[data-state="unavailable"\] \.pw-battery-segment \{ filter: none; transform: none; animation: none; \}/.test(embeddedCss), "unavailable battery data stays a static muted representation without movement");
const reducedMotionBlock = (embeddedCss.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/) || [])[1] || "";
ok(/\.pw-battery-segment \{ filter: none !important; transform: none !important; animation: none !important; \}/.test(reducedMotionBlock), "prefers-reduced-motion stops movement, filter and animation while restoring the original static colours");
ok(!/pw-battery-wave[\s\S]*?(?:#[0-9a-f]{3,8}|rgb\(|hsl\()/i.test(waveKeyframes), "wave keyframes introduce no new colours");

console.log(`OK PowerWalker UPS Card ${pkg.version}: ${assertions} functional assertions passed`);
