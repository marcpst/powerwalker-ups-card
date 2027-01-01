/* PowerWalker UPS Lovelace card — dependency-free, theme-adaptive custom element.
 * Current values come only from hass.states. The optional temperature chart reads
 * the temperature entity's Recorder history through Home Assistant's authenticated
 * hass.callWS("history/history_during_period"). No direct network/device I/O,
 * services, entities or writes; everything is read-only.
 */
"use strict";

const CARD_TYPE = "powerwalker-ups-card";
const CARD_VERSION = "3.3.4";
const UNKNOWN_VALUE = "—";
const OFFICIAL_MODEL = "PowerWalker VFI 1500 ICT IoT";
const COMMERCIAL_MODEL_NAMES = Object.freeze({ "RT 1.5K": OFFICIAL_MODEL });
const GAUGE_TICKS = 24;
const TEMP_HISTORY_LIMIT = 48;
const TEMP_BUCKET_MS = 5 * 60 * 1000;
const TEMP_HISTORY_WINDOW_MS = TEMP_HISTORY_LIMIT * TEMP_BUCKET_MS;
const TEMP_HISTORY_REFRESH_MS = 5 * 60 * 1000;
const BATTERY_TEST_DATE_ATTRS = Object.freeze(["last_test_date", "last_test", "test_date", "last_tested"]);

/* Tiny test DOMs may omit createTextNode; the real browser provides it. */
if (typeof document !== "undefined" && typeof document.createTextNode !== "function") {
  document.createTextNode = (text) => {
    const node = document.createElement("span");
    node.textContent = String(text);
    return node;
  };
}
const PHASES = ["r", "s", "t"];
const PHASE_FAMILIES = [
  "input_voltage",
  "output_voltage",
  "output_current",
  "output_real_power",
  "output_apparent_power",
  "output_load",
];
const WARNING_ROLES = [
  "warning_power_failure",
  "warning_low_battery",
  "warning_ups_failed",
  "warning_on_battery",
  "warning_battery_test_in_progress",
  "warning_bypass_active",
  "warning_communication_lost",
  "warning_going_shutdown",
  "warning_overtemperature",
  "warning_overload",
  "warning_epo_active",
  "warning_main_neutral_loss",
  "warning_main_phase_error",
  "warning_site_fault",
  "warning_bypass_abnormal",
  "warning_bypass_phase_error",
  "warning_battery_open",
  "warning_battery_overcharge",
  "warning_overload_warning",
  "warning_fan_lock",
  "warning_maintain_cover_open",
  "warning_charger_fault",
];

const SECTIONS = ["main", "electrical", "battery", "diagnostics"];

const SENSOR_SIMPLE_ROLES = {
  manufacturer: "manufacturer",
  model: "model",
  firmware: "firmware",
  serial_number: "serial_number",
  mode: "mode",
  topology: "topology",
  battery_level: "battery_level",
  battery_status: "battery_status",
  battery_test_result: "battery_test_result",
  battery_runtime: "battery_runtime",
  battery_voltage_positive: "battery_voltage_positive",
  battery_voltage_negative: "battery_voltage_negative",
  temperature: "temperature",
  input_frequency: "input_frequency",
  bypass_frequency: "bypass_frequency",
  bypass_voltage: "bypass_voltage",
  input_phases: "input_phases",
  output_phases: "output_phases",
  input_source: "input_source",
  bypass_phases: "bypass_phases",
  battery_cells: "battery_cells",
  abm_status: "abm_status",
  rated_apparent_power: "rated_apparent_power",
  rated_active_power: "rated_active_power",
  nominal_output_voltage: "nominal_output_voltage",
  nominal_output_frequency: "nominal_output_frequency",
  load_segment_count: "load_segment_count",
};
const BINARY_DIAGNOSTIC_ROLES = {
  load_segment_supported: "load_segment_supported",
};

function buildDefaultEntities() {
  const result = {};
  for (const [role, suffix] of Object.entries(SENSOR_SIMPLE_ROLES)) {
    result[role] = `sensor.powerwalker_ups_${suffix}`;
  }
  for (const [role, suffix] of Object.entries(BINARY_DIAGNOSTIC_ROLES)) {
    result[role] = `binary_sensor.powerwalker_ups_${suffix}`;
  }
  for (const family of PHASE_FAMILIES) {
    for (const phase of PHASES) {
      result[`${family}_${phase}`] = `sensor.powerwalker_ups_${family}_${phase}`;
    }
  }
  for (const role of WARNING_ROLES) {
    result[role] = `binary_sensor.powerwalker_ups_${role}`;
  }
  return Object.freeze(result);
}

const DEFAULT_ENTITIES = buildDefaultEntities();

const ROLE_GROUPS = [
  {
    key: "main",
    roles: ["mode", "topology", "battery_level", "battery_runtime", "model", "firmware"],
  },
  {
    key: "electrical",
    roles: PHASE_FAMILIES.flatMap((family) => PHASES.map((phase) => `${family}_${phase}`))
      .concat(["input_frequency", "bypass_frequency", "bypass_voltage", "temperature"]),
  },
  {
    key: "battery",
    roles: [
      "battery_status",
      "battery_test_result",
      "battery_voltage_positive",
      "battery_voltage_negative",
    ],
  },
  {
    key: "diagnostics",
    roles: [
      "manufacturer",
      "serial_number",
      "input_phases",
      "output_phases",
      "input_source",
      "bypass_phases",
      "battery_cells",
      "abm_status",
      "rated_apparent_power",
      "rated_active_power",
      "nominal_output_voltage",
      "nominal_output_frequency",
      "load_segment_count",
      "load_segment_supported",
    ],
  },
  { key: "warnings", roles: WARNING_ROLES },
];

/* Top-level tiles with independent presentation visibility. `section` is the
   existing DOM section; `group` is the user-facing editor category. */
const TILE_DEFINITIONS = Object.freeze([
  { id: "output_load_r", section: "main", group: "main", ref: "loadTile" },
  { id: "battery_level", section: "main", group: "main", ref: "batteryTile" },
  { id: "battery_runtime", section: "main", group: "main", ref: "runtimeTile", span: 2 },
  { id: "input_voltage_r", section: "electrical", group: "electrical" },
  { id: "output_voltage_r", section: "electrical", group: "electrical" },
  { id: "output_real_power_r", section: "electrical", group: "electrical" },
  { id: "output_apparent_power_r", section: "electrical", group: "electrical" },
  { id: "input_frequency", section: "electrical", group: "electrical" },
  { id: "bypass_frequency", section: "electrical", group: "electrical" },
  { id: "output_current_r", section: "electrical", group: "electrical" },
  { id: "bypass_voltage", section: "electrical", group: "electrical" },
  { id: "temperature", section: "electrical", group: "battery", ref: "tempTile", span: 2 },
  { id: "battery_test_result", section: "battery", group: "battery" },
  { id: "battery_voltage_positive", section: "battery", group: "battery" },
  { id: "battery_voltage_negative", section: "battery", group: "battery" },
]);
const TILE_IDS = Object.freeze(TILE_DEFINITIONS.map((definition) => definition.id));
const TILE_BY_ID = Object.freeze(Object.fromEntries(TILE_DEFINITIONS.map((definition) => [definition.id, definition])));
const VISIBILITY_GROUPS = Object.freeze(["main", "electrical", "battery", "diagnostics"]);


/* Tiles keep their default section for migration and styling defaults, while a
   persisted tile_layout owns the actual assigned section, position and visibility.
   Diagnostics is a terminal report, not a tile-bearing section. */
const TILE_SECTIONS = Object.freeze(["main", "electrical", "battery"]);
const LAYOUT_GROUPS = Object.freeze(
  TILE_SECTIONS.map((key) => Object.freeze({
    key,
    ids: Object.freeze(TILE_DEFINITIONS.filter((definition) => definition.section === key).map((definition) => definition.id)),
  }))
);
const DEFAULT_TILE_ORDER = Object.freeze(LAYOUT_GROUPS.flatMap((group) => group.ids));
const DEFAULT_TILE_LAYOUT = Object.freeze(LAYOUT_GROUPS.flatMap((group) => (
  group.ids.map((id, position) => Object.freeze({ id, section: group.key, position, visible: true }))
)));

/* Per-tile presentation modes are persisted separately from the completed 2.3/2.4
   placement model. Auto hides only a parameter with reliable unsupported evidence. */
const DISPLAY_MODES = Object.freeze(["auto", "always_show", "always_hide"]);
const SUPPORTED_PARAMETER_ATTRIBUTES = Object.freeze(["powerwalker_ups_parameter_supported", "powerwalker_ups_supported"]);
const CONFIRMED_UNSUPPORTED_ROLES = Object.freeze({
  battery_voltage_negative: Object.freeze({
    register: "0x00AB",
    rawValue: "0xFFFF",
    evidence: "powerwalker_ups_invalid_register",
  }),
});

function tileSpan(tileId) {
  return TILE_BY_ID[tileId] && TILE_BY_ID[tileId].span === 2 ? 2 : 1;
}

/* 2.3-compatible normalization used only to migrate legacy tile_order arrays.
   Legacy orders had no section assignments and were scoped to the default groups. */
function normalizeTileOrder(rawOrder) {
  const requested = Array.isArray(rawOrder) ? rawOrder : [];
  const result = [];
  for (const group of LAYOUT_GROUPS) {
    const allowed = new Set(group.ids);
    const seen = new Set();
    const candidate = [];
    for (const id of requested) {
      if (typeof id === "string" && allowed.has(id) && !seen.has(id)) {
        seen.add(id);
        candidate.push(id);
      }
    }
    for (const id of group.ids) if (!seen.has(id)) candidate.push(id);
    const pending = [];
    for (const id of candidate) {
      if (tileSpan(id) === 2) {
        result.push(id);
      } else {
        pending.push(id);
        if (pending.length === 2) {
          result.push(pending.shift(), pending.shift());
        }
      }
    }
    result.push(...pending);
  }
  return result;
}

function layoutRows(ids) {
  const rows = [];
  let current = [];
  for (const id of ids) {
    if (tileSpan(id) === 2) {
      if (current.length) {
        rows.push(current);
        current = [];
      }
      rows.push([id]);
    } else {
      current.push(id);
      if (current.length === 2) {
        rows.push(current);
        current = [];
      }
    }
  }
  if (current.length) rows.push(current);
  return rows;
}

function replaceGroupOrder(order, groupKey, groupIds) {
  return LAYOUT_GROUPS.flatMap((group) => (
    group.key === groupKey ? groupIds : order.filter((id) => group.ids.includes(id))
  ));
}

function moveIdInRows(ids, tileId, direction) {
  if (!["up", "down"].includes(direction)) return null;
  const rows = layoutRows(ids);
  const rowIndex = rows.findIndex((row) => row.includes(tileId));
  if (rowIndex < 0) return null;
  const wide = tileSpan(tileId) === 2;
  if (wide) {
    const other = rowIndex + (direction === "up" ? -1 : 1);
    if (other < 0 || other >= rows.length) return null;
    [rows[rowIndex], rows[other]] = [rows[other], rows[rowIndex]];
  } else {
    const row = rows[rowIndex];
    const position = row.indexOf(tileId);
    if (direction === "up" && position > 0) {
      row[position] = row[position - 1];
      row[position - 1] = tileId;
    } else if (direction === "down" && position < row.length - 1) {
      row[position] = row[position + 1];
      row[position + 1] = tileId;
    } else {
      const otherIndex = rowIndex + (direction === "up" ? -1 : 1);
      if (otherIndex < 0 || otherIndex >= rows.length) return null;
      const otherRow = rows[otherIndex];
      if (tileSpan(otherRow[0]) === 2) {
        [rows[rowIndex], rows[otherIndex]] = [rows[otherIndex], rows[rowIndex]];
      } else if (direction === "up") {
        const other = otherRow[otherRow.length - 1];
        otherRow[otherRow.length - 1] = tileId;
        row[0] = other;
      } else {
        const other = otherRow[0];
        otherRow[0] = tileId;
        row[row.length - 1] = other;
      }
    }
  }
  return rows.flat();
}

/* Legacy 2.3 helper retained for migration tests and deterministic default-group movement. */
function moveTileInOrder(order, tileId, direction) {
  if (!TILE_BY_ID[tileId] || !["up", "down"].includes(direction)) return null;
  const groupKey = TILE_BY_ID[tileId].section;
  const ids = order.filter((id) => TILE_BY_ID[id] && TILE_BY_ID[id].section === groupKey);
  const moved = moveIdInRows(ids, tileId, direction);
  return moved ? replaceGroupOrder(order, groupKey, moved) : null;
}

/* Legacy swap is kept as a pure compatibility helper; the layout editor now moves
   tiles by insertion so a cross-section drop does not evict the target tile. */
function swapTilesForDrop(order, draggedId, targetId) {
  if (!TILE_BY_ID[draggedId] || !TILE_BY_ID[targetId] || draggedId === targetId) return null;
  const groupKey = TILE_BY_ID[draggedId].section;
  if (TILE_BY_ID[targetId].section !== groupKey) return null;
  const rows = layoutRows(order.filter((id) => TILE_BY_ID[id] && TILE_BY_ID[id].section === groupKey));
  const fromRow = rows.findIndex((row) => row.includes(draggedId));
  const toRow = rows.findIndex((row) => row.includes(targetId));
  if (fromRow < 0 || toRow < 0) return null;
  if (fromRow === toRow) {
    const row = rows[fromRow];
    const from = row.indexOf(draggedId);
    const to = row.indexOf(targetId);
    row[from] = targetId;
    row[to] = draggedId;
  } else if (tileSpan(draggedId) === 2 || tileSpan(targetId) === 2) {
    [rows[fromRow], rows[toRow]] = [rows[toRow], rows[fromRow]];
  } else {
    rows[fromRow][rows[fromRow].indexOf(draggedId)] = targetId;
    rows[toRow][rows[toRow].indexOf(targetId)] = draggedId;
  }
  return replaceGroupOrder(order, groupKey, rows.flat());
}

function layoutIdsBySection(layout) {
  const sections = Object.fromEntries(TILE_SECTIONS.map((section) => [section, []]));
  for (const record of Array.isArray(layout) ? layout : []) {
    if (!record || !TILE_BY_ID[record.id] || !TILE_SECTIONS.includes(record.section)) continue;
    if (sections[record.section].includes(record.id)) continue;
    sections[record.section].push(record.id);
  }
  return sections;
}

function buildTileLayout(sections, visibleById) {
  const layout = [];
  for (const section of TILE_SECTIONS) {
    for (const [position, id] of sections[section].entries()) {
      layout.push({ id, section, position, visible: visibleById[id] !== false });
    }
  }
  return layout;
}

function visibleMapFromLayout(layout) {
  return Object.fromEntries((Array.isArray(layout) ? layout : []).map((record) => [record.id, record.visible !== false]));
}

/* Canonical persisted model: one record per real tile with unique id, assigned
   section, zero-based position in that section and visibility. A 2.3 tile_order
   without tile_layout migrates into its old default sections, order and visibility.
   A partial or malformed new layout is completed with missing tiles in defaults. */
function normalizeTileLayout(rawLayout, rawOrder, rawTiles) {
  const legacyTiles = rawTiles && typeof rawTiles === "object" && !Array.isArray(rawTiles) ? rawTiles : null;
  const recordVisible = new Map();
  const sections = Object.fromEntries(TILE_SECTIONS.map((section) => [section, []]));
  if (Array.isArray(rawLayout)) {
    const chosen = new Map();
    rawLayout.forEach((record, index) => {
      if (!record || typeof record !== "object" || Array.isArray(record)) return;
      const id = record.id;
      if (typeof id !== "string" || !TILE_BY_ID[id] || !TILE_SECTIONS.includes(record.section) || chosen.has(id)) return;
      if (typeof record.visible === "boolean") recordVisible.set(id, record.visible);
      const position = Number.isInteger(record.position) && record.position >= 0 ? record.position : Number.MAX_SAFE_INTEGER;
      chosen.set(id, { id, section: record.section, position, index });
    });
    for (const section of TILE_SECTIONS) {
      sections[section] = Array.from(chosen.values())
        .filter((record) => record.section === section)
        .sort((left, right) => left.position - right.position || left.index - right.index)
        .map((record) => record.id);
    }
  } else {
    for (const id of normalizeTileOrder(rawOrder)) sections[TILE_BY_ID[id].section].push(id);
  }
  const assigned = new Set(Object.values(sections).flat());
  for (const id of TILE_IDS) {
    if (!assigned.has(id)) sections[TILE_BY_ID[id].section].push(id);
  }
  const visibility = {};
  for (const id of TILE_IDS) {
    if (legacyTiles && legacyTiles[id] === false) visibility[id] = false;
    else if (legacyTiles && legacyTiles[id] === true) visibility[id] = true;
    else if (recordVisible.has(id)) visibility[id] = recordVisible.get(id);
    else visibility[id] = true;
  }
  return buildTileLayout(sections, visibility);
}

function tileLayoutMap(layout) {
  return Object.fromEntries((Array.isArray(layout) ? layout : []).map((record) => [record.id, record]));
}

/* Arrow navigation uses the complete reading order across sections. Within a
   section it keeps the established row-aware behavior; crossing a section edge
   transfers the tile to the adjacent section without changing its visibility. */
function moveTileInLayout(layout, tileId, direction) {
  const map = tileLayoutMap(layout);
  const source = map[tileId];
  if (!source || !["up", "down"].includes(direction)) return null;
  const sections = layoutIdsBySection(layout);
  const index = TILE_SECTIONS.indexOf(source.section);
  const moved = moveIdInRows(sections[source.section], tileId, direction);
  if (moved) {
    sections[source.section] = moved;
    return buildTileLayout(sections, visibleMapFromLayout(layout));
  }
  const otherIndex = index + (direction === "up" ? -1 : 1);
  if (otherIndex < 0 || otherIndex >= TILE_SECTIONS.length) return null;
  sections[source.section] = sections[source.section].filter((id) => id !== tileId);
  if (direction === "up") sections[TILE_SECTIONS[otherIndex]].push(tileId);
  else sections[TILE_SECTIONS[otherIndex]].unshift(tileId);
  return buildTileLayout(sections, visibleMapFromLayout(layout));
}

/* Cross-section drag/drop inserts the dragged tile before/after a target tile or
   appends it to a section zone. The source is removed first, so a target is never
   evicted from its section and every tile still owns one section and position. */
function moveTileForDrop(layout, draggedId, targetId, options = {}) {
  const map = tileLayoutMap(layout);
  const source = map[draggedId];
  if (!source) return null;
  const sections = layoutIdsBySection(layout);
  const visible = visibleMapFromLayout(layout);
  const target = targetId ? map[targetId] : null;
  let destinationSection = "";
  let targetIndex = -1;
  if (targetId) {
    if (!target || targetId === draggedId) return null;
    destinationSection = target.section;
  } else {
    destinationSection = options.section;
    if (!TILE_SECTIONS.includes(destinationSection)) return null;
  }
  sections[source.section] = sections[source.section].filter((id) => id !== draggedId);
  if (targetId) targetIndex = sections[destinationSection].indexOf(targetId);
  if (targetId && targetIndex < 0) return null;
  const insertAt = targetId
    ? targetIndex + (options.placement === "after" ? 1 : 0)
    : sections[destinationSection].length;
  sections[destinationSection].splice(insertAt, 0, draggedId);
  const next = buildTileLayout(sections, visible);
  return JSON.stringify(next) === JSON.stringify(layout) ? null : next;
}

/* Manual entity inputs remain complete but live behind Advanced. Warnings are
   status information, so they belong to status/identification in this view. */
const MAPPING_GROUPS = Object.freeze([
  { key: "main", roles: Object.freeze([...ROLE_GROUPS.find((group) => group.key === "main").roles, ...WARNING_ROLES]) },
  { key: "electrical", roles: Object.freeze(ROLE_GROUPS.find((group) => group.key === "electrical").roles.filter((role) => role !== "temperature")) },
  { key: "battery", roles: Object.freeze([...ROLE_GROUPS.find((group) => group.key === "battery").roles, "temperature"]) },
  { key: "diagnostics", roles: Object.freeze([...ROLE_GROUPS.find((group) => group.key === "diagnostics").roles]) },
]);

/* Single translation table. Every key carries both Polish and English. */
const STRINGS = {
  cardTitle: { pl: "PowerWalker UPS", en: "PowerWalker UPS" },
  "action.run_battery_test": { pl: "Uruchom test baterii", en: "Run battery test" },
  "section.main": { pl: "Status główny", en: "Main status" },
  "section.electrical": { pl: "Parametry elektryczne", en: "Electrical parameters" },
  "section.battery": { pl: "Szczegóły baterii", en: "Battery details" },
  "section.diagnostics": { pl: "Diagnostyka", en: "Diagnostics" },
  "label.manufacturer": { pl: "Producent", en: "Manufacturer" },
  "label.model": { pl: "Model (Modbus)", en: "Model (Modbus)" },
  "label.model_modbus": { pl: "Model (Modbus)", en: "Modbus model" },
  "label.firmware": { pl: "Firmware", en: "Firmware" },
  "label.serial_number": { pl: "Numer seryjny", en: "Serial number" },
  "label.mode": { pl: "Tryb pracy", en: "Operating mode" },
  "label.topology": { pl: "Typ UPS (rejestr)", en: "UPS type (register)" },
  "label.battery_level": { pl: "Poziom baterii", en: "Battery level" },
  "label.battery_short": { pl: "Bateria", en: "Battery" },
  "label.battery_status": { pl: "Stan baterii", en: "Battery status" },
  "label.battery_test_result": { pl: "Wynik testu baterii", en: "Battery test result" },
  "label.battery_test_result_tile": { pl: "Test baterii", en: "Battery test" },
  "label.battery_runtime": { pl: "Czas podtrzymania", en: "Runtime" },
  "label.battery_voltage_positive": { pl: "Napięcie baterii (+)", en: "Battery voltage +" },
  "label.battery_voltage_negative": { pl: "Napięcie baterii (−)", en: "Battery voltage −" },
  "label.temperature": { pl: "Temperatura UPS", en: "UPS temperature" },
  "label.input_frequency": { pl: "Częstotliwość wejściowa", en: "Input frequency" },
  "label.bypass_frequency": { pl: "Częstotliwość bypass", en: "Bypass frequency" },
  "label.bypass_voltage": { pl: "Napięcie bypass", en: "Bypass voltage" },
  "label.input_voltage": { pl: "Napięcie wejściowe", en: "Input voltage" },
  "label.output_voltage": { pl: "Napięcie wyjściowe", en: "Output voltage" },
  "label.output_current": { pl: "Prąd wyjściowy", en: "Output current" },
  "label.output_real_power": { pl: "Moc czynna", en: "Real power" },
  "label.output_apparent_power": { pl: "Moc pozorna", en: "Apparent power" },
  "label.output_load": { pl: "Obciążenie", en: "Load" },
  "label.fan": { pl: "Wentylator", en: "Fan" },
  "label.charger": { pl: "Ładowarka", en: "Charger" },
  "label.active_warnings": { pl: "Aktywne ostrzeżenia", en: "Active warnings" },
  "label.connection": { pl: "Połączenie", en: "Connection" },
  "label.communication": { pl: "Stan komunikacji", en: "Communication status" },
  "label.phase_count": { pl: "Liczba faz", en: "Phase count" },
  "label.input_phases": { pl: "Fazy wejściowe", en: "Input phases" },
  "label.output_phases": { pl: "Fazy wyjściowe", en: "Output phases" },
  "label.input_source": { pl: "Źródło wejścia", en: "Input source" },
  "label.bypass_phases": { pl: "Fazy bypass", en: "Bypass phases" },
  "label.battery_cells": { pl: "Ogniwa baterii", en: "Battery cells" },
  "label.abm_status": { pl: "Status ABM", en: "ABM status" },
  "label.rated_apparent_power": { pl: "Moc znamionowa pozorna", en: "Rated apparent power" },
  "label.rated_active_power": { pl: "Moc znamionowa czynna", en: "Rated active power" },
  "label.nominal_output_voltage": { pl: "Nominalne napięcie wyjściowe", en: "Nominal output voltage" },
  "label.nominal_output_frequency": { pl: "Nominalna częstotliwość wyjściowa", en: "Nominal output frequency" },
  "label.load_segment_count": { pl: "Segmenty obciążenia", en: "Load segments" },
  "label.load_segment_supported": { pl: "Segmentacja obciążenia", en: "Load segmentation" },
  "label.input_voltage_r": { pl: "Napięcie wejściowe R", en: "Input voltage R" },
  "label.input_voltage_s": { pl: "Napięcie wejściowe S", en: "Input voltage S" },
  "label.input_voltage_t": { pl: "Napięcie wejściowe T", en: "Input voltage T" },
  "label.output_voltage_r": { pl: "Napięcie wyjściowe R", en: "Output voltage R" },
  "label.output_voltage_s": { pl: "Napięcie wyjściowe S", en: "Output voltage S" },
  "label.output_voltage_t": { pl: "Napięcie wyjściowe T", en: "Output voltage T" },
  "label.output_current_r": { pl: "Prąd wyjściowy R", en: "Output current R" },
  "label.output_current_s": { pl: "Prąd wyjściowy S", en: "Output current S" },
  "label.output_current_t": { pl: "Prąd wyjściowy T", en: "Output current T" },
  "label.output_real_power_r": { pl: "Moc czynna R", en: "Real power R" },
  "label.output_real_power_s": { pl: "Moc czynna S", en: "Real power S" },
  "label.output_real_power_t": { pl: "Moc czynna T", en: "Real power T" },
  "label.output_apparent_power_r": { pl: "Moc pozorna R", en: "Apparent power R" },
  "label.output_apparent_power_s": { pl: "Moc pozorna S", en: "Apparent power S" },
  "label.output_apparent_power_t": { pl: "Moc pozorna T", en: "Apparent power T" },
  "label.output_load_r": { pl: "Obciążenie R", en: "Load R" },
  "label.output_load_s": { pl: "Obciążenie S", en: "Load S" },
  "label.output_load_t": { pl: "Obciążenie T", en: "Load T" },
  "label.warning_power_failure": { pl: "Zanik zasilania sieciowego", en: "Utility power failure" },
  "label.warning_low_battery": { pl: "Niski poziom baterii", en: "Low battery" },
  "label.warning_ups_failed": { pl: "Awaria UPS", en: "UPS failed" },
  "label.warning_on_battery": { pl: "Praca na baterii", en: "On battery" },
  "label.warning_battery_test_in_progress": { pl: "Trwa test baterii", en: "Battery test in progress" },
  "label.warning_bypass_active": { pl: "Bypass aktywny", en: "Bypass active" },
  "label.warning_communication_lost": { pl: "Utrata komunikacji", en: "Communication lost" },
  "label.warning_going_shutdown": { pl: "Planowane wyłączenie", en: "Going shutdown" },
  "label.warning_overtemperature": { pl: "Przegrzanie", en: "Overtemperature" },
  "label.warning_overload": { pl: "Przeciążenie", en: "Overload" },
  "label.warning_epo_active": { pl: "EPO aktywne", en: "EPO active" },
  "label.warning_main_neutral_loss": { pl: "Utrata neutralnego Main 1", en: "Main neutral loss" },
  "label.warning_main_phase_error": { pl: "Błąd fazy Main 1", en: "Main phase error" },
  "label.warning_site_fault": { pl: "Błąd instalacji", en: "Site fault" },
  "label.warning_bypass_abnormal": { pl: "Nieprawidłowy bypass", en: "Bypass abnormal" },
  "label.warning_bypass_phase_error": { pl: "Błąd fazy bypass", en: "Bypass phase error" },
  "label.warning_battery_open": { pl: "Bateria otwarta", en: "Battery open" },
  "label.warning_battery_overcharge": { pl: "Przeładowanie baterii", en: "Battery overcharge" },
  "label.warning_overload_warning": { pl: "Ostrzeżenie o przeciążeniu", en: "Overload warning" },
  "label.warning_fan_lock": { pl: "Zablokowany wentylator", en: "Fan lock" },
  "label.warning_maintain_cover_open": { pl: "Otwarta pokrywa serwisowa", en: "Main cover open" },
  "label.warning_charger_fault": { pl: "Awaria ładowarki", en: "Charger fault" },
  "subtitle.firmware": { pl: "FW {value}", en: "FW {value}" },
  "status.hero_label": { pl: "Stan pracy", en: "Operating state" },
  "status.comm_error": { pl: "Brak komunikacji", en: "Communication lost" },
  "status.unavailable": { pl: "Dane niedostępne", en: "Data unavailable" },
  "status.unknown": { pl: "Brak danych", en: "No data" },
  "status.mode_line": { pl: "Praca z sieci", en: "On mains" },
  "status.mode_battery": { pl: "Praca z baterii", en: "On battery" },
  "status.mode_bypass": { pl: "Bypass", en: "Bypass" },
  "status.mode_battery_test": { pl: "Test baterii", en: "Battery test" },
  "hero.mode": { pl: "Tryb pracy: {value}", en: "Operating mode: {value}" },
  "test.last_date": { pl: "Ostatni test: {date}", en: "Last test: {date}" },
  "conn.connected": { pl: "Połączono", en: "Connected" },
  "conn.lost": { pl: "Rozłączono", en: "Disconnected" },
  "conn.unknown": { pl: "Brak danych", en: "No data" },
  "comm.title": { pl: "Brak komunikacji z UPS", en: "Lost communication with UPS" },
  "comm.body": {
    pl: "Encje integracji są niedostępne. Sprawdź połączenie Modbus TCP.",
    en: "Integration entities are unavailable. Check the Modbus TCP connection.",
  },
  "setup.title": { pl: "Brak encji UPS", en: "No UPS entities" },
  "setup.body": {
    pl: "Skonfiguruj integrację powerwalker_ups lub przypisz encje ręcznie w edytorze karty.",
    en: "Set up the powerwalker_ups integration or assign entities manually in the card editor.",
  },
  "warnings.none": { pl: "Brak aktywnych ostrzeżeń", en: "No active warnings" },
  "warnings.unavailable": { pl: "Brak danych o ostrzeżeniach", en: "Warning data unavailable" },
  "warnings.active_count": { pl: "Aktywne: {count}", en: "Active: {count}" },
  "voltage.shared_scale": { pl: "wspólna skala", en: "shared scale" },
  "voltage.delta": { pl: "Różnica napięć", en: "Voltage difference" },
  "phases.title": { pl: "Podział fazowy", en: "Phase breakdown" },
  "advanced.title": { pl: "Pozostałe parametry techniczne", en: "Additional technical parameters" },
  "binary.supported": { pl: "Obsługiwana", en: "Supported" },
  "binary.not_supported": { pl: "Nieobsługiwana", en: "Not supported" },
  "fan.ok": { pl: "OK", en: "OK" },
  "fan.fault": { pl: "Błąd wentylatora", en: "Fan fault" },
  "charger.ok": { pl: "OK", en: "OK" },
  "charger.fault": { pl: "Błąd ładowarki", en: "Charger fault" },
  "status.ok": { pl: "OK", en: "OK" },
  "status.fault": { pl: "Błąd", en: "Fault" },
  "duration.h": { pl: "godz.", en: "h" },
  "duration.min": { pl: "min", en: "min" },
  "duration.s": { pl: "s", en: "s" },
  "runtime.h": { pl: "h", en: "h" },
  "runtime.min": { pl: "min", en: "min" },
  "runtime.s": { pl: "s", en: "s" },
  "phase.r": { pl: "Faza R", en: "Phase R" },
  "phase.s": { pl: "Faza S", en: "Phase S" },
  "phase.t": { pl: "Faza T", en: "Phase T" },
  "aria.battery": { pl: "Poziom baterii: {value}", en: "Battery level: {value}" },
  "aria.load": { pl: "Obciążenie: {value}", en: "Load: {value}" },
  "aria.open": { pl: "Otwórz szczegóły: {label}", en: "Open details: {label}" },
  "mode.power_on": { pl: "Włączanie", en: "Power-on" },
  "mode.stand_by": { pl: "Czuwanie", en: "Stand-by" },
  "mode.bypass": { pl: "Bypass", en: "Bypass" },
  "mode.line": { pl: "Sieć", en: "Mains" },
  "mode.battery": { pl: "Bateria", en: "Battery" },
  "mode.battery_test": { pl: "Test baterii", en: "Battery test" },
  "mode.reserve": { pl: "Rezerwa", en: "Reserve" },
  "mode.converter": { pl: "Konwerter", en: "Converter" },
  "mode.eco": { pl: "ECO", en: "ECO" },
  "mode.shutdown": { pl: "Wyłączanie", en: "Shutdown" },
  "mode.on_booster": { pl: "On-booster", en: "On-booster" },
  "mode.on_reducer": { pl: "On-reducer", en: "On-reducer" },
  "mode.other": { pl: "Inny", en: "Other" },
  "topology.online": { pl: "Online", en: "Online" },
  "topology.offline": { pl: "Offline", en: "Offline" },
  "battery_status.reserve": { pl: "Rezerwa", en: "Reserve" },
  "battery_status.normal": { pl: "Normalny", en: "Normal" },
  "battery_status.low": { pl: "Niski", en: "Low" },
  "battery_status.depleted": { pl: "Wyczerpana", en: "Depleted" },
  "battery_status.discharging": { pl: "Rozładowywanie", en: "Discharging" },
  "battery_status.failure": { pl: "Awaria", en: "Failure" },
  "battery_test_result.idle": { pl: "Bezczynny", en: "Idle" },
  "battery_test_result.processing": { pl: "W trakcie", en: "Processing" },
  "battery_test_result.no_failure": { pl: "Brak błędów", en: "No failure" },
  "battery_test_result.failure_or_warning": { pl: "Błąd lub ostrzeżenie", en: "Failure or warning" },
  "battery_test_result.reserve": { pl: "Rezerwa", en: "Reserve" },
  "battery_test_result.test_cancel": { pl: "Test anulowany", en: "Test cancelled" },
  "battery_health.ok": { pl: "Bateria OK", en: "Battery OK" },
  "battery_health.danger": { pl: "Bateria: błąd", en: "Battery fault" },
  "battery_health.unavailable": { pl: "Bateria: brak danych", en: "Battery: no data" },
  "battery_health.status": { pl: "Bateria: {status}", en: "Battery: {status}" },
  "abm_status.charge": { pl: "Ładowanie", en: "Charge" },
  "abm_status.float": { pl: "Podtrzymanie", en: "Float" },
  "abm_status.rest": { pl: "Spoczynek", en: "Rest" },
  "abm_status.discharge": { pl: "Rozładowanie", en: "Discharge" },
  "abm_status.disable": { pl: "Wyłączony", en: "Disabled" },
  "section.warnings": { pl: "Ostrzeżenia", en: "Warnings" },
  "power.title": { pl: "Moc wyjściowa", en: "Output power" },
  "label.official_model": { pl: "Model handlowy", en: "Commercial model" },
  "label.frequency": { pl: "Częstotliwość", en: "Frequency" },
  "label.frequency_input_short": { pl: "Wejściowa", en: "Input" },
  "label.frequency_bypass_short": { pl: "Bypass", en: "Bypass" },
  "electrical.aux": { pl: "Pomiary pomocnicze", en: "Auxiliary measurements" },
  "diag.group_device": { pl: "Informacje o urządzeniu", en: "Device information" },
  "diag.group_nominal": { pl: "Parametry nominalne i konfiguracja", en: "Nominal parameters and configuration" },
  "diag.group_technical": { pl: "Surowe dane i informacje techniczne", en: "Raw data and technical information" },
  "diag.report_label": { pl: "Raport diagnostyczny UPS", en: "UPS diagnostic report" },
  "diag.value_unavailable": { pl: "niedostępne", en: "unavailable" },
  "diag.value_missing": { pl: "brak encji", en: "entity missing" },
  "diag.value_unknown": { pl: "brak danych", en: "no data" },
  "diag.value_invalid": { pl: "nieprawidłowa wartość", en: "invalid value" },
  "status.desc_line": { pl: "Zasilanie z sieci energetycznej", en: "Powered from utility mains" },
  "status.desc_battery": { pl: "Zasilanie z akumulatora", en: "Powered from battery" },
  "status.desc_bypass": { pl: "Obciążenie zasilane przez bypass", en: "Load powered through bypass" },
  "status.desc_battery_test": { pl: "Trwa test akumulatora", en: "Battery test in progress" },
  "status.desc_comm_error": { pl: "Brak danych z urządzenia", en: "No data from device" },
  "status.desc_unavailable": { pl: "Stan pracy jest niedostępny", en: "Operating state is unavailable" },
  "status.desc_unknown": { pl: "Stan pracy nieznany", en: "Operating state unknown" },
  "status.desc_other": { pl: "Inny stan pracy", en: "Other operating state" },
  "battery_desc.normal": { pl: "Bateria w stanie normalnym", en: "Battery normal" },
  "battery_desc.reserve": { pl: "Bateria w rezerwie", en: "Battery in reserve" },
  "battery_desc.discharging": { pl: "Bateria się rozładowuje", en: "Battery discharging" },
  "battery_desc.low": { pl: "Niski poziom baterii", en: "Low battery" },
  "battery_desc.depleted": { pl: "Bateria wyczerpana", en: "Battery depleted" },
  "battery_desc.failure": { pl: "Awaria baterii", en: "Battery failure" },
  "battery_desc.unavailable": { pl: "Poziom baterii niedostępny", en: "Battery level unavailable" },
  "battery_desc.low_warning": { pl: "Ostrzeżenie o niskim poziomie baterii", en: "Low battery warning" },
  "overall.problems": { pl: "Wykryto problemy: {count}", en: "Problems detected: {count}" },
  "overall.problems_helper": { pl: "Wybierz, aby zobaczyć szczegóły ostrzeżeń.", en: "Select to view warning details." },
  "overall.info": { pl: "Aktywne komunikaty: {count}", en: "Active notices: {count}" },
  "overall.info_helper": { pl: "Wybierz, aby zobaczyć szczegóły.", en: "Select to view details." },
  "overall.partial": { pl: "Dane częściowe", en: "Partial data" },
  "overall.partial_helper": { pl: "Niektóre istotne dane są niedostępne — stan nie został w pełni potwierdzony.", en: "Some essential data is unavailable — status cannot be fully confirmed." },
  "overall.comm_error": { pl: "Nie można ocenić stanu UPS", en: "Unable to assess UPS status" },
  "overall.comm_error_helper": { pl: "Brak komunikacji z urządzeniem — stan jest nieznany.", en: "No communication with the device — status is unknown." },
  "overall.action": { pl: "Pokaż ostrzeżenia", en: "Show warnings" },
  "overall.battery_problem_helper": { pl: "Sprawdź szczegóły baterii i aktywne ostrzeżenia.", en: "Check battery details and active warnings." },
  "editor.title": { pl: "Edytor karty PowerWalker UPS", en: "PowerWalker UPS card editor" },
  "editor.basic_title": { pl: "Podstawowe", en: "Basics" },
  "editor.name": { pl: "Nazwa karty", en: "Card title" },
  "editor.device": { pl: "Urządzenie UPS", en: "UPS device" },
  "editor.device_auto": { pl: "Automatycznie (pierwszy wykryty UPS)", en: "Automatic (first detected UPS)" },
  "editor.device_hint": {
    pl: "Karta automatycznie wykrywa urządzenia własnej integracji powerwalker_ups. Przy wielu UPS wybierz właściwe urządzenie.",
    en: "The card detects devices from its own powerwalker_ups integration. With multiple UPS units, select the right device.",
  },
  "editor.device_missing": { pl: "Wybrane urządzenie nie jest już wykrywane", en: "Selected device is no longer detected" },
  "editor.visibility_title": { pl: "Widoczność kafelków", en: "Tile visibility" },
  "editor.visibility_hint": {
    pl: "Dla każdego kafelka wybierz „Sposób wyświetlania”. Automatycznie ukrywa tylko parametry potwierdzone jako nieobsługiwane, chwilowa niedostępność pozostaje widoczna. Zmiana dotyczy wyłącznie prezentacji — nie wpływa na integrację, odczyty ani historię Recorder.",
    en: "Choose a display mode for every tile. Automatic hides only parameters confirmed as unsupported; transient unavailability stays visible. This changes presentation only — it does not affect the integration, readings or Recorder history.",
  },
  "editor.display_mode": { pl: "Sposób wyświetlania", en: "Display mode" },
  "editor.display_mode_auto": { pl: "Automatycznie", en: "Automatic" },
  "editor.display_mode_always_show": { pl: "Zawsze pokazuj", en: "Always show" },
  "editor.display_mode_always_hide": { pl: "Zawsze ukrywaj", en: "Always hide" },
  "editor.display_mode_hint": {
    pl: "Automatycznie ukrywa tylko parametry potwierdzone jako nieobsługiwane. Chwilowy brak danych pozostaje widoczny. Zawsze pokazuj wyświetla „Niedostępne”, a Zawsze ukrywaj ukrywa kafelek niezależnie od odczytu.",
    en: "Automatic hides only parameters confirmed as unsupported. A transient lack of data stays visible. Always show displays “Unavailable”, and Always hide hides the tile regardless of readings.",
  },
  "display.unavailable_label": { pl: "Niedostępne", en: "Unavailable" },
  "editor.order_hidden_auto": { pl: "Ukryty automatycznie", en: "Hidden automatically" },
  "editor.show_section": { pl: "Pokazuj całą sekcję", en: "Show whole section" },
  "editor.show_diagnostics": { pl: "Pokazuj diagnostykę", en: "Show diagnostics" },
  "editor.order_title": { pl: "Układ kafelków", en: "Tile layout" },
  "editor.order_hint": {
    pl: "Przeciągnij uchwyt na wybrany wiersz albo na koniec dowolnej sekcji. Strzałki zmieniają kolejność, a na granicy przenoszą kafelek do sąsiedniej sekcji. Kafelki pełnowymiarowe zajmują cały wiersz, a ukryte zachowują miejsce i przypisanie. Zmiana układu nie modyfikuje mapowania encji.",
    en: "Drag the handle onto a row or onto the end of any section. Arrows change order and, at a section edge, move the tile to the adjacent section. Full-width tiles occupy a whole row, and hidden tiles keep their place and assignment. Changing the layout does not change entity mapping.",
  },
  "editor.order_reset": { pl: "Przywróć domyślny układ", en: "Restore default layout" },
  "editor.order_reset_done": {
    pl: "Przywrócono domyślny układ kafelków.",
    en: "Default tile layout restored.",
  },
  "editor.order_dropzone": { pl: "Upuść tutaj: koniec sekcji", en: "Drop here: end of section" },
  "editor.order_group_main": { pl: "Układ główny", en: "Main layout" },
  "editor.order_group_electrical": { pl: "Sekcja elektryczna", en: "Electrical section" },
  "editor.order_group_battery": { pl: "Sekcja baterii", en: "Battery section" },
  "editor.order_hidden": { pl: "Ukryty", en: "Hidden" },
  "editor.order_drag": { pl: "Przeciągnij, aby zmienić kolejność: {label}", en: "Drag to reorder: {label}" },
  "editor.order_up": { pl: "Przenieś wyżej: {label}", en: "Move up: {label}" },
  "editor.order_down": { pl: "Przenieś niżej: {label}", en: "Move down: {label}" },
  "editor.order_position": {
    pl: "{label}: {section}, pozycja {position} z {total}.",
    en: "{label}: {section}, position {position} of {total}.",
  },
  "editor.advanced_kicker": { pl: "Zaawansowane", en: "Advanced" },
  "editor.entities": { pl: "Ręczne mapowanie encji", en: "Manual entity mapping" },
  "editor.mapping_description": {
    pl: "Użyj tej sekcji, jeśli karta automatycznie przypisała niewłaściwe encje Home Assistant albo nie wykryła któregoś z parametrów UPS. Możesz ręcznie wskazać encję odpowiedzialną za konkretną wartość wyświetlaną na karcie.\n\nJeśli automatyczne mapowanie działa prawidłowo, pozostaw wszystkie pola puste.",
    en: "Use this section if the card automatically assigned the wrong Home Assistant entities or did not detect one of the UPS parameters. You can manually select the entity responsible for a specific value shown on the card.\n\nIf automatic mapping works correctly, leave all fields empty.",
  },
  "editor.mapping_override": {
    pl: "Ręczne wskazanie nadpisuje automatyczne przypisanie tylko dla wybranego parametru. Uzupełnij wyłącznie potrzebne pola — puste pole oznacza korzystanie z automatycznego wykrywania. Nie musisz wypełniać wszystkich pól.",
    en: "A manual selection overrides automatic assignment for that parameter only. Fill in only the fields you need — an empty field keeps automatic detection. You do not need to complete every field.",
  },
  "editor.entity_hint": {
    pl: "Puste pole oznacza automatyczne wykrywanie. Możesz nadpisać tylko wybrane parametry.",
    en: "An empty field keeps automatic detection. Override only the parameters you need.",
  },
  "editor.placeholder": { pl: "np. sensor.moj_ups_poziom", en: "e.g. sensor.my_ups_level" },
  "editor.group_main": { pl: "Status i identyfikacja", en: "Status and identification" },
  "editor.group_diagnostics": { pl: "Diagnostyka", en: "Diagnostics" },
  "editor.group_electrical": { pl: "Parametry elektryczne", en: "Electrical parameters" },
  "editor.group_battery": { pl: "Szczegóły baterii", en: "Battery details" },
  "editor.group_warnings": { pl: "Ostrzeżenia", en: "Warnings" },
};

function hasString(lang, key) {
  return Boolean(STRINGS[key] && typeof STRINGS[key][lang] === "string");
}

function t(lang, key, vars) {
  const entry = STRINGS[key];
  let value = entry ? (entry[lang] || entry.en) : key;
  if (!value) value = key;
  if (vars) {
    for (const [name, replacement] of Object.entries(vars)) {
      value = value.split(`{${name}}`).join(String(replacement));
    }
  }
  return value;
}

function normalizeLanguage(hass) {
  const language =
    (hass && hass.locale && hass.locale.language) ||
    (hass && hass.language) ||
    "en";
  return String(language).toLowerCase().startsWith("pl") ? "pl" : "en";
}

function commercialModelName(rawModel) {
  const key = String(rawModel || "").trim();
  if (!key) return "";
  return COMMERCIAL_MODEL_NAMES[key] || key;
}

function displayRoleLabel(lang, role, phaseCount) {
  if (role === "model") return t(lang, "label.model_modbus");
  if (phaseCount <= 1) {
    const singlePhase = String(role).match(
      /^(input_voltage|output_voltage|output_current|output_real_power|output_apparent_power|output_load)_r$/
    );
    if (singlePhase && hasString(lang, `label.${singlePhase[1]}`)) {
      return t(lang, `label.${singlePhase[1]}`);
    }
  }
  return t(lang, `label.${role}`);
}

function gaugeTickCoords(index) {
  const angle = ((135 + (index * 270) / (GAUGE_TICKS - 1)) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x1: (50 + 31 * cos).toFixed(2),
    y1: (50 + 31 * sin).toFixed(2),
    x2: (50 + 41 * cos).toFixed(2),
    y2: (50 + 41 * sin).toFixed(2),
  };
}

function valueList(collection) {
  if (!collection) return [];
  if (collection instanceof Map) return Array.from(collection.values());
  if (Array.isArray(collection)) return collection;
  if (typeof collection === "object") return Object.values(collection);
  return [];
}

function ownEntityIdInfo(entityId) {
  if (typeof entityId !== "string") return null;
  const roles = Object.keys(DEFAULT_ENTITIES).sort((a, b) => b.length - a.length);
  for (const role of roles) {
    const canonical = DEFAULT_ENTITIES[role];
    if (entityId === canonical) return { role, suffix: "" };
    if (entityId.startsWith(`${canonical}_`)) {
      const suffix = entityId.slice(canonical.length + 1);
      if (/^[0-9]+$/.test(suffix)) return { role, suffix };
    }
  }
  return null;
}

function registryRoleInfo(entry) {
  if (!entry || entry.platform !== "powerwalker_ups" || typeof entry.entity_id !== "string") return null;
  const roles = Object.keys(DEFAULT_ENTITIES).sort((a, b) => b.length - a.length);
  if (typeof entry.unique_id === "string" && entry.unique_id) {
    for (const role of roles) {
      const marker = `_${role}`;
      if (entry.unique_id.endsWith(marker) && entry.unique_id.length > marker.length) {
        return {
          role,
          entryId: entry.unique_id.slice(0, -marker.length),
          suffix: "",
          entityId: entry.entity_id,
        };
      }
    }
  }
  const fromEntityId = ownEntityIdInfo(entry.entity_id);
  return fromEntityId ? { ...fromEntityId, entryId: "", entityId: entry.entity_id } : null;
}

function registryDeviceName(hass, deviceId) {
  const devices = valueList(hass && hass.devices);
  const device = deviceId ? devices.find((item) => item && item.id === deviceId) : null;
  if (!device) return "";
  return String(device.name_by_user || device.name || "").trim();
}

/**
 * Discover only devices created by this card's own powerwalker_ups integration.
 * Registry entries are authoritative (they also cover renamed entities and
 * unavailable states). A suffix-based states fallback supports minimal frontend
 * objects without registry data. No other UPS integration is ever considered.
 */
function discoverUpsDevices(hass) {
  if (!hass) return [];
  const groups = new Map();
  for (const entry of valueList(hass.entities)) {
    const info = registryRoleInfo(entry);
    if (!info) continue;
    const deviceId = typeof entry.device_id === "string" ? entry.device_id : "";
    const entryId = info.entryId || (typeof entry.config_entry_id === "string" ? entry.config_entry_id : "");
    const key = deviceId ? `device:${deviceId}` : entryId ? `entry:${entryId}` : `states:${info.suffix || "primary"}`;
    if (!groups.has(key)) groups.set(key, { id: deviceId || entryId || key.slice(7), deviceId, entryId, entities: {}, source: "registry" });
    groups.get(key).entities[info.role] = info.entityId;
  }
  let candidates = Array.from(groups.entries())
    .map(([key, group]) => ({
      ...group,
      key,
      name: registryDeviceName(hass, group.deviceId) || OFFICIAL_MODEL,
    }))
    .filter((candidate) => Object.keys(candidate.entities).length > 0);

  if (candidates.length === 0 && hass.states && typeof hass.states === "object") {
    const states = hass.states;
    const stateGroups = new Map();
    for (const role of Object.keys(DEFAULT_ENTITIES)) {
      const canonical = DEFAULT_ENTITIES[role];
      for (const entityId of Object.keys(states)) {
        if (!states[entityId]) continue;
        if (entityId === canonical) {
          if (!stateGroups.has("primary")) stateGroups.set("primary", {});
          stateGroups.get("primary")[role] = canonical;
          continue;
        }
        if (!entityId.startsWith(`${canonical}_`)) continue;
        const suffix = entityId.slice(canonical.length + 1);
        if (!/^[0-9]+$/.test(suffix)) continue;
        if (!stateGroups.has(suffix)) stateGroups.set(suffix, {});
        stateGroups.get(suffix)[role] = entityId;
      }
    }
    candidates = Array.from(stateGroups.entries()).map(([suffix, entities]) => ({
      id: `states:${suffix}`,
      key: `states:${suffix}`,
      deviceId: "",
      entryId: "",
      source: "states",
      name: suffix === "primary" ? OFFICIAL_MODEL : `${OFFICIAL_MODEL} (${suffix})`,
      entities,
      suffix,
    }));
  }

  candidates.sort((left, right) => {
    const score = (candidate) => Object.entries(candidate.entities)
      .filter(([role, entityId]) => DEFAULT_ENTITIES[role] === entityId).length;
    const scoreDiff = score(right) - score(left);
    if (scoreDiff !== 0) return scoreDiff;
    const leftSuffix = left.source === "states" && left.suffix ? Number(left.suffix) : 0;
    const rightSuffix = right.source === "states" && right.suffix ? Number(right.suffix) : 0;
    if (leftSuffix !== rightSuffix) return leftSuffix - rightSuffix;
    return String(left.key).localeCompare(String(right.key));
  });
  return candidates;
}

function selectUpsDevice(hass, config) {
  const candidates = discoverUpsDevices(hass);
  const requested = config && typeof config.device_id === "string" ? config.device_id.trim() : "";
  if (requested) {
    return {
      candidates,
      requested,
      missing: !candidates.some((candidate) => candidate.id === requested),
      selected: candidates.find((candidate) => candidate.id === requested) || null,
    };
  }
  return { candidates, requested: "", missing: false, selected: candidates[0] || null };
}

function normalizeDisplayModes(rawModes, rawTiles, layout) {
  const requested = rawModes && typeof rawModes === "object" && !Array.isArray(rawModes) ? rawModes : {};
  const legacyTiles = rawTiles && typeof rawTiles === "object" && !Array.isArray(rawTiles) ? rawTiles : {};
  const byId = tileLayoutMap(layout);
  const modes = {};
  for (const id of TILE_IDS) {
    const requestedMode = requested[id];
    if (DISPLAY_MODES.includes(requestedMode)) {
      modes[id] = requestedMode;
      continue;
    }
    const legacy = legacyTiles[id];
    if (legacy === false || (legacy === undefined && byId[id] && byId[id].visible === false)) {
      modes[id] = "always_hide";
    } else {
      modes[id] = "auto";
    }
  }
  return modes;
}

function normalizeConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("PowerWalker UPS card configuration must be an object");
  }
  const entities = {};
  if (raw.entities && typeof raw.entities === "object" && !Array.isArray(raw.entities)) {
    for (const role of Object.keys(DEFAULT_ENTITIES)) {
      const value = raw.entities[role];
      if (typeof value === "string" && value.trim()) {
        entities[role] = value.trim();
      }
    }
  }
  const sections = {};
  for (const section of SECTIONS) {
    sections[section] = !(raw.sections && raw.sections[section] === false);
  }
  const normalizedLayout = normalizeTileLayout(raw.tile_layout, raw.tile_order, raw.tiles);
  const tileDisplayModes = normalizeDisplayModes(raw.tile_display_modes, raw.tiles, normalizedLayout);
  const tileLayout = normalizedLayout.map((record) => Object.assign({}, record, {
    visible: tileDisplayModes[record.id] !== "always_hide",
  }));
  const tiles = Object.fromEntries(tileLayout.map((record) => [record.id, record.visible]));
  const tileOrder = tileLayout.map((record) => record.id);
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const deviceId = typeof raw.device_id === "string" ? raw.device_id.trim() : "";
  return Object.assign({}, raw, {
    type: `custom:${CARD_TYPE}`,
    name,
    device_id: deviceId,
    entities,
    sections,
    tiles,
    tile_order: tileOrder,
    tile_layout: tileLayout,
    tile_display_modes: tileDisplayModes,
  });
}

/**
 * Resolve current roles from the selected own-integration device or automatic
 * discovery, then apply explicit manual overrides role by role. A missing
 * selected device never falls back silently to another UPS.
 */
function resolveEntities(config, hass) {
  const merged = {};
  const selection = selectUpsDevice(hass, config);
  if (selection.selected) {
    Object.assign(merged, selection.selected.entities);
  } else if (!selection.requested || !hass) {
    Object.assign(merged, DEFAULT_ENTITIES);
  }
  if (config && config.entities) {
    for (const role of Object.keys(DEFAULT_ENTITIES)) {
      const value = config.entities[role];
      if (typeof value === "string" && value.trim()) {
        merged[role] = value.trim();
      }
    }
  }
  return merged;
}

function stateFor(hass, entityId) {
  if (!hass || !hass.states || !entityId || typeof entityId !== "string") {
    return undefined;
  }
  const stateObj = hass.states[entityId];
  return stateObj && typeof stateObj === "object" ? stateObj : undefined;
}

function rawState(stateObj) {
  if (!stateObj || stateObj.state === undefined || stateObj.state === null) {
    return "";
  }
  return String(stateObj.state);
}

function readingReason(lang, status) {
  if (status === "missing") return t(lang, "diag.value_missing");
  if (status === "unknown") return t(lang, "diag.value_unknown");
  if (status === "invalid") return t(lang, "diag.value_invalid");
  return t(lang, "diag.value_unavailable");
}

function stateStatus(stateObj) {
  if (!stateObj) return "missing";
  const raw = rawState(stateObj).toLowerCase();
  if (raw === "unavailable") return "unavailable";
  if (raw === "unknown") return "unknown";
  if (raw === "") return "unknown";
  return "ok";
}

function isEntityAvailable(stateObj) {
  return stateStatus(stateObj) === "ok";
}

function numericState(stateObj) {
  if (!isEntityAvailable(stateObj)) return null;
  const raw = rawState(stateObj).trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function formatNumber(value, decimals, lang) {
  const locale = lang === "pl" ? "pl-PL" : "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: false,
    }).format(value);
  } catch (_err) {
    return Number(value).toFixed(decimals);
  }
}

function formatDuration(seconds, lang) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return UNKNOWN_VALUE;
  }
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts = [];
  if (hours > 0) parts.push(`${hours} ${t(lang, "duration.h")}`);
  if (minutes > 0 || hours > 0) parts.push(`${minutes} ${t(lang, "duration.min")}`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs} ${t(lang, "duration.s")}`);
  return parts.join(" ");
}

function formatDurationParts(seconds, lang) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return { primary: UNKNOWN_VALUE, secondary: "", text: UNKNOWN_VALUE };
  }
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const hText = `${hours} ${t(lang, "duration.h")}`;
  const mText = `${minutes} ${t(lang, "duration.min")}`;
  const sText = `${secs} ${t(lang, "duration.s")}`;
  const primary = hours > 0 ? (minutes > 0 ? `${hText} ${mText}` : hText) : mText;
  const parts = [];
  if (hours > 0) parts.push(hText);
  if (minutes > 0 || hours > 0) parts.push(mText);
  if (secs > 0 || parts.length === 0) parts.push(sText);
  return { primary, secondary: sText, text: parts.join(" ") };
}

function formatRuntimeClock(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return { available: false, hours: "", minutes: "", seconds: "", text: UNKNOWN_VALUE };
  }
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return { available: true, hours: hh, minutes: mm, seconds: ss, text: `${hh}:${mm}:${ss}` };
}

function runtimeSeconds(stateObj) {
  if (!isEntityAvailable(stateObj)) return null;
  const value = numericState(stateObj);
  if (value === null) return null;
  const attributes = stateObj.attributes || {};
  const unit = String(attributes.unit_of_measurement || "s").toLowerCase();
  if (unit === "min" || unit === "m" || unit === "minute" || unit === "minutes") return value * 60;
  if (unit === "h" || unit === "hour" || unit === "hours") return value * 3600;
  if (unit === "d" || unit === "day" || unit === "days") return value * 86400;
  if (unit === "ms") return value / 1000;
  return value;
}

function enumLabel(lang, family, token) {
  const normalized = String(token || "").toLowerCase();
  const key = `${family}.${normalized}`;
  return hasString(lang, key) ? t(lang, key) : String(token || UNKNOWN_VALUE);
}

function formatRoleValue(role, stateObj, lang) {
  const status = stateStatus(stateObj);
  if (status !== "ok") return UNKNOWN_VALUE;

  const attributes = stateObj.attributes || {};
  const unitAttr = typeof attributes.unit_of_measurement === "string" && attributes.unit_of_measurement
    ? attributes.unit_of_measurement
    : "";

  if (role === "mode") return enumLabel(lang, "mode", rawState(stateObj));
  if (role === "topology") return enumLabel(lang, "topology", rawState(stateObj));
  if (role === "battery_status") return enumLabel(lang, "battery_status", rawState(stateObj));
  if (role === "battery_test_result") return enumLabel(lang, "battery_test_result", rawState(stateObj));
  if (role === "abm_status") return enumLabel(lang, "abm_status", rawState(stateObj));
  if (role === "load_segment_supported") {
    const raw = rawState(stateObj).toLowerCase();
    if (["on", "true", "1"].includes(raw)) return t(lang, "binary.supported");
    if (["off", "false", "0"].includes(raw)) return t(lang, "binary.not_supported");
    return rawState(stateObj) || UNKNOWN_VALUE;
  }
  if (["manufacturer", "model", "firmware", "serial_number"].includes(role)) {
    const text = rawState(stateObj).trim();
    return text || UNKNOWN_VALUE;
  }
  if (["input_phases", "output_phases", "input_source", "bypass_phases", "battery_cells", "load_segment_count"].includes(role)) {
    const value = numericState(stateObj);
    return value === null ? UNKNOWN_VALUE : formatNumber(value, 0, lang);
  }
  if (role === "battery_runtime") {
    return formatDuration(runtimeSeconds(stateObj), lang);
  }
  if (role === "battery_level" || role === "output_load" || /^output_load_[rst]$/.test(role)) {
    const value = numericState(stateObj);
    if (value === null) return UNKNOWN_VALUE;
    return `${formatNumber(value, 0, lang)} ${unitAttr || "%"}`;
  }
  if (role === "temperature") {
    const value = numericState(stateObj);
    if (value === null) return UNKNOWN_VALUE;
    return `${formatNumber(value, 1, lang)} ${unitAttr || "°C"}`;
  }
  if (
    role === "battery_voltage_positive" ||
    role === "battery_voltage_negative" ||
    role === "bypass_voltage" ||
    role === "nominal_output_voltage" ||
    /^input_voltage_[rst]$/.test(role) ||
    /^output_voltage_[rst]$/.test(role)
  ) {
    const value = numericState(stateObj);
    if (value === null) return UNKNOWN_VALUE;
    return `${formatNumber(value, 1, lang)} ${unitAttr || "V"}`;
  }
  if (role === "input_frequency" || role === "bypass_frequency" || role === "nominal_output_frequency") {
    const value = numericState(stateObj);
    if (value === null) return UNKNOWN_VALUE;
    return `${formatNumber(value, 1, lang)} ${unitAttr || "Hz"}`;
  }
  if (/^output_current_[rst]$/.test(role)) {
    const value = numericState(stateObj);
    if (value === null) return UNKNOWN_VALUE;
    return `${formatNumber(value, 1, lang)} ${unitAttr || "A"}`;
  }
  if (/^output_real_power_[rst]$/.test(role) || role === "rated_active_power") {
    const value = numericState(stateObj);
    if (value === null) return UNKNOWN_VALUE;
    return `${formatNumber(value, 0, lang)} ${unitAttr || "W"}`;
  }
  if (/^output_apparent_power_[rst]$/.test(role) || role === "rated_apparent_power") {
    const value = numericState(stateObj);
    if (value === null) return UNKNOWN_VALUE;
    return `${formatNumber(value, 0, lang)} ${unitAttr || "VA"}`;
  }
  return rawState(stateObj) || UNKNOWN_VALUE;
}

function binaryFaultState(stateObj, lang, kind) {
  const status = stateStatus(stateObj);
  if (status !== "ok") return { text: UNKNOWN_VALUE, tone: "neutral", known: false };
  const raw = rawState(stateObj).toLowerCase();
  if (["on", "true", "1", "fault", "error"].includes(raw)) {
    return { text: t(lang, kind === "fan" ? "fan.fault" : "charger.fault"), tone: "danger", known: true };
  }
  if (["off", "false", "0", "ok", "normal"].includes(raw)) {
    return { text: t(lang, kind === "fan" ? "fan.ok" : "charger.ok"), tone: "ok", known: true };
  }
  return { text: raw || UNKNOWN_VALUE, tone: "neutral", known: true };
}

function splitValueUnit(text) {
  const raw = text === undefined || text === null ? "" : String(text);
  const match = raw.match(/^(.*\S)\s+(%|°C|VA|Hz|V|A|W)$/);
  if (match) return { valueText: match[1], unitText: match[2] };
  return { valueText: raw || UNKNOWN_VALUE, unitText: "" };
}

function historyTimestampMs(record) {
  if (!record || typeof record !== "object") return null;
  for (const key of ["lu", "lc", "last_updated", "last_changed", "t"]) {
    const raw = record[key];
    if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
      const milliseconds = raw > 100000000000 ? raw : raw * 1000;
      if (Number.isFinite(milliseconds)) return milliseconds;
    } else if (typeof raw === "string" && raw.trim()) {
      const text = raw.trim();
      const numeric = /^[0-9]+(?:\.[0-9]+)?$/.test(text) ? Number(text) : NaN;
      const milliseconds = Number.isFinite(numeric) ? (numeric > 100000000000 ? numeric : numeric * 1000) : Date.parse(text);
      if (Number.isFinite(milliseconds) && milliseconds > 0) return milliseconds;
    }
  }
  return null;
}

function historyTemperatureValue(record) {
  if (!record || typeof record !== "object") return { present: false, value: null };
  let raw;
  if (Object.prototype.hasOwnProperty.call(record, "s")) raw = record.s;
  else if (Object.prototype.hasOwnProperty.call(record, "state")) raw = record.state;
  else return { present: false, value: null };
  if (typeof raw === "number") return { present: true, value: Number.isFinite(raw) ? raw : null };
  if (typeof raw !== "string") return { present: true, value: null };
  const text = raw.trim();
  if (!text || ["unknown", "unavailable", "none", "null", "nan", "inf", "+inf", "-inf", "infinity", "+infinity", "-infinity"].includes(text.toLowerCase())) {
    return { present: true, value: null };
  }
  const value = Number(text);
  return { present: true, value: Number.isFinite(value) ? value : null };
}

/** Normalise only the requested entity's Recorder rows (compact or full). */
function parseTemperatureHistory(response, entityId, startMs, endMs) {
  let rows = [];
  if (Array.isArray(response)) rows = response;
  else if (response && typeof response === "object" && Array.isArray(response[entityId])) rows = response[entityId];
  const result = [];
  for (const record of rows) {
    const parsed = historyTemperatureValue(record);
    if (!parsed.present) continue;
    const original = historyTimestampMs(record);
    if (original === null || original > endMs) continue;
    // include_start_time_state carries the state valid at range start. Its
    // original last_updated may predate the query; anchor that observation at
    // the start boundary without inventing an extra value.
    const timestamp = Math.max(startMs, original);
    if (timestamp < startMs || timestamp > endMs) continue;
    result.push({ timestamp, value: parsed.value, valid: parsed.value !== null, originalTimestamp: original });
  }
  result.sort((left, right) => left.timestamp - right.timestamp || left.originalTimestamp - right.originalTimestamp);
  return result;
}

/**
 * Aggregate real Recorder rows into UTC-anchored five-minute arithmetic means.
 *
 * Recorder stores Home Assistant state changes, not one row per poll. An empty
 * bucket between valid rows therefore means the recorded state persisted; it is
 * not a missing measurement and must not split the line. Explicit invalid rows
 * (unavailable, unknown, non-numeric) are real uncertainty markers: an invalid
 * bucket or an invalid-only stretch between valid buckets creates a gap. No
 * values are copied forward, interpolated or synthesised. The newest 48 valid
 * bucket means are retained.
 */
function aggregateTemperatureHistory(records, options = {}) {
  const limit = Number.isFinite(options.limit) && options.limit > 0 ? Math.floor(options.limit) : TEMP_HISTORY_LIMIT;
  const buckets = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    if (!record || !Number.isFinite(record.timestamp)) continue;
    const bucket = Math.floor(record.timestamp / TEMP_BUCKET_MS);
    if (!buckets.has(bucket)) buckets.set(bucket, { sum: 0, count: 0, timestampSum: 0, invalid: false });
    const entry = buckets.get(bucket);
    if (record.valid && typeof record.value === "number" && Number.isFinite(record.value)) {
      entry.sum += record.value;
      entry.timestampSum += record.timestamp;
      entry.count += 1;
    } else {
      entry.invalid = true;
    }
  }
  const samples = [];
  let invalidPending = false;
  for (const [bucket, entry] of Array.from(buckets.entries()).sort((a, b) => a[0] - b[0])) {
    if (entry.count === 0) {
      if (entry.invalid) invalidPending = true;
      continue;
    }
    samples.push({
      bucket,
      value: entry.sum / entry.count,
      timestamp: entry.timestampSum / entry.count,
      gapBefore: invalidPending || entry.invalid,
      gapAfter: entry.invalid,
    });
    invalidPending = false;
  }
  return samples.slice(-limit);
}

/**
 * Time-scaled SVG paths for aggregated samples. X follows actual observation
 * timestamps; Y auto-scales to the observed min/max with 3.5 units padding in
 * the 100x40 viewBox. Spacing between valid Recorder events stays connected;
 * only explicit uncertainty flags start a new subpath.
 */
function buildTemperatureSparkline(samples) {
  const fmt = (value) => String(Math.round(value * 100) / 100);
  const sorted = (Array.isArray(samples) ? samples : [])
    .map((sample, index) => {
      if (typeof sample === "number") return { value: sample, timestamp: index * TEMP_BUCKET_MS };
      if (!sample || typeof sample !== "object") return null;
      const value = typeof sample.value === "number" ? sample.value : NaN;
      const timestamp = typeof sample.timestamp === "number" ? sample.timestamp : NaN;
      if (!Number.isFinite(value) || !Number.isFinite(timestamp)) return null;
      return {
        value,
        timestamp,
        bucket: Number.isFinite(sample.bucket) ? sample.bucket : Math.floor(timestamp / TEMP_BUCKET_MS),
        gapBefore: Boolean(sample.gapBefore),
        gapAfter: Boolean(sample.gapAfter),
      };
    })
    .filter(Boolean)
    .sort((left, right) => left.timestamp - right.timestamp);
  if (sorted.length === 0) {
    return { line: "", area: "", dots: [], points: 0, segments: 0, flat: false, min: null, max: null };
  }
  // Identical timestamps describe one instant: merge them instead of drawing a
  // zero-width vertical stroke or dividing by a zero time span.
  const points = [];
  for (const point of sorted) {
    const previous = points[points.length - 1];
    if (previous && point.timestamp === previous.timestamp) {
      const previousCount = previous.count;
      previous.value = (previous.value * previousCount + point.value) / (previousCount + 1);
      previous.count += 1;
      previous.gapBefore = previous.gapBefore || point.gapBefore;
      previous.gapAfter = previous.gapAfter || point.gapAfter;
      continue;
    }
    points.push({ ...point, count: 1 });
  }
  const min = Math.min(...points.map((point) => point.value));
  const max = Math.max(...points.map((point) => point.value));
  const range = max - min;
  const flat = range < 0.000000001;
  const firstTs = points[0].timestamp;
  const lastTs = points[points.length - 1].timestamp;
  const span = lastTs - firstTs;
  if (points.length === 1 || span <= 0) {
    const coords = points.map((point) => ({ x: 50, y: flat ? 20 : 35.5 - ((point.value - min) / range) * 32 }));
    return {
      line: "",
      area: "",
      dots: coords.map(({ x, y }) => ({ x: fmt(x), y: fmt(y) })),
      points: points.length,
      segments: 0,
      flat,
      min,
      max,
    };
  }
  const coords = points.map((point) => ({
    x: ((point.timestamp - firstTs) / span) * 100,
    y: flat ? 20 : 35.5 - ((point.value - min) / range) * 32,
    bucket: point.bucket,
    gapBefore: point.gapBefore,
    gapAfter: point.gapAfter,
  }));
  const segments = [];
  let current = [];
  for (let index = 0; index < coords.length; index += 1) {
    const point = coords[index];
    const previous = index > 0 ? coords[index - 1] : null;
    const discontinuous = Boolean(previous) && (point.gapBefore || previous.gapAfter);
    if (discontinuous && current.length) {
      segments.push(current);
      current = [];
    }
    current.push(point);
  }
  if (current.length) segments.push(current);
  const lineParts = [];
  const areaParts = [];
  const dots = [];
  let drawnSegments = 0;
  for (const segment of segments) {
    if (segment.length < 2) {
      dots.push({ x: fmt(segment[0].x), y: fmt(segment[0].y) });
      continue;
    }
    drawnSegments += 1;
    const line = segment.map((point, index) => `${index === 0 ? "M" : "L"}${fmt(point.x)} ${fmt(point.y)}`).join(" ");
    lineParts.push(line);
    const first = segment[0];
    const last = segment[segment.length - 1];
    areaParts.push(`${line} L${fmt(last.x)} 40 L${fmt(first.x)} 40 Z`);
  }
  return {
    line: lineParts.join(" "),
    area: areaParts.join(" "),
    dots,
    points: points.length,
    segments: drawnSegments,
    flat,
    min,
    max,
  };
}

function loadGaugeBand(percent) {
  if (typeof percent !== "number" || !Number.isFinite(percent)) return "unavailable";
  if (percent <= 20) return "green";
  if (percent <= 50) return "amber";
  return "red";
}

function batteryTestDateText(stateObj) {
  const attributes = stateObj && stateObj.attributes ? stateObj.attributes : null;
  if (!attributes) return "";
  for (const key of BATTERY_TEST_DATE_ATTRS) {
    const raw = attributes[key];
    if (typeof raw === "string") {
      const text = raw.trim();
      if (text) return text;
    } else if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
      const date = new Date(raw < 1000000000000 ? raw * 1000 : raw);
      if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 16).replace("T", " ");
    }
  }
  return "";
}

function computePhaseCount(roleData) {
  for (let index = PHASES.length - 1; index >= 0; index -= 1) {
    const phase = PHASES[index];
    const hasAny = PHASE_FAMILIES.some(
      (family) => roleData[`${family}_${phase}`].status !== "missing"
    );
    if (hasAny) return index + 1;
  }
  return 1;
}

function explicitParameterSupport(stateObj) {
  const attrs = stateObj && stateObj.attributes && typeof stateObj.attributes === "object" ? stateObj.attributes : null;
  if (!attrs) return "";
  for (const key of SUPPORTED_PARAMETER_ATTRIBUTES) {
    if (attrs[key] === false) return "entity_metadata";
  }
  return "";
}

/* A confirmed rule applies only to the selected own-integration device and only
   while another own reading is valid. That proves the coordinator delivered a
   snapshot; an outage/restart makes all readings unavailable and stays visible. */
function confirmedUnsupportedEvidence(hass, selection, roleData, role, info) {
  if (!info || info.available) return "";
  const explicit = explicitParameterSupport(info.stateObj);
  if (explicit) return explicit;
  const rule = CONFIRMED_UNSUPPORTED_ROLES[role];
  const selected = selection && selection.selected;
  if (!rule || info.status !== "unavailable" || !selected) return "";
  if (selected.entities[role] !== info.entityId) return "";
  const healthyOwnReading = Object.entries(selected.entities).some(([otherRole, entityId]) => (
    otherRole !== role && roleData[otherRole] && roleData[otherRole].entityId === entityId && roleData[otherRole].available
  ));
  return healthyOwnReading ? rule.evidence : "";
}

function resolveTileDisplay(hass, config, selection, roleData) {
  const configured = config && config.tile_display_modes && typeof config.tile_display_modes === "object" ? config.tile_display_modes : {};
  const result = {};
  for (const tile of TILE_DEFINITIONS) {
    const info = roleData[tile.id];
    const mode = DISPLAY_MODES.includes(configured[tile.id]) ? configured[tile.id] : "auto";
    let support = "unknown";
    let evidence = "";
    if (info && info.available) {
      support = "supported";
      evidence = "value";
    } else {
      evidence = confirmedUnsupportedEvidence(hass, selection, roleData, tile.id, info);
      if (evidence) support = "unsupported";
    }
    const confirmedUnsupported = support === "unsupported";
    const effectiveVisible = mode === "always_hide" ? false : (mode === "always_show" ? true : !confirmedUnsupported);
    const forcedUnavailable = mode === "always_show" && Boolean(info) && !info.available;
    result[tile.id] = { mode, support, evidence, confirmedUnsupported, effectiveVisible, forcedUnavailable };
  }
  return result;
}

function computeViewModel(hass, config, lang) {
  const deviceSelection = selectUpsDevice(hass, config);
  const entities = resolveEntities(config, hass);
  const roleData = {};
  let existingCount = 0;
  for (const role of Object.keys(DEFAULT_ENTITIES)) {
    const entityId = entities[role];
    const stateObj = stateFor(hass, entityId);
    const status = stateStatus(stateObj);
    if (status !== "missing") existingCount += 1;
    const text = formatRoleValue(role, stateObj, lang);
    const reading = splitValueUnit(text);
    const available = status === "ok" && text !== UNKNOWN_VALUE;
    roleData[role] = {
      role,
      entityId,
      stateObj,
      status,
      readingStatus: status === "ok" && !available ? "invalid" : status,
      available,
      text,
      valueText: reading.valueText,
      unitText: reading.unitText,
    };
  }

  const tileDisplay = resolveTileDisplay(hass, config, deviceSelection, roleData);
  for (const [role, info] of Object.entries(roleData)) {
    if (tileDisplay[role]) {
      info.support = tileDisplay[role].support;
      info.supportEvidence = tileDisplay[role].evidence;
    }
  }
  const noEntities = Boolean(hass) && existingCount === 0;
  const coreRoles = ["mode", "battery_level", "battery_runtime", "output_load_r"];
  const existingCore = coreRoles.filter((role) => roleData[role].status !== "missing");
  const availableCore = existingCore.filter((role) => roleData[role].available);
  const healthyOwnCore = deviceSelection.selected
    ? availableCore.filter((role) => deviceSelection.selected.entities[role] === roleData[role].entityId)
    : [];
  const commError = !noEntities && existingCore.length > 0 && availableCore.length === 0;
  const commWarningRole = roleData.warning_communication_lost;
  const commWarningActive = Boolean(
    commWarningRole && commWarningRole.available &&
    ["on", "true", "1"].includes(rawState(commWarningRole.stateObj).toLowerCase())
  );
  const deviceUnavailable = commError || commWarningActive;

  const rawModelText = roleData.model.available ? roleData.model.text.trim() : "";
  const displayModel = commercialModelName(rawModelText) || rawModelText;
  const configuredName = config && typeof config.name === "string" ? config.name.trim() : "";
  const title = configuredName || displayModel || t(lang, "cardTitle");
  const subtitle = "";

  let connection = {
    label: t(lang, "conn.unknown"),
    tone: "neutral",
    icon: "mdi:lan-pending",
  };
  if (!noEntities) {
    if (deviceUnavailable) {
      connection = { label: t(lang, "conn.lost"), tone: "danger", icon: "mdi:lan-disconnect" };
    } else if (healthyOwnCore.length > 0) {
      // Green requires a currently available reading mapped to the selected own device;
      // third-party overrides never assert UPS connectivity.
      connection = { label: t(lang, "conn.connected"), tone: "ok", icon: "mdi:lan-connect" };
    }
  }

  const modeState = roleData.mode.available ? rawState(roleData.mode.stateObj).toLowerCase() : "";
  let statusLabel = t(lang, "status.unknown");
  let statusTone = "neutral";
  let statusIcon = "mdi:help-circle-outline";
  let statusHelper = t(lang, "status.desc_unknown");
  if (commError) {
    statusLabel = t(lang, "status.comm_error");
    statusTone = "danger";
    statusIcon = "mdi:lan-disconnect";
    statusHelper = t(lang, "status.desc_comm_error");
  } else if (roleData.mode.available) {
    if (modeState === "line") {
      statusLabel = t(lang, "status.mode_line");
      statusTone = "ok";
      statusIcon = "mdi:transmission-tower";
      statusHelper = t(lang, "status.desc_line");
    } else if (modeState === "battery") {
      statusLabel = t(lang, "status.mode_battery");
      statusTone = "warn";
      statusIcon = "mdi:battery-alert";
      statusHelper = t(lang, "status.desc_battery");
    } else if (modeState === "bypass") {
      statusLabel = t(lang, "status.mode_bypass");
      statusTone = "warn";
      statusIcon = "mdi:swap-horizontal";
      statusHelper = t(lang, "status.desc_bypass");
    } else if (modeState === "battery_test") {
      statusLabel = t(lang, "status.mode_battery_test");
      statusTone = "info";
      statusIcon = "mdi:progress-clock";
      statusHelper = t(lang, "status.desc_battery_test");
    } else if (modeState === "eco") {
      statusLabel = enumLabel(lang, "mode", modeState);
      statusTone = "info";
      statusIcon = "mdi:leaf";
      statusHelper = t(lang, "status.desc_other");
    } else if (["power_on", "stand_by", "reserve", "converter"].includes(modeState)) {
      statusLabel = enumLabel(lang, "mode", modeState);
      statusTone = "info";
      statusIcon = "mdi:power-plug";
      statusHelper = t(lang, "status.desc_other");
    } else {
      statusLabel = enumLabel(lang, "mode", modeState);
      statusTone = "warn";
      statusIcon = "mdi:power-plug-off";
      statusHelper = t(lang, "status.desc_other");
    }
  } else if (roleData.mode.status === "unavailable" || roleData.mode.status === "unknown") {
    statusLabel = t(lang, "status.unavailable");
    statusHelper = t(lang, "status.desc_unavailable");
  }
  const modeFromOwnDevice = Boolean(
    deviceSelection.selected && deviceSelection.selected.entities.mode === roleData.mode.entityId
  );
  const lineConfirmed = !deviceUnavailable && modeFromOwnDevice && roleData.mode.available && modeState === "line";
  const workTone = lineConfirmed
    ? "ok"
    : (roleData.mode.available ? (modeState === "battery" ? "danger" : "neutral") : "neutral");
  const workMode = { label: statusLabel, tone: workTone, state: roleData.mode.available ? modeState : "" };

  const activeWarningSet = new Set(
    WARNING_ROLES.filter((role) => {
      const stateObj = roleData[role].stateObj;
      return isEntityAvailable(stateObj) && ["on", "true", "1"].includes(rawState(stateObj).toLowerCase());
    })
  );
  const activeWarnings = WARNING_ROLES.filter((role) => activeWarningSet.has(role));
  const warningsPresent = WARNING_ROLES.some((role) => roleData[role].status !== "missing");
  const warningsAnyAvailable = WARNING_ROLES.some((role) => roleData[role].available);
  const warningsAllAvailable = warningsPresent && WARNING_ROLES.every(
    (role) => roleData[role].status === "missing" || roleData[role].available
  );
  let warningSummary;
  if (!warningsPresent || !warningsAnyAvailable) {
    warningSummary = t(lang, "warnings.unavailable");
  } else if (activeWarnings.length === 0) {
    warningSummary = t(lang, "warnings.none");
  } else {
    warningSummary = t(lang, "warnings.active_count", { count: activeWarnings.length });
  }

  const batteryLevel = numericState(roleData.battery_level.stateObj);
  const batteryStatusState = roleData.battery_status.stateObj;
  const batteryStatusRaw = roleData.battery_status.available
    ? rawState(batteryStatusState).toLowerCase()
    : "";
  let batteryStatusTone = "neutral";
  if (["normal", "charge", "float", "rest"].includes(batteryStatusRaw)) batteryStatusTone = "ok";
  else if (["reserve", "discharging"].includes(batteryStatusRaw)) batteryStatusTone = "warn";
  else if (["low", "depleted", "failure"].includes(batteryStatusRaw)) batteryStatusTone = "danger";
  if (activeWarningSet.has("warning_low_battery")) batteryStatusTone = "danger";
  else if (batteryStatusTone === "neutral" && modeState === "battery") batteryStatusTone = "warn";

  let batteryStatusDescription;
  if (batteryLevel === null) {
    batteryStatusDescription = t(lang, "battery_desc.unavailable");
  } else if (
    activeWarningSet.has("warning_low_battery") &&
    !["low", "depleted", "failure"].includes(batteryStatusRaw)
  ) {
    batteryStatusDescription = t(lang, "battery_desc.low_warning");
  } else if (batteryStatusRaw && hasString(lang, `battery_desc.${batteryStatusRaw}`)) {
    batteryStatusDescription = t(lang, `battery_desc.${batteryStatusRaw}`);
  } else {
    batteryStatusDescription = roleData.battery_status.available
      ? roleData.battery_status.text
      : t(lang, "status.unavailable");
  }

  const batteryDefaultUnit = (roleData.battery_level.stateObj && roleData.battery_level.stateObj.attributes && roleData.battery_level.stateObj.attributes.unit_of_measurement) || "%";
  const batteryPctClamped = batteryLevel === null ? null : Math.max(0, Math.min(100, batteryLevel));
  const batteryDisplay = batteryPctClamped === null ? UNKNOWN_VALUE : formatNumber(batteryPctClamped, 0, lang);
  const battery = {
    text: batteryDisplay,
    level: batteryLevel,
    pct: batteryPctClamped,
    valueText: batteryDisplay,
    unitText: batteryLevel === null ? "" : String(batteryDefaultUnit),
    statusLabel: roleData.battery_status.text,
    statusDescription: batteryStatusDescription,
    statusRaw: batteryStatusRaw,
    statusTone: batteryStatusTone,
    tone: batteryLevel === null ? "neutral" : (batteryStatusTone === "neutral" ? "accent" : batteryStatusTone),
    available: batteryLevel !== null,
  };

  const batteryTestInfo = roleData.battery_test_result;
  const batteryTestRaw = batteryTestInfo.available ? rawState(batteryTestInfo.stateObj).toLowerCase() : "";
  let batteryTestTone = "neutral";
  if (batteryTestInfo.available) {
    if (["no_failure", "ok"].includes(batteryTestRaw)) batteryTestTone = "ok";
    else if (["failure_or_warning", "failure", "failed"].includes(batteryTestRaw)) batteryTestTone = "danger";
  }
  const batteryTest = {
    raw: batteryTestRaw,
    tone: batteryTestTone,
    available: batteryTestInfo.available,
    text: batteryTestInfo.text,
    dateText: batteryTestDateText(batteryTestInfo.stateObj),
  };
  let batteryHealth = { tone: "neutral", label: t(lang, "battery_health.unavailable") };
  if (batteryTestInfo.available) {
    if (batteryTestTone === "ok") batteryHealth = { tone: "ok", label: t(lang, "battery_health.ok") };
    else if (batteryTestTone === "danger") batteryHealth = { tone: "danger", label: t(lang, "battery_health.danger") };
    else if (hasString(lang, `battery_test_result.${batteryTestRaw}`)) {
      batteryHealth = { tone: "neutral", label: t(lang, "battery_health.status", { status: t(lang, `battery_test_result.${batteryTestRaw}`) }) };
    } else if (batteryTestInfo.text && batteryTestInfo.text !== UNKNOWN_VALUE) {
      batteryHealth = { tone: "neutral", label: t(lang, "battery_health.status", { status: batteryTestInfo.text }) };
    }
  }

  const runtimeSecs = runtimeSeconds(roleData.battery_runtime.stateObj);
  const runtimeParts = formatDurationParts(runtimeSecs, lang);
  const runtimeText = runtimeParts.secondary
    ? `${runtimeParts.primary} ${runtimeParts.secondary}`
    : runtimeParts.primary;
  const runtimeClock = formatRuntimeClock(runtimeSecs);
  const runtime = {
    text: runtimeText,
    primary: runtimeParts.primary,
    secondary: runtimeParts.secondary,
    seconds: runtimeSecs,
    clock: runtimeClock,
    clockText: runtimeClock.text,
    hoursText: runtimeClock.hours,
    minutesText: runtimeClock.minutes,
    secondsText: runtimeClock.seconds,
  };

  const loadState = roleData.output_load_r.stateObj;
  const loadPercent = numericState(loadState);
  const loadDefaultUnit = (loadState && loadState.attributes && loadState.attributes.unit_of_measurement) || "%";
  const loadClamped = loadPercent === null ? null : Math.max(0, Math.min(100, loadPercent));
  const overloadActive = activeWarningSet.has("warning_overload") || activeWarningSet.has("warning_overload_warning");
  const loadWarningLabel = activeWarningSet.has("warning_overload")
    ? t(lang, "label.warning_overload")
    : activeWarningSet.has("warning_overload_warning")
      ? t(lang, "label.warning_overload_warning")
      : "";
  const load = {
    text: roleData.output_load_r.text,
    percent: loadPercent,
    pct: loadClamped,
    activeTicks: loadClamped === null ? 0 : Math.round((loadClamped / 100) * GAUGE_TICKS),
    valueText: loadPercent === null ? UNKNOWN_VALUE : formatNumber(loadPercent, 0, lang),
    unitText: loadPercent === null ? "" : String(loadDefaultUnit),
    tone: overloadActive ? "danger" : "normal",
    gaugeBand: loadGaugeBand(loadPercent),
    warning: overloadActive,
    warningLabel: loadWarningLabel,
    available: loadPercent !== null,
  };

  const phaseCount = Math.max(1, Math.min(3, computePhaseCount(roleData) || 1));
  let voltagePhase = "r";
  for (const phase of PHASES) {
    if (["input_voltage", "output_voltage"].some((family) => roleData[`${family}_${phase}`].status !== "missing")) {
      voltagePhase = phase;
      break;
    }
  }
  function buildVoltagePart(role) {
    const info = roleData[role];
    const value = numericState(info.stateObj);
    const attributes = (info.stateObj && info.stateObj.attributes) || {};
    return {
      role,
      text: info.text,
      value,
      valueText: value === null ? UNKNOWN_VALUE : formatNumber(value, 1, lang),
      unitText: value === null ? "" : String(attributes.unit_of_measurement || "V"),
      pct: null,
      available: value !== null,
    };
  }
  const voltageInput = buildVoltagePart(`input_voltage_${voltagePhase}`);
  const voltageOutput = buildVoltagePart(`output_voltage_${voltagePhase}`);
  const maxVoltage = Math.max(voltageInput.value === null ? 0 : voltageInput.value, voltageOutput.value === null ? 0 : voltageOutput.value);
  const scaleMax = Math.max(250, Math.ceil(maxVoltage / 50) * 50);
  voltageInput.pct = voltageInput.value === null ? null : Math.max(0, Math.min(100, (voltageInput.value / scaleMax) * 100));
  voltageOutput.pct = voltageOutput.value === null ? null : Math.max(0, Math.min(100, (voltageOutput.value / scaleMax) * 100));
  const voltageUnit = voltageInput.unitText || voltageOutput.unitText || "V";
  const voltage = {
    phase: voltagePhase,
    input: voltageInput,
    output: voltageOutput,
    scaleMax,
    scaleText: `${formatNumber(scaleMax, 0, lang)} ${voltageUnit}`,
  };

  function buildPowerPart(role, ratedRole, fallbackUnit) {
    const info = roleData[role];
    const value = numericState(info.stateObj);
    const ratedInfo = roleData[ratedRole];
    const rated = numericState(ratedInfo.stateObj);
    const attributes = (info.stateObj && info.stateObj.attributes) || {};
    const unit = attributes.unit_of_measurement || fallbackUnit;
    const ratedAttributes = (ratedInfo.stateObj && ratedInfo.stateObj.attributes) || {};
    const ratedUnit = ratedAttributes.unit_of_measurement || unit;
    return {
      role,
      ratedRole,
      text: info.text,
      value,
      valueText: value === null ? UNKNOWN_VALUE : formatNumber(value, 0, lang),
      unitText: value === null ? "" : String(unit),
      pct: value !== null && rated !== null && rated > 0
        ? Math.max(0, Math.min(100, (value / rated) * 100))
        : null,
      rated,
      maxText: rated !== null ? `${formatNumber(rated, 0, lang)} ${ratedUnit}` : UNKNOWN_VALUE,
      zeroText: `0 ${unit}`,
      available: value !== null,
    };
  }
  const power = {
    real: buildPowerPart("output_real_power_r", "rated_active_power", "W"),
    apparent: buildPowerPart("output_apparent_power_r", "rated_apparent_power", "VA"),
  };

  const frequency = {
    input: { role: "input_frequency", text: roleData.input_frequency.text, available: roleData.input_frequency.available },
    bypass: { role: "bypass_frequency", text: roleData.bypass_frequency.text, available: roleData.bypass_frequency.available },
  };

  const overtempState = roleData.warning_overtemperature.stateObj;
  const temperatureValue = numericState(roleData.temperature.stateObj);
  const temperatureAttributes = (roleData.temperature.stateObj && roleData.temperature.stateObj.attributes) || {};
  let temperatureStatus = {
    text: UNKNOWN_VALUE,
    tone: "neutral",
    known: false,
    available: temperatureValue !== null,
    value: temperatureValue,
    valueText: temperatureValue === null ? UNKNOWN_VALUE : formatNumber(temperatureValue, 1, lang),
    unitText: temperatureValue === null ? "" : String(temperatureAttributes.unit_of_measurement || "°C"),
    entityId: roleData.temperature.entityId,
  };
  if (roleData.temperature.available && isEntityAvailable(overtempState)) {
    const raw = rawState(overtempState).toLowerCase();
    if (["on", "true", "1"].includes(raw)) {
      temperatureStatus.text = t(lang, "label.warning_overtemperature");
      temperatureStatus.tone = "danger";
      temperatureStatus.known = true;
    } else if (["off", "false", "0"].includes(raw)) {
      temperatureStatus.text = t(lang, "status.ok");
      temperatureStatus.tone = "ok";
      temperatureStatus.known = true;
    }
  }

  const problemWarnings = activeWarnings.filter((role) => !INFO_WARNINGS.has(role));
  const infoWarnings = activeWarnings.filter((role) => INFO_WARNINGS.has(role));
  const batteryCritical = ["low", "depleted", "failure"].includes(batteryStatusRaw);
  const batteryAlertActive = batteryCritical && !activeWarningSet.has("warning_low_battery");
  const batteryAlertLabel = batteryAlertActive
    ? (hasString(lang, `battery_desc.${batteryStatusRaw}`)
      ? t(lang, `battery_desc.${batteryStatusRaw}`)
      : t(lang, "status.unavailable"))
    : "";
  const alerts = [];
  if (commError) {
    alerts.push({
      key: "comm",
      severity: "danger",
      icon: "mdi:lan-disconnect",
      label: t(lang, "comm.title"),
      helper: t(lang, "comm.body"),
    });
  }
  for (const role of problemWarnings) {
    alerts.push({
      key: role,
      severity: "danger",
      icon: WARNING_ICONS[role] || "mdi:alert-outline",
      label: t(lang, `label.${role}`),
      helper: "",
    });
  }
  if (batteryAlertActive) {
    alerts.push({
      key: "battery",
      severity: "danger",
      icon: "mdi:battery-alert",
      label: batteryAlertLabel,
      helper: t(lang, "overall.battery_problem_helper"),
    });
  }
  for (const role of infoWarnings) {
    alerts.push({
      key: role,
      severity: "info",
      icon: WARNING_ICONS[role] || "mdi:information-outline",
      label: t(lang, `label.${role}`),
      helper: "",
    });
  }

  return {
    lang,
    entities,
    deviceSelection,
    roleData,
    tileDisplay,
    noEntities,
    commError,
    title,
    subtitle,
    displayModel,
    rawModel: rawModelText,
    status: { label: statusLabel, helper: statusHelper, tone: statusTone, icon: statusIcon },
    connection,
    workMode,
    battery,
    batteryTest,
    batteryHealth,
    runtime,
    load,
    voltage,
    power,
    frequency,
    temperatureStatus,
    phaseCount,
    fan: binaryFaultState(roleData.warning_fan_lock.stateObj, lang, "fan"),
    charger: binaryFaultState(roleData.warning_charger_fault.stateObj, lang, "charger"),
    activeWarnings,
    warningSummary,
    warningsPresent,
    warningsAnyAvailable,
    warningsAllAvailable,
    alerts,
    hasAlerts: alerts.length > 0,
    batteryAlertActive,
    batteryAlertLabel,
  };
}

/* ------------------------------------------------------------------------- */
/*                                Styles                                     */
/* ------------------------------------------------------------------------- */

const STYLES = `/* PowerWalker UPS Card — semantic visual layer.
 * Halcyon tokens are read first when a theme supplies them; Home Assistant and
 * local values below are complete fallbacks, so no theme or runtime is required. */
:host {
  /* Native type primitives: Home Assistant first, local fallback last. */
  --pw-font-base: var(--ha-font-family-body, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  --pw-font-heading-base: var(--ha-font-family-heading, var(--pw-font-base));
  --pw-font-code-base: var(--ha-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace);
  --pw-fs-xs: var(--ha-font-size-xs, 10px);
  --pw-fs-s: var(--ha-font-size-s, 12px);
  --pw-fs-m: var(--ha-font-size-m, 14px);
  --pw-fs-l: var(--ha-font-size-l, 16px);
  --pw-fs-xl: var(--ha-font-size-xl, 20px);
  --pw-fs-4xl: var(--ha-font-size-4xl, 32px);
  --pw-lh-condensed: var(--ha-line-height-condensed, 1.2);
  --pw-lh-normal: var(--ha-line-height-normal, 1.5);

  /* Typography roles: Halcyon -> Home Assistant -> local. Weight shift follows
     Halcyon's own rule and is added exactly once, including numeric weights. */
  --pw-font-body-role: var(--halcyon-font, var(--pw-font-base));
  --pw-font-display-role: var(--halcyon-font-display, var(--pw-font-heading-base));
  --pw-font-label-role: var(--halcyon-label-font, var(--pw-font-base));
  --pw-font-number-role: var(--halcyon-number-font, var(--halcyon-num-font, var(--halcyon-font-display, var(--pw-font-heading-base))));
  --pw-font-code-role: var(--halcyon-font-mono, var(--pw-font-code-base));
  --pw-fw-body-role: calc(var(--ha-font-weight-body, var(--ha-font-weight-normal, 400)) + var(--halcyon-weight-shift, 0));
  --pw-fw-medium-role: calc(var(--ha-font-weight-medium, 500) + var(--halcyon-weight-shift, 0));
  --pw-fw-semibold-role: calc(var(--ha-font-weight-semibold, 600) + var(--halcyon-weight-shift, 0));
  --pw-fw-bold-role: calc(var(--ha-font-weight-bold, 700) + var(--halcyon-weight-shift, 0));
  --pw-fw-title-role: calc(var(--ha-font-weight-heading, 650) + var(--halcyon-weight-shift, 0));
  --pw-fw-number-role: calc(var(--halcyon-number-weight, var(--halcyon-num-weight, var(--ha-font-weight-bold, 700))) + var(--halcyon-weight-shift, 0));
  --pw-letter-display: var(--halcyon-display-spacing, -0.02em);
  --pw-letter-number: var(--halcyon-num-spacing, -0.02em);
  --pw-letter-label: var(--halcyon-label-spacing, normal);
  --pw-label-case: var(--halcyon-label-case, none);

  /* Semantic surfaces and ink. No card-owned status palette. */
  --pw-card-bg: var(--halcyon-surface, var(--ha-card-background, var(--card-background-color, Canvas)));
  --pw-surface-tile: var(--halcyon-surface-2, color-mix(in srgb, var(--halcyon-text, var(--primary-text-color, CanvasText)) 6%, var(--pw-card-bg)));
  --pw-surface-raised: var(--halcyon-surface-3, color-mix(in srgb, var(--halcyon-text, var(--primary-text-color, CanvasText)) 12%, var(--pw-card-bg)));
  --pw-surface-well: var(--halcyon-surface, color-mix(in srgb, var(--primary-text-color, CanvasText) 8%, transparent));
  --pw-ink: var(--halcyon-text, var(--primary-text-color, CanvasText));
  --pw-ink-strong: var(--halcyon-strong, var(--halcyon-text, var(--primary-text-color, CanvasText)));
  --pw-ink-secondary: var(--halcyon-text-2, var(--secondary-text-color, var(--pw-ink)));
  --pw-ink-muted: var(--halcyon-muted, var(--secondary-text-color, color-mix(in srgb, var(--pw-ink) 72%, var(--pw-card-bg))));
  --pw-line: var(--halcyon-line, var(--ha-card-border-color, var(--divider-color, color-mix(in srgb, var(--pw-ink) 18%, transparent))));
  --pw-line-width: var(--halcyon-line-width, var(--ha-card-border-width, 1px));
  --pw-accent: var(--halcyon-accent, var(--primary-color, var(--accent-color, var(--pw-ink))));
  --pw-accent-text: var(--halcyon-accent-text, var(--halcyon-accent, var(--primary-color, var(--pw-ink))));
  --pw-focus: var(--pw-accent-text);
  /* Deliberate green exception: verified connection, confirmed line mode and a confirmed passing battery test use this dot. */
  --pw-live-dot: var(--success-color, #2e7d32);
  /* Deliberate error exception: only a failed battery test uses this red dot. */
  --pw-error-dot: var(--error-color, var(--halcyon-red, #c62828));

  /* Active role shared by selected-looking, pressed and highlighted tiles. */
  --pw-active-bg: var(--halcyon-on, var(--state-active-color, var(--primary-color, var(--pw-accent))));
  --pw-active-hover-bg: color-mix(in srgb, var(--pw-active-bg) 90%, var(--pw-ink));
  --pw-active-pressed-bg: color-mix(in srgb, var(--pw-active-bg) 84%, var(--pw-ink));
  --pw-active-ink: var(--halcyon-on-ink, var(--halcyon-ink, var(--text-primary-color, var(--pw-ink))));
  --pw-active-gradient: var(--hx-g, none);
  --pw-active-shadow: var(--halcyon-on-shadow, none);
  --pw-surface-pressed: color-mix(in srgb, var(--pw-active-bg) 18%, var(--pw-surface-raised));

  /* Shape, elevation and card chrome. */
  --pw-radius-card: var(--ha-card-border-radius, calc(22px * var(--halcyon-round, 1)));
  --pw-radius-tile: calc(20px * var(--halcyon-round, 1));
  --pw-radius-control: calc(12px * var(--halcyon-round, 1));
  --pw-radius-small: calc(var(--pw-radius-tile) * 0.55);
  --pw-radius-pill: calc(var(--halcyon-pill, 999px) * var(--halcyon-round, 1));
  --pw-radius-circle: var(--halcyon-circle, 50%);
  --pw-card-border: var(--halcyon-line, var(--ha-card-border-color, var(--divider-color, color-mix(in srgb, var(--pw-ink) 18%, Canvas))));
  --pw-card-border-width: var(--halcyon-line-width, var(--ha-card-border-width, 1px));
  --pw-card-shadow: var(--ha-card-box-shadow, none);
  --pw-tile-shadow: var(--halcyon-tile-shadow, none);
  --pw-well-shadow: var(--halcyon-well-shadow, var(--halcyon-tile-shadow, none));

  /* One external tile rhythm for every grid, section and group. */
  --pw-gap: calc(12px * var(--halcyon-gap, 1));

  /* Glass profile depth; the neutral fallback is fully opaque. */
  --pw-glass-depth: max(0, calc(var(--halcyon-blur, 1) - 1));
  --pw-glass-blur: calc(var(--pw-glass-depth) * 18px);
  --pw-glass-saturation: calc(1 + var(--pw-glass-depth) * 1.5);

  display: block;
  color: var(--pw-ink);
  font-family: var(--pw-font-body-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-body-role);
  line-height: var(--pw-lh-normal);
  -webkit-font-smoothing: antialiased;
}

* { box-sizing: border-box; }
[hidden] { display: none !important; }
button { font: inherit; color: inherit; margin: 0; }

ha-card.pw-card {
  display: block;
  width: 100%;
  min-width: 0;
  container-type: inline-size;
  container-name: pw-card;
  overflow: hidden;
  zoom: var(--halcyon-zoom, 1);
  background: var(--pw-card-bg);
  color: var(--pw-ink);
  border: var(--pw-card-border-width) solid var(--pw-card-border);
  border-radius: var(--pw-radius-card);
  box-shadow: var(--pw-card-shadow);
  -webkit-backdrop-filter: blur(var(--pw-glass-blur)) saturate(var(--pw-glass-saturation));
  backdrop-filter: blur(var(--pw-glass-blur)) saturate(var(--pw-glass-saturation));
  font-family: var(--pw-font-body-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-body-role);
  line-height: var(--pw-lh-normal);
}

.pw-root {
  display: flex;
  flex-direction: column;
  gap: 0;
  width: 100%;
  min-width: 0;
  padding-block: calc(22px * var(--halcyon-pad, 1));
  padding-inline: calc(clamp(10px, 5.64cqw, 22px) * var(--halcyon-pad, 1));
}

.pw-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: calc(clamp(4px, 2.4cqw, 8px) * var(--halcyon-gap, 1)) calc(clamp(6px, 3.1cqw, 12px) * var(--halcyon-gap, 1));
  min-width: 0;
  min-height: 48px;
  margin: 0 0 calc(clamp(8px, 4.1cqw, 12px) * var(--halcyon-gap, 1));
}
.pw-header-actions {
  display: flex;
  align-items: center;
  gap: calc(clamp(4px, 2.4cqw, 8px) * var(--halcyon-gap, 1));
  flex: none;
  margin-left: auto;
}
.pw-battery-test-action {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--pw-radius-circle);
  background: var(--pw-surface-tile);
  color: var(--pw-ink-muted);
  box-shadow: var(--pw-well-shadow);
  cursor: not-allowed;
  transition: background-color 0.2s ease, color 0.2s ease, opacity 0.2s ease;
}
.pw-battery-test-action .pw-icon { width: 22px; height: 22px; --mdc-icon-size: 22px; font-size: 22px; line-height: 22px; }
.pw-battery-test-action:not(:disabled) { cursor: pointer; }
.pw-battery-test-action:not(:disabled):hover {
  background: var(--pw-surface-raised);
  color: var(--pw-ink);
}
.pw-battery-test-action:disabled { opacity: 0.5; cursor: not-allowed; }
.pw-battery-test-action:focus-visible { outline: 2px solid var(--pw-focus); outline-offset: 2px; }
.pw-title {
  margin: 0;
  min-width: 0;
  flex: 1 1 0;
  color: var(--pw-ink);
  font-family: var(--pw-font-display-role);
  font-size: var(--pw-fs-xl);
  font-weight: var(--pw-fw-title-role);
  line-height: var(--pw-lh-condensed);
  letter-spacing: var(--pw-letter-display);
  overflow-wrap: anywhere;
}
.pw-top-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: calc(clamp(2px, 1.3cqw, 8px) * var(--halcyon-gap, 1));
  flex-wrap: wrap;
  min-width: 0;
  padding: 0;
  margin: 0 0 calc(clamp(10px, 4.1cqw, 16px) * var(--halcyon-gap, 1));
  border-bottom: 0;
  font-size: calc(var(--pw-fs-m) * 0.9285714286);
}
.pw-pill {
  display: inline-flex;
  align-items: center;
  gap: calc(clamp(4px, 1.4cqw, 6px) * var(--halcyon-gap, 1));
  min-height: 28px;
  min-width: 0;
  max-width: 100%;
  padding: 0 calc(clamp(3px, 2.1cqw, 11px) * var(--halcyon-pad, 1));
  margin: 0;
  border: 0;
  border-radius: var(--pw-radius-pill);
  background: var(--pw-surface-tile);
  box-shadow: var(--pw-well-shadow);
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: clamp(var(--pw-fs-xs), 4.3cqw, calc(var(--pw-fs-m) * 0.9285714286));
  font-weight: var(--pw-fw-medium-role);
  line-height: var(--pw-lh-condensed);
  letter-spacing: var(--pw-letter-label);
  text-transform: var(--pw-label-case);
  white-space: nowrap;
}
.pw-pill-dot {
  flex: none;
  width: clamp(4px, 1.4cqw, 6px);
  height: clamp(4px, 1.4cqw, 6px);
  border-radius: var(--pw-radius-circle);
  background: var(--pw-ink-muted);
}
.pw-connection[data-tone="ok"] .pw-pill-dot,
.pw-work-status[data-tone="ok"] .pw-pill-dot,
.pw-battery-health[data-tone="ok"] .pw-pill-dot { background: var(--pw-live-dot); }
.pw-connection[data-tone="danger"] .pw-pill-dot,
.pw-work-status[data-tone="danger"] .pw-pill-dot { background: var(--pw-accent-text); }
.pw-battery-health[data-tone="danger"] .pw-pill-dot { background: var(--pw-error-dot); }
.pw-connection[data-tone="danger"] { color: var(--pw-ink-strong); }
.pw-connection[data-tone="danger"] .pw-conn-text { font-weight: var(--pw-fw-semibold-role); }
.pw-battery-health { appearance: none; cursor: pointer; }
.pw-battery-health:disabled { cursor: default; }
.pw-battery-health[data-tone="danger"] { color: var(--pw-ink-strong); }
.pw-battery-health[data-tone="danger"] .pw-battery-health-text { font-weight: var(--pw-fw-semibold-role); }
.pw-conn-text,
.pw-work-text,
.pw-battery-health-text { min-width: 0; color: inherit; overflow-wrap: normal; }

.pw-content {
  display: flex;
  flex-direction: column;
  gap: var(--pw-gap);
  min-width: 0;
}
.pw-section {
  display: flex;
  flex-direction: column;
  gap: var(--pw-gap);
  min-width: 0;
}

.pw-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 18px;
  height: 18px;
  --mdc-icon-size: 18px;
  line-height: 0;
}
.pw-icon-sm { width: 15px; height: 15px; --mdc-icon-size: 15px; }
.pw-icon-lg { width: 22px; height: 22px; --mdc-icon-size: 22px; }

.pw-tile-head {
  display: inline-flex;
  align-items: center;
  gap: calc(7px * var(--halcyon-gap, 1));
  min-width: 0;
  max-width: 100%;
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-medium-role);
  line-height: 1.25;
}
.pw-tile-head .pw-icon { color: currentColor; }
.pw-tile-name { min-width: 0; overflow-wrap: anywhere; }

/* Active alerts only: no success/empty component */
.pw-alerts { display: flex; flex-direction: column; gap: calc(8px * var(--halcyon-gap, 1)); min-width: 0; }
.pw-alert-list { display: flex; flex-direction: column; gap: calc(8px * var(--halcyon-gap, 1)); min-width: 0; }
.pw-alert-item {
  display: flex;
  align-items: flex-start;
  gap: calc(9px * var(--halcyon-gap, 1));
  min-width: 0;
  padding: calc(9px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1));
  border: 0;
  border-radius: var(--pw-radius-tile);
  background: var(--pw-surface-tile);
  color: var(--pw-ink);
  box-shadow: var(--pw-tile-shadow);
  text-align: left;
}
.pw-alert-item[data-severity="danger"] { order: 1; }
.pw-alert-item[data-severity="warn"] { order: 2; }
.pw-alert-item[data-severity="info"] { order: 3; }
.pw-alert-icon { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; margin-top: 1px; color: var(--pw-accent-text); }
.pw-alert-icon .pw-icon { width: 19px; height: 19px; --mdc-icon-size: 19px; }
.pw-alert-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1 1 auto; }
.pw-alert-label {
  color: var(--pw-ink);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-semibold-role);
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.pw-alert-helper {
  color: var(--pw-ink);
  font-size: var(--pw-fs-s);
  font-weight: var(--pw-fw-body-role);
  line-height: 1.35;
  overflow-wrap: anywhere;
}

/* Data tiles: native theme surfaces, shadows, radii and interaction states. */
.pw-load-tile,
.pw-battery-tile,
.pw-runtime-tile,
.pw-metric-tile {
  position: relative;
  appearance: none;
  min-width: 0;
  margin: 0;
  border: 0;
  border-radius: var(--pw-radius-tile);
  background-color: var(--pw-surface-tile);
  background-image: none;
  color: var(--pw-ink);
  box-shadow: var(--pw-tile-shadow);
  text-align: left;
  cursor: pointer;
  container-type: inline-size;
  transition: background-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease;
  container-name: pw-tile;
}
.pw-load-tile:hover:not(:disabled),
.pw-battery-tile:hover:not(:disabled),
.pw-runtime-tile:hover:not(:disabled),
.pw-metric-tile:hover:not(:disabled) { background-color: var(--pw-surface-raised); }
.pw-load-tile:active:not(:disabled),
.pw-battery-tile:active:not(:disabled),
.pw-runtime-tile:active:not(:disabled),
.pw-metric-tile:active:not(:disabled) {
  transform: scale(0.98);
  box-shadow: var(--pw-well-shadow);
}
.pw-load-tile:disabled,
.pw-battery-tile:disabled,
.pw-runtime-tile:disabled,
.pw-metric-tile:disabled { cursor: default; }

/* Main visual row: load + battery, runtime full-width below */
.pw-tile-grid.pw-visual-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
/* When the visible battery-test tile moves to the header pill, keep its vacated
   grid slot so the remaining voltage tiles retain their track widths and metric scaling. */
.pw-battery-details-grid[data-reserve-test-slot="true"]::after { content: ""; min-width: 0; }

/* Load tile — WANAS Adaptive "Sprawność odzysku" pattern: label top-left, large value bottom-left, 24-tick gauge right */
.pw-load-tile {
  --pw-gauge-level: var(--pw-accent-text);
  --pw-gauge-active: var(--pw-gauge-level);
  --pw-gauge-idle: color-mix(in srgb, var(--pw-accent-text) 28%, var(--pw-surface-tile));
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: auto auto;
  align-content: space-between;
  align-items: center;
  column-gap: clamp(4px, 2cqw, 6px);
  row-gap: calc(6px * var(--halcyon-gap, 1));
  min-height: 132px;
  padding: calc(clamp(8px, 8cqw, 11px) * var(--halcyon-pad, 1)) calc(clamp(8px, 9cqw, 13px) * var(--halcyon-pad, 1));
  overflow: hidden;
}
.pw-load-tile[data-state="unavailable"] { --pw-gauge-level: var(--pw-ink-muted); }
.pw-load-tile .pw-tile-head {
  grid-column: 1;
  grid-row: 1;
  align-self: start;
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-medium-role);
  line-height: var(--pw-lh-condensed);
  letter-spacing: var(--pw-letter-label);
  text-transform: var(--pw-label-case);
}
.pw-load-tile .pw-tile-name { overflow-wrap: normal; }
.pw-load-reading {
  grid-column: 1;
  grid-row: 2;
  align-self: end;
  display: inline-flex;
  align-items: baseline;
  gap: clamp(2px, 1cqw, 3px);
  min-width: 0;
  color: var(--pw-ink);
  line-height: 1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.pw-load-value {
  color: inherit;
  font-family: var(--pw-font-display-role);
  font-size: clamp(calc(var(--pw-fs-xl) * 1.05), 20cqw, var(--pw-fs-4xl, 32px));
  font-weight: var(--pw-fw-number-role);
  line-height: 1;
  letter-spacing: var(--pw-letter-number);
}
.pw-load-unit {
  margin-left: 0;
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: clamp(var(--pw-fs-s), 10cqw, calc(var(--pw-fs-m) * 1.0714285714));
  font-weight: var(--pw-fw-semibold-role);
  line-height: 1;
}
.pw-load-tile[data-state="unavailable"] .pw-load-value { color: var(--pw-ink-muted); font-weight: var(--pw-fw-body-role); }
.pw-gauge-wrap {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  justify-self: end;
  display: grid;
  place-items: center;
  width: clamp(56px, 36cqw, 176px);
  max-width: 100%;
  aspect-ratio: 1;
  color: var(--pw-gauge-active);
}
.pw-gauge-svg { display: block; width: 100%; height: 100%; overflow: visible; }
.pw-gauge-tick {
  fill: none;
  stroke: var(--pw-gauge-idle);
  stroke-width: 5;
  stroke-linecap: round;
  transition: stroke 0.25s ease;
}
.pw-gauge-tick.is-on { stroke: var(--pw-gauge-active); }
.pw-load-warning {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: var(--pw-ink);
  font-size: var(--pw-fs-s);
  font-weight: var(--pw-fw-semibold-role);
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.pw-load-warning .pw-icon { color: var(--pw-accent-text); }

/* Battery tile: theme ink and accent above a responsive 20 × 5 grid of 100 HTML segments. */
.pw-battery-tile {
  --pw-battery-tint: var(--pw-accent-text);
  --pw-segment-off: color-mix(in srgb, var(--pw-accent-text) 20%, var(--pw-surface-tile));
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 5px;
  min-height: 152px;
  padding: calc(clamp(8px, 8cqw, 11px) * var(--halcyon-pad, 1)) calc(clamp(8px, 9cqw, 13px) * var(--halcyon-pad, 1));
  overflow: hidden;
}
.pw-battery-tile[data-state="unavailable"] { --pw-battery-tint: var(--pw-ink-muted); }
.pw-battery-meter { display: block; width: 100%; min-width: 0; margin-top: 4px; }
.pw-battery-segments {
  display: grid;
  grid-template-columns: repeat(20, minmax(0, 1fr));
  gap: clamp(2px, 0.9cqw, 3px);
  width: 100%;
  min-width: 0;
}
.pw-battery-segment {
  display: block;
  min-width: 0;
  aspect-ratio: 1 / 1;
  border-radius: calc(clamp(1px, 0.35cqw, 2.5px) * var(--halcyon-round, 1));
  --pw-wave-lift: clamp(1.5px, 0.7cqw, 3px);
  background-color: var(--pw-segment-off);
  filter: brightness(0.9);
  transform: translateY(0);
  transition: background-color 0.25s ease;
  animation: pw-battery-wave 3.2s linear infinite;
  animation-delay: calc((var(--pw-wave-col, 0) * 0.045s) + (var(--pw-wave-row, 0) * 0.16s) - 3.2s);
}
.pw-battery-segment.is-filled { background-color: var(--pw-battery-tint); }
/* 20 columns × 5 rows: phase advances left → right, with a small stagger per row. */
.pw-battery-segment:nth-child(20n+1) { --pw-wave-col: 0; }
.pw-battery-segment:nth-child(20n+2) { --pw-wave-col: 1; }
.pw-battery-segment:nth-child(20n+3) { --pw-wave-col: 2; }
.pw-battery-segment:nth-child(20n+4) { --pw-wave-col: 3; }
.pw-battery-segment:nth-child(20n+5) { --pw-wave-col: 4; }
.pw-battery-segment:nth-child(20n+6) { --pw-wave-col: 5; }
.pw-battery-segment:nth-child(20n+7) { --pw-wave-col: 6; }
.pw-battery-segment:nth-child(20n+8) { --pw-wave-col: 7; }
.pw-battery-segment:nth-child(20n+9) { --pw-wave-col: 8; }
.pw-battery-segment:nth-child(20n+10) { --pw-wave-col: 9; }
.pw-battery-segment:nth-child(20n+11) { --pw-wave-col: 10; }
.pw-battery-segment:nth-child(20n+12) { --pw-wave-col: 11; }
.pw-battery-segment:nth-child(20n+13) { --pw-wave-col: 12; }
.pw-battery-segment:nth-child(20n+14) { --pw-wave-col: 13; }
.pw-battery-segment:nth-child(20n+15) { --pw-wave-col: 14; }
.pw-battery-segment:nth-child(20n+16) { --pw-wave-col: 15; }
.pw-battery-segment:nth-child(20n+17) { --pw-wave-col: 16; }
.pw-battery-segment:nth-child(20n+18) { --pw-wave-col: 17; }
.pw-battery-segment:nth-child(20n+19) { --pw-wave-col: 18; }
.pw-battery-segment:nth-child(20n+20) { --pw-wave-col: 19; }
.pw-battery-segment:nth-child(n+21):nth-child(-n+40) { --pw-wave-row: 1; }
.pw-battery-segment:nth-child(n+41):nth-child(-n+60) { --pw-wave-row: 2; }
.pw-battery-segment:nth-child(n+61):nth-child(-n+80) { --pw-wave-row: 3; }
.pw-battery-segment:nth-child(n+81):nth-child(-n+100) { --pw-wave-row: 4; }
@keyframes pw-battery-wave {
  0%, 38%, 62%, 100% { filter: brightness(0.9); transform: translateY(0); }
  50% { filter: brightness(1.08); transform: translateY(calc(-1 * var(--pw-wave-lift))); }
}
.pw-battery-tile[data-state="unavailable"] .pw-battery-segments { opacity: 0.48; }
.pw-battery-tile[data-state="unavailable"] .pw-battery-segment { filter: none; transform: none; animation: none; }
.pw-battery-tile > .pw-tile-head,
.pw-battery-main { position: relative; z-index: 1; }
.pw-battery-tile .pw-tile-head { color: var(--pw-ink); font-family: var(--pw-font-label-role); letter-spacing: var(--pw-letter-label); text-transform: var(--pw-label-case); }
.pw-battery-tile .pw-tile-head .pw-icon { color: var(--pw-battery-tint); }
.pw-battery-main {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  margin-top: 4px;
}
.pw-battery-reading {
  display: inline-flex;
  align-items: baseline;
  gap: 1px;
  min-width: 0;
  color: var(--pw-ink);
  line-height: 1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.pw-battery-value {
  color: inherit;
  font-family: var(--pw-font-number-role);
  font-size: clamp(calc(var(--pw-fs-xl) * 1.55), 27cqw, calc(var(--pw-fs-xl) * 2.25));
  font-weight: var(--pw-fw-number-role);
  line-height: 1;
  letter-spacing: var(--pw-letter-number);
}
.pw-battery-unit {
  color: var(--pw-ink);
  font-family: var(--pw-font-number-role);
  font-size: clamp(var(--pw-fs-m), 12cqw, calc(var(--pw-fs-xl) * 0.9));
  font-weight: var(--pw-fw-semibold-role);
  line-height: 1;
  letter-spacing: var(--pw-letter-number);
}
.pw-battery-tile[data-state="unavailable"] .pw-battery-value { color: var(--pw-ink); font-weight: var(--pw-fw-body-role); }

/* Runtime: ordinary tile surface unless the UPS is confirmed to be running on battery;
   the active Halcyon role (gradient, active ink and shadow) is scoped to real battery mode. */
.pw-runtime-tile {
  --pw-runtime-ink: var(--pw-ink);
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: calc(5px * var(--halcyon-gap, 1));
  width: 100%;
  min-height: 96px;
  padding: calc(clamp(8px, 8cqw, 11px) * var(--halcyon-pad, 1)) calc(clamp(8px, 9cqw, 13px) * var(--halcyon-pad, 1));
  background-color: var(--pw-surface-tile);
  background-image: none;
  box-shadow: var(--pw-tile-shadow);
  color: var(--pw-runtime-ink);
}
.pw-runtime-tile[data-on-battery="true"] {
  --pw-runtime-ink: var(--pw-active-ink);
  background-color: var(--pw-active-bg);
  background-image: var(--pw-active-gradient);
  box-shadow: var(--pw-active-shadow);
  color: var(--pw-runtime-ink);
}
.pw-runtime-tile[data-state="unavailable"]:not([data-on-battery="true"]) {
  --pw-runtime-ink: var(--pw-ink);
  background-color: var(--pw-surface-tile);
  background-image: none;
  box-shadow: var(--pw-tile-shadow);
  color: var(--pw-ink);
}
.pw-runtime-tile[data-on-battery="true"]:hover:not(:disabled) {
  background-color: var(--pw-active-hover-bg);
  background-image: var(--pw-active-gradient);
}
.pw-runtime-tile[data-state="unavailable"]:not([data-on-battery="true"]):hover:not(:disabled) {
  background-color: var(--pw-surface-raised);
  background-image: none;
  box-shadow: var(--pw-tile-shadow);
}
.pw-runtime-tile[data-on-battery="true"]:active:not(:disabled) {
  background-color: var(--pw-active-pressed-bg);
  background-image: var(--pw-active-gradient);
  box-shadow: var(--pw-well-shadow);
}
.pw-runtime-tile[data-state="unavailable"]:not([data-on-battery="true"]):active:not(:disabled) {
  background-color: var(--pw-surface-pressed);
  background-image: none;
  box-shadow: var(--pw-well-shadow);
}
.pw-runtime-tile .pw-tile-head,
.pw-runtime-tile .pw-runtime-label,
.pw-runtime-tile .pw-runtime-sep,
.pw-runtime-tile .pw-runtime-empty { color: var(--pw-runtime-ink); }
.pw-runtime-main {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-width: 0;
  min-height: 0;
  padding-block: var(--pw-gap);
}
.pw-runtime-clock {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: clamp(2px, 1.2cqw, 5px);
  width: 100%;
  margin: 0;
  color: var(--pw-runtime-ink);
  font-family: var(--pw-font-number-role);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.pw-runtime-part {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 2ch;
}
.pw-runtime-digits,
.pw-runtime-sep,
.pw-runtime-empty {
  font-family: var(--pw-font-number-role);
  font-size: clamp(calc(var(--pw-fs-xl) * 1.55), 11cqw, calc(var(--pw-fs-xl) * 2.1));
  font-weight: var(--pw-fw-number-role);
  line-height: 1;
  letter-spacing: var(--pw-letter-number);
}
.pw-runtime-digits { color: var(--pw-runtime-ink); }
.pw-runtime-sep { flex: none; color: var(--pw-runtime-ink); }
.pw-runtime-label {
  color: var(--pw-runtime-ink);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-xs);
  font-weight: var(--pw-fw-medium-role);
  line-height: 1;
  text-align: center;
  white-space: nowrap;
}
.pw-runtime-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: calc(var(--pw-fs-xl) * 1.55);
  margin: 0;
  color: var(--pw-runtime-ink);
  font-weight: var(--pw-fw-body-role);
}

/* Electrical and battery details: equal compact tiles, no bars, scales or headings */
.pw-tile-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr));
  gap: var(--pw-gap);
  align-items: stretch;
  min-width: 0;
}
.pw-tile-wide { grid-column: 1 / -1; }
.pw-metric-tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: calc(8px * var(--halcyon-gap, 1));
  width: 100%;
  min-height: 84px;
  padding: calc(10px * var(--halcyon-pad, 1)) calc(12px * var(--halcyon-pad, 1));
}
.pw-measure-tile {
  gap: calc(6px * var(--halcyon-gap, 1));
  padding: calc(8px * var(--halcyon-pad, 1));
}
.pw-metric-tile .pw-tile-head { color: var(--pw-ink-muted); }
.pw-measure-tile .pw-tile-head { gap: calc(10px * var(--halcyon-gap, 1)); }
/* Neutral icon discs follow the reference: theme surface and secondary ink, never accent or status colors. */
.pw-icon-well {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 40px;
  height: 40px;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: var(--pw-radius-circle);
  background: var(--pw-surface-well);
  color: var(--pw-ink-secondary);
  box-shadow: var(--pw-well-shadow);
  line-height: 0;
}
.pw-icon-well .pw-icon { width: 18px; height: 18px; --mdc-icon-size: 18px; color: inherit; }
.pw-metric-reading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 3px;
  min-width: 0;
  max-width: 100%;
  color: var(--pw-ink);
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
}
.pw-metric-value {
  min-width: 0;
  max-width: 100%;
  color: inherit;
  font-family: var(--pw-font-number-role);
  font-size: clamp(calc(var(--pw-fs-xl) * 0.95), 11cqw, calc(var(--pw-fs-xl) * 1.4));
  font-weight: var(--pw-fw-number-role);
  line-height: 1.05;
  letter-spacing: var(--pw-letter-number);
  overflow-wrap: anywhere;
}
.pw-metric-unit {
  flex: none;
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-semibold-role);
  line-height: 1.1;
  letter-spacing: var(--pw-letter-label);
}
.pw-metric-tile[data-state="unavailable"] .pw-metric-value,
.pw-metric-tile[data-state="unknown"] .pw-metric-value,
.pw-metric-tile[data-state="missing"] .pw-metric-value,
.pw-metric-tile[data-state="invalid"] .pw-metric-value { color: var(--pw-ink-muted); font-weight: var(--pw-fw-body-role); }
/* Decorative sheen is removed when the user requests more contrast or less transparency. */
@media (prefers-contrast: more), (prefers-reduced-transparency: reduce) {
  .pw-card { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
  .pw-runtime-tile {
    --pw-runtime-ink: var(--pw-ink);
    background-color: var(--pw-surface-tile) !important;
    background-image: none !important;
    box-shadow: var(--pw-tile-shadow) !important;
    color: var(--pw-ink) !important;
  }
}
@media (forced-colors: active) {
  .pw-card { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; box-shadow: none !important; }
  .pw-runtime-tile,
  .pw-runtime-tile[data-state="unavailable"] {
    --pw-runtime-ink: CanvasText !important;
    background-color: Canvas !important;
    background-image: none !important;
    box-shadow: none !important;
    color: CanvasText !important;
  }
  .pw-gauge-tick { stroke: CanvasText !important; }
  .pw-gauge-tick.is-on { stroke: Highlight !important; }
  .pw-connection[data-tone="ok"] .pw-pill-dot,
  .pw-work-status[data-tone="ok"] .pw-pill-dot,
  .pw-battery-health[data-tone="ok"] .pw-pill-dot { background: Highlight; }
  .pw-battery-health[data-tone="danger"] .pw-pill-dot { background: CanvasText; }
  .pw-battery-segment { border: 1px solid CanvasText; background-color: Canvas !important; filter: none !important; transform: none !important; animation: none !important; }
  .pw-battery-segment.is-filled { background-color: CanvasText !important; }
  .pw-battery-tile[data-state="unavailable"] .pw-battery-segments { opacity: 1; }
  .pw-temp-area { fill: Canvas !important; }
  .pw-temp-line, .pw-temp-point { stroke: Highlight !important; }
  .pw-diagnostics { --pw-terminal-bg: Canvas !important; --pw-terminal-well: Canvas !important; --pw-terminal-border: CanvasText !important; --pw-terminal-rule: CanvasText !important; --pw-terminal-hover: Highlight !important; --pw-terminal-active: Highlight !important; --pw-terminal-chevron: Canvas !important; --pw-terminal-label: CanvasText !important; --pw-terminal-title: CanvasText !important; --pw-terminal-value: CanvasText !important; --pw-terminal-accent: CanvasText !important; --pw-terminal-focus: Highlight !important; --pw-terminal-danger: CanvasText !important; background: Canvas !important; box-shadow: none !important; }
  .pw-terminal-row-interactive:hover:not(:disabled), .pw-terminal-row-interactive:active:not(:disabled) { color: HighlightText; }
  .pw-terminal-row-interactive:hover:not(:disabled) .pw-terminal-key, .pw-terminal-row-interactive:hover:not(:disabled) .pw-terminal-value, .pw-terminal-row-interactive:active:not(:disabled) .pw-terminal-key, .pw-terminal-row-interactive:active:not(:disabled) .pw-terminal-value { color: HighlightText; }
}

/* Temperature tile — WANAS Adaptive ΔT pattern: bubble header, dominant value, accent chart behind lower area */
.pw-temp-tile {
  --pw-temp-graph-color: var(--pw-accent-text);
  grid-column: 1 / -1;
  justify-content: flex-start;
  gap: calc(6px * var(--halcyon-gap, 1));
  min-height: 132px;
  padding: calc(clamp(8px, 8cqw, 11px) * var(--halcyon-pad, 1)) calc(clamp(8px, 9cqw, 13px) * var(--halcyon-pad, 1));
  padding-bottom: calc(28px * var(--halcyon-pad, 1));
  overflow: hidden;
}
.pw-temp-tile[data-state="unavailable"] { --pw-temp-graph-color: var(--pw-ink-muted); }
.pw-temp-point { fill: none; stroke: var(--pw-temp-graph-color); stroke-width: 2; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.pw-temp-tile > *:not(.pw-temp-graph) { position: relative; z-index: 1; }
.pw-temp-tile .pw-tile-head {
  display: flex;
  align-items: center;
  gap: calc(10px * var(--halcyon-gap, 1));
  width: 100%;
  min-width: 0;
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-medium-role);
  line-height: var(--pw-lh-condensed);
  letter-spacing: var(--pw-letter-label);
  text-transform: var(--pw-label-case);
}
.pw-delta-bubble {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--pw-radius-circle);
  color: var(--pw-ink-secondary);
  background: var(--pw-surface-well);
  box-shadow: var(--pw-well-shadow);
}
.pw-delta-bubble .pw-icon { width: 18px; height: 18px; --mdc-icon-size: 18px; color: inherit; }
.pw-temp-tile .pw-tile-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow-wrap: normal;
}
.pw-temp-reading {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  min-width: 0;
  max-width: 100%;
  color: var(--pw-ink);
  line-height: 1.1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.pw-temp-value {
  color: inherit;
  font-family: var(--pw-font-number-role);
  font-size: clamp(calc(var(--pw-fs-xl) * 1.1), 22cqw, var(--pw-fs-4xl, 32px));
  font-weight: var(--pw-fw-number-role);
  line-height: 1.1;
  letter-spacing: var(--pw-letter-number);
}
.pw-temp-unit {
  margin-left: 1px;
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: calc(var(--pw-fs-m) * 1.0714285714);
  font-weight: var(--pw-fw-medium-role);
  line-height: 1.1;
  letter-spacing: var(--pw-letter-label);
}
.pw-temp-tile[data-state="unavailable"] .pw-temp-value { color: var(--pw-ink-muted); font-weight: var(--pw-fw-body-role); }
.pw-temp-graph {
  position: absolute;
  z-index: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: block;
  width: 100%;
  height: max(22px, min(38%, calc(100% - 96px)));
  color: var(--pw-temp-graph-color);
  pointer-events: none;
}
.pw-temp-area { fill: color-mix(in srgb, var(--pw-temp-graph-color) 14%, transparent); }
.pw-temp-line {
  fill: none;
  stroke: var(--pw-temp-graph-color);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}

/* Multi-phase table, rendered only for multiphase devices */
.pw-phases {
  display: flex;
  flex-direction: column;
  gap: calc(6px * var(--halcyon-gap, 1));
  width: 100%;
  min-width: 0;
  padding: calc(10px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1));
  border-radius: var(--pw-radius-tile);
  background: var(--pw-surface-tile);
  box-shadow: var(--pw-tile-shadow);
}
.pw-elec-table { --pw-phase-count: 1; display: flex; flex-direction: column; gap: 4px; width: 100%; min-width: 0; }
.pw-elec-row {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) repeat(var(--pw-phase-count, 1), minmax(0, 1fr));
  gap: 4px calc(6px * var(--halcyon-gap, 1));
  align-items: center;
  min-width: 0;
}
.pw-elec-head {
  padding: 0 calc(6px * var(--halcyon-pad, 1)) calc(3px * var(--halcyon-pad, 1));
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-xs);
  font-weight: var(--pw-fw-semibold-role);
  letter-spacing: var(--pw-letter-label);
  text-align: right;
  text-transform: var(--pw-label-case);
}
.pw-elec-label {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: calc(6px * var(--halcyon-pad, 1)) calc(2px * var(--halcyon-pad, 1));
  color: var(--pw-ink-muted);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-s);
  font-weight: var(--pw-fw-medium-role);
  line-height: 1.25;
  letter-spacing: var(--pw-letter-label);
  text-transform: var(--pw-label-case);
  overflow-wrap: anywhere;
}
.pw-elec-cell {
  appearance: none;
  min-width: 0;
  padding: calc(7px * var(--halcyon-pad, 1)) calc(6px * var(--halcyon-pad, 1));
  border: 0;
  border-radius: var(--pw-radius-small);
  background: var(--pw-surface-well);
  color: var(--pw-ink);
  font-family: var(--pw-font-number-role);
  font-size: var(--pw-fs-s);
  font-weight: var(--pw-fw-number-role);
  font-variant-numeric: tabular-nums;
  letter-spacing: var(--pw-letter-number);
  text-align: right;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}
.pw-elec-cell:hover:not(:disabled) { background: var(--pw-surface-raised); }
.pw-elec-cell:active:not(:disabled) { background: var(--pw-surface-pressed); box-shadow: var(--pw-well-shadow); }
.pw-elec-cell:disabled { cursor: default; }
.pw-elec-cell[data-state="unavailable"] { color: var(--pw-ink-muted); }

/* Diagnostics: a native theme panel with functional disclosure and interactive rows. */
.pw-diagnostics {
  --pw-terminal-bg: var(--pw-surface-tile);
  --pw-terminal-well: var(--pw-surface-well);
  --pw-terminal-border: var(--pw-line);
  --pw-terminal-rule: var(--pw-line);
  --pw-terminal-hover: var(--pw-surface-raised);
  --pw-terminal-active: var(--pw-surface-pressed);
  --pw-terminal-chevron: var(--pw-surface-raised);
  --pw-terminal-label: var(--pw-ink-muted);
  --pw-terminal-title: var(--pw-ink-strong);
  --pw-terminal-value: var(--pw-ink);
  --pw-terminal-accent: var(--pw-accent-text);
  --pw-terminal-focus: var(--pw-focus);
  --pw-terminal-danger: var(--pw-ink-strong);
  min-width: 0;
  border-radius: var(--pw-radius-tile);
  background: var(--pw-terminal-bg);
  box-shadow: var(--pw-tile-shadow);
}
.pw-diag-summary {
  display: flex;
  align-items: center;
  gap: calc(10px * var(--halcyon-gap, 1));
  min-height: 56px;
  padding: calc(10px * var(--halcyon-pad, 1)) calc(14px * var(--halcyon-pad, 1));
  border: 0;
  border-radius: var(--pw-radius-tile);
  background: var(--pw-terminal-bg);
  color: var(--pw-terminal-title);
  font-family: var(--pw-font-display-role);
  font-size: var(--pw-fs-m);
  font-weight: var(--pw-fw-title-role);
  line-height: var(--pw-lh-condensed);
  letter-spacing: var(--pw-letter-display);
  list-style: none;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}
.pw-diag-summary:hover { background: var(--pw-terminal-hover); }
.pw-diag-summary::-webkit-details-marker { display: none; }
.pw-diag-summary:focus-visible { outline: 2px solid var(--pw-terminal-focus); outline-offset: 2px; }
.pw-terminal-prompt {
  flex: none;
  color: var(--pw-terminal-accent);
  font-family: var(--pw-font-code-role);
  font-weight: var(--pw-fw-bold-role);
  letter-spacing: -0.04em;
}
.pw-diag-summary-title { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.pw-summary-chevron {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 28px;
  height: 28px;
  margin-left: auto;
  border-radius: var(--pw-radius-circle);
  background: var(--pw-terminal-chevron);
  color: var(--pw-terminal-title);
  box-shadow: var(--pw-well-shadow);
}
.pw-summary-chevron .pw-icon { width: 18px; height: 18px; --mdc-icon-size: 18px; }
.pw-diagnostics[open] > .pw-diag-summary { border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
.pw-diagnostics[open] > .pw-diag-summary .pw-summary-chevron { transform: rotate(180deg); }
.pw-diagnostics-body { min-width: 0; }
.pw-terminal {
  min-width: 0;
  padding: calc(13px * var(--halcyon-pad, 1)) calc(10px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1));
  border: 0;
  border-top: var(--pw-line-width) solid var(--pw-terminal-rule);
  border-radius: 0 0 var(--pw-radius-tile) var(--pw-radius-tile);
  background: var(--pw-terminal-well);
  color: var(--pw-terminal-label);
  font-family: var(--pw-font-body-role);
  font-size: var(--pw-fs-s);
  line-height: 1.45;
  overflow: hidden;
}
.pw-terminal-group { min-width: 0; }
.pw-terminal-group + .pw-terminal-group {
  margin-top: calc(11px * var(--halcyon-gap, 1));
  padding-top: calc(10px * var(--halcyon-gap, 1));
  border-top: 1px solid var(--pw-terminal-rule);
}
.pw-terminal-section-title {
  margin: 0 0 5px;
  padding: 0 calc(6px * var(--halcyon-pad, 1));
  color: var(--pw-terminal-label);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-xs);
  font-weight: var(--pw-fw-semibold-role);
  line-height: var(--pw-lh-condensed);
  letter-spacing: var(--pw-letter-label);
  text-transform: var(--pw-label-case);
  overflow-wrap: anywhere;
}
.pw-terminal-rows { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.pw-terminal-row {
  display: grid;
  grid-template-columns: minmax(112px, 43%) minmax(0, 1fr);
  align-items: baseline;
  gap: calc(10px * var(--halcyon-gap, 1));
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: calc(4px * var(--halcyon-pad, 1)) calc(6px * var(--halcyon-pad, 1));
  border: 0;
  border-radius: var(--pw-radius-small);
  background: transparent;
  color: var(--pw-terminal-label);
  font: inherit;
  line-height: inherit;
  text-align: left;
}
.pw-terminal-key {
  min-width: 0;
  color: var(--pw-terminal-label);
  font-family: var(--pw-font-label-role);
  font-size: var(--pw-fs-xs);
  font-weight: var(--pw-fw-medium-role);
  line-height: 1.45;
  letter-spacing: var(--pw-letter-label);
  text-transform: var(--pw-label-case);
  overflow-wrap: anywhere;
}
.pw-terminal-value {
  min-width: 0;
  color: var(--pw-terminal-value);
  font-family: var(--pw-font-number-role);
  font-size: var(--pw-fs-s);
  font-weight: var(--pw-fw-number-role);
  font-variant-numeric: tabular-nums;
  letter-spacing: var(--pw-letter-number);
  overflow-wrap: anywhere;
}
.pw-terminal-row-interactive { min-height: 32px; cursor: pointer; transition: background-color 0.16s ease; }
.pw-terminal-row-interactive:hover:not(:disabled) { background: var(--pw-terminal-hover); }
.pw-terminal-row-interactive:active:not(:disabled) { background: var(--pw-terminal-active); }
.pw-terminal-row-interactive:active:not(:disabled) .pw-terminal-key,
.pw-terminal-row-interactive:active:not(:disabled) .pw-terminal-value { color: var(--pw-terminal-title); }
.pw-terminal-row-interactive:focus-visible { outline: 2px solid var(--pw-terminal-focus); outline-offset: -2px; }
.pw-terminal-row-interactive:disabled { cursor: default; }
.pw-terminal-row[data-state="unavailable"] .pw-terminal-value,
.pw-terminal-row[data-state="unknown"] .pw-terminal-value,
.pw-terminal-row[data-state="missing"] .pw-terminal-value,
.pw-terminal-row[data-state="invalid"] .pw-terminal-value { color: var(--pw-terminal-label); font-weight: var(--pw-fw-body-role); }
.pw-terminal-row[data-tone="danger"] .pw-terminal-value { color: var(--pw-terminal-danger); font-weight: var(--pw-fw-semibold-role); }

/* Empty state: readable when no own entities are configured */
.pw-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(8px * var(--halcyon-gap, 1));
  padding: calc(22px * var(--halcyon-pad, 1)) calc(14px * var(--halcyon-pad, 1));
  border: 0;
  border-radius: var(--pw-radius-tile);
  background: var(--pw-surface-tile);
  box-shadow: var(--pw-tile-shadow);
  text-align: center;
}
.pw-state-icon { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border-radius: var(--pw-radius-circle); color: var(--pw-ink-secondary); background: var(--pw-surface-well); box-shadow: var(--pw-well-shadow); }
.pw-state-icon .pw-icon { width: 23px; height: 23px; --mdc-icon-size: 23px; }
.pw-state-title { margin: 0; color: var(--pw-ink-strong); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-l); font-weight: var(--pw-fw-semibold-role); line-height: var(--pw-lh-condensed); letter-spacing: var(--pw-letter-display); }
.pw-state-body { margin: 0; max-width: 420px; color: var(--pw-ink-muted); font-size: var(--pw-fs-s); line-height: var(--pw-lh-normal); }

/* Focus visibility */
button:focus-visible,
summary:focus-visible {
  outline: 2px solid var(--pw-focus);
  outline-offset: 2px;
}
.pw-runtime-tile[data-on-battery="true"]:focus-visible { outline-color: var(--pw-active-ink); }

/* The card itself is the query container: no viewport breakpoints or JavaScript resize handlers.
   The main pair stays side by side at 280 px and reflows to one column below that width. */
@container pw-card (max-width: 279px) {
  .pw-visual-grid { grid-template-columns: minmax(0, 1fr); }
  .pw-load-tile,
  .pw-battery-tile { min-height: 124px; }
}

/* Each data tile is its own local container. A narrow load tile puts its label
   on a full row, then aligns the reading and a smaller native gauge beneath it. */
@container pw-tile (max-width: 150px) {
  .pw-load-tile .pw-tile-head {
    grid-column: 1 / -1;
    grid-row: 1;
    font-size: clamp(var(--pw-fs-s), 11cqw, var(--pw-fs-m));
    line-height: var(--pw-lh-condensed);
  }
  .pw-load-tile .pw-tile-name { overflow-wrap: anywhere; }
  .pw-load-tile .pw-load-reading { grid-column: 1; grid-row: 2; align-self: end; }
  .pw-load-tile .pw-gauge-wrap {
    width: clamp(44px, 42cqw, 64px);
  }
}

/* Terminal rows keep technical labels and values apart when the card is phone-sized. */
@container pw-card (max-width: 360px) {
  .pw-terminal-row { grid-template-columns: minmax(0, 1fr); gap: 1px; }
  .pw-terminal-key { line-height: 1.3; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
  .pw-load-tile:active:not(:disabled),
  .pw-battery-tile:active:not(:disabled),
  .pw-runtime-tile:active:not(:disabled),
  .pw-metric-tile:active:not(:disabled) { transform: none; }
  .pw-battery-segment { filter: none !important; transform: none !important; animation: none !important; }
}

/* Editor styles. Home Assistant owns the only card preview outside this shadow root. */

.pw-editor, .pw-editor * { box-sizing: border-box; }
.pw-editor { display: block; width: 100%; min-width: 0; container-type: inline-size; container-name: pw-editor; color: var(--pw-ink); font-family: var(--pw-font-body-role); font-size: var(--pw-fs-m); line-height: 1.4; }
.pw-editor h3 { margin: 0 0 calc(14px * var(--halcyon-gap, 1)); color: var(--pw-ink); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-l); font-weight: var(--pw-fw-title-role); line-height: 1.3; letter-spacing: var(--pw-letter-display); overflow-wrap: anywhere; }
.pw-editor h4 { margin: 0; color: var(--pw-ink); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-m); font-weight: var(--pw-fw-semibold-role); line-height: 1.3; overflow-wrap: anywhere; }
.pw-editor h5 { margin: 0; color: var(--pw-ink); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-s); font-weight: var(--pw-fw-semibold-role); line-height: 1.3; overflow-wrap: anywhere; }
.pw-editor-controls { display: flex; flex-direction: column; gap: calc(14px * var(--halcyon-gap, 1)); width: 100%; min-width: 0; }
.pw-editor-panel { display: flex; flex-direction: column; gap: calc(12px * var(--halcyon-gap, 1)); width: 100%; min-width: 0; padding: calc(14px * var(--halcyon-pad, 1)); border: var(--pw-line-width) solid var(--pw-line); border-radius: var(--pw-radius-control); background: var(--pw-card-bg); box-shadow: var(--pw-tile-shadow); }
.pw-editor-section-head { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.pw-editor .pw-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.pw-editor .pw-field > label { color: var(--pw-ink); font-size: var(--pw-fs-s); font-weight: var(--pw-fw-semibold-role); }
.pw-editor input[type="text"], .pw-editor select { box-sizing: border-box; width: 100%; min-width: 0; min-height: 40px; padding: calc(9px * var(--halcyon-pad, 1)) calc(10px * var(--halcyon-pad, 1)); border: var(--pw-line-width) solid var(--pw-line); border-radius: calc(var(--pw-radius-control) * 0.8); background: var(--pw-card-bg); color: var(--pw-ink); font: inherit; }
.pw-editor input[type="text"]::placeholder { color: var(--pw-ink-muted); opacity: 1; }
.pw-editor input[type="text"]:hover, .pw-editor select:hover { border-color: color-mix(in srgb, var(--pw-ink) 34%, var(--pw-line)); }
.pw-editor input[type="text"]:focus-visible, .pw-editor select:focus-visible, .pw-editor input[type="checkbox"]:focus-visible, .pw-editor summary:focus-visible { outline: 2px solid var(--pw-accent-text); outline-offset: 2px; }
.pw-editor .pw-hint { margin: 0; color: var(--pw-ink-muted); font-size: var(--pw-fs-s); line-height: 1.45; overflow-wrap: anywhere; }
.pw-visibility-groups { display: flex; flex-direction: column; gap: calc(8px * var(--halcyon-gap, 1)); min-width: 0; }
.pw-editor .pw-visibility-group { min-width: 0; padding: 0; overflow: clip; border: var(--pw-line-width) solid var(--pw-line); border-radius: calc(var(--pw-radius-control) * 0.9); background: var(--pw-surface-tile); }
.pw-editor .pw-visibility-group > summary { display: flex; align-items: center; gap: calc(8px * var(--halcyon-gap, 1)); min-height: 40px; padding: calc(8px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1)); color: var(--pw-ink); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-s); font-weight: var(--pw-fw-semibold-role); cursor: pointer; }
.pw-editor .pw-visibility-group > summary::marker { color: var(--pw-accent-text); }
.pw-visibility-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 0 calc(6px * var(--halcyon-pad, 1)) calc(6px * var(--halcyon-pad, 1)); }
.pw-editor .pw-vis-row { display: flex; align-items: center; gap: calc(10px * var(--halcyon-gap, 1)); width: 100%; min-width: 0; min-height: 44px; padding: calc(6px * var(--halcyon-pad, 1)) calc(7px * var(--halcyon-pad, 1)); border: 1px solid transparent; border-radius: calc(var(--pw-radius-control) * 0.55); color: var(--pw-ink); font-size: var(--pw-fs-s); font-weight: var(--pw-fw-medium-role); line-height: 1.3; cursor: pointer; }
.pw-editor .pw-vis-row:hover { background: color-mix(in srgb, var(--pw-ink) 6%, transparent); }
.pw-editor .pw-vis-row input[type="checkbox"] { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--pw-accent-text); cursor: pointer; }
.pw-vis-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1 1 auto; }
.pw-vis-name { min-width: 0; color: var(--pw-ink); font-weight: var(--pw-fw-medium-role); overflow-wrap: anywhere; }
.pw-vis-role { min-width: 0; color: var(--pw-ink-muted); font-family: var(--pw-font-code-role); font-size: var(--pw-fs-xs); font-weight: var(--pw-fw-body-role); overflow-wrap: anywhere; }
.pw-editor .pw-vis-tile-row { flex-wrap: wrap; gap: calc(6px * var(--halcyon-gap, 1)) calc(10px * var(--halcyon-gap, 1)); padding-top: calc(8px * var(--halcyon-pad, 1)); padding-bottom: calc(8px * var(--halcyon-pad, 1)); }
.pw-vis-mode-field { display: flex; flex-direction: column; align-items: stretch; gap: 3px; flex: 1 1 138px; min-width: 124px; max-width: 100%; }
.pw-vis-mode-caption { color: var(--pw-ink); font-size: var(--pw-fs-xs); font-weight: var(--pw-fw-medium-role); line-height: 1.25; }
.pw-editor .pw-vis-mode { min-height: 36px; padding: calc(6px * var(--halcyon-pad, 1)) calc(8px * var(--halcyon-pad, 1)); font-size: var(--pw-fs-s); }
.pw-editor .pw-vis-section-row { margin-bottom: 3px; border-color: var(--pw-line); background: color-mix(in srgb, var(--pw-card-bg) 78%, transparent); }
.pw-editor .pw-vis-section-row .pw-vis-name { font-weight: var(--pw-fw-semibold-role); }
/* Order controls use native buttons and token-derived surfaces, not private theme styles. */
.pw-order-toolbar { display: flex; min-width: 0; }
.pw-order-reset { appearance: none; display: inline-flex; align-items: center; justify-content: center; min-height: 40px; max-width: 100%; padding: calc(8px * var(--halcyon-pad, 1)) calc(12px * var(--halcyon-pad, 1)); border: var(--pw-line-width) solid var(--pw-line); border-radius: calc(var(--pw-radius-control) * 0.8); background: var(--pw-surface-tile); color: var(--pw-ink); box-shadow: var(--pw-well-shadow); font: inherit; font-size: var(--pw-fs-s); font-weight: var(--pw-fw-semibold-role); line-height: 1.3; text-align: center; white-space: normal; cursor: pointer; transition: background-color 0.16s ease, border-color 0.16s ease; }
.pw-order-reset:hover:not(:disabled), .pw-order-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--pw-accent-text) 11%, var(--pw-card-bg)); border-color: color-mix(in srgb, var(--pw-accent-text) 45%, var(--pw-line)); }
.pw-order-reset:active:not(:disabled), .pw-order-btn:active:not(:disabled) { background: color-mix(in srgb, var(--pw-accent-text) 18%, var(--pw-card-bg)); }
.pw-order-reset:focus-visible, .pw-order-btn:focus-visible { outline: 2px solid var(--pw-accent-text); outline-offset: 2px; }
.pw-order-reset:disabled, .pw-order-btn:disabled { opacity: 0.38; cursor: default; }
.pw-order-groups { display: flex; flex-direction: column; gap: calc(9px * var(--halcyon-gap, 1)); min-width: 0; }
.pw-order-group { position: relative; min-width: 0; overflow: clip; border: var(--pw-line-width) solid var(--pw-line); border-radius: calc(var(--pw-radius-control) * 0.9); background: var(--pw-surface-tile); box-shadow: var(--pw-well-shadow); transition: border-color 0.16s ease; }
.pw-order-group.is-drop-target-section { border-color: color-mix(in srgb, var(--pw-accent-text) 55%, var(--pw-line)); }
.pw-order-group-title { padding: calc(9px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1)); background: color-mix(in srgb, var(--pw-card-bg) 58%, transparent); }
.pw-order-list { list-style: none; display: flex; flex-direction: column; gap: 0; min-width: 0; margin: 0; padding: 0; }
.pw-order-row { position: relative; display: flex; align-items: center; gap: calc(6px * var(--halcyon-gap, 1)); min-width: 0; min-height: 52px; padding: calc(5px * var(--halcyon-pad, 1)) calc(6px * var(--halcyon-pad, 1)) calc(5px * var(--halcyon-pad, 1)) calc(4px * var(--halcyon-pad, 1)); border-top: var(--pw-line-width) solid var(--pw-line); color: var(--pw-ink); background: transparent; transition: background-color 0.16s ease, opacity 0.16s ease; }
.pw-order-row.is-hidden-tile { background: var(--pw-card-bg); }
.pw-order-row.is-dragging { opacity: 0.48; }
.pw-order-row.is-drop-target { background: color-mix(in srgb, var(--pw-accent-text) 12%, var(--pw-surface-tile)); }
.pw-order-row.is-drop-before::before,
.pw-order-row.is-drop-after::after { content: ""; position: absolute; z-index: 2; left: 6px; right: 6px; height: 3px; border-radius: var(--pw-radius-pill); background: var(--pw-accent-text); pointer-events: none; }
.pw-order-row.is-drop-before::before { top: 0; }
.pw-order-row.is-drop-after::after { bottom: 0; }
.pw-order-dropzone { display: flex; align-items: center; justify-content: center; min-height: 36px; padding: calc(7px * var(--halcyon-pad, 1)) calc(10px * var(--halcyon-pad, 1)); border-top: var(--pw-line-width) dashed var(--pw-line); color: var(--pw-ink-muted); font-size: var(--pw-fs-xs); font-weight: var(--pw-fw-medium-role); line-height: 1.3; text-align: center; transition: background-color 0.16s ease, color 0.16s ease; }
.pw-order-dropzone.is-drop-target { outline: 2px dashed var(--pw-accent-text); outline-offset: -4px; background: color-mix(in srgb, var(--pw-accent-text) 12%, var(--pw-card-bg)); color: var(--pw-ink); }
.pw-order-handle { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 32px; min-height: 40px; border-radius: calc(var(--pw-radius-control) * 0.5); color: var(--pw-ink-muted); font-family: var(--pw-font-code-role); font-size: var(--pw-fs-m); font-weight: var(--pw-fw-body-role); line-height: 1; letter-spacing: -0.12em; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.pw-order-handle:hover { color: var(--pw-ink); background: color-mix(in srgb, var(--pw-ink) 8%, transparent); }
.pw-order-handle:active { cursor: grabbing; }
.pw-order-copy { display: flex; flex-direction: column; gap: 1px; flex: 1 1 auto; min-width: 0; }
.pw-order-name { min-width: 0; color: var(--pw-ink); font-size: var(--pw-fs-s); font-weight: var(--pw-fw-medium-role); line-height: 1.3; overflow-wrap: anywhere; }
.pw-order-role { display: block; min-width: 0; color: var(--pw-ink-muted); font-family: var(--pw-font-code-role); font-size: var(--pw-fs-xs); font-weight: var(--pw-fw-body-role); line-height: 1.3; overflow-wrap: anywhere; }
.pw-order-hidden { flex: none; max-width: 7em; padding: calc(2px * var(--halcyon-pad, 1)) calc(6px * var(--halcyon-pad, 1)); border-radius: var(--pw-radius-control); background: color-mix(in srgb, var(--pw-ink) 9%, transparent); color: var(--pw-ink); font-size: var(--pw-fs-xs); font-weight: var(--pw-fw-medium-role); line-height: 1.3; text-align: center; }
.pw-order-btn { appearance: none; flex: none; display: inline-grid; place-items: center; width: 40px; height: 40px; padding: 0; border: var(--pw-line-width) solid var(--pw-line); border-radius: calc(var(--pw-radius-control) * 0.65); background: var(--pw-card-bg); color: var(--pw-ink); box-shadow: var(--pw-well-shadow); font-family: var(--pw-font-body-role); font-size: var(--pw-fs-l); font-weight: var(--pw-fw-semibold-role); line-height: 1; cursor: pointer; transition: background-color 0.16s ease, border-color 0.16s ease; }
.pw-order-live { margin: 0; min-height: 1.45em; color: var(--pw-ink-muted); font-size: var(--pw-fs-s); line-height: 1.45; overflow-wrap: anywhere; }
.pw-editor .pw-editor-advanced { min-width: 0; padding: 0; overflow: clip; border: var(--pw-line-width) solid var(--pw-line); border-radius: var(--pw-radius-control); background: var(--pw-card-bg); }
.pw-editor .pw-editor-advanced > summary { display: flex; flex-direction: column; gap: 2px; padding: calc(12px * var(--halcyon-pad, 1)) calc(14px * var(--halcyon-pad, 1)); cursor: pointer; }
.pw-editor .pw-editor-advanced > summary::marker { color: var(--pw-accent-text); }
.pw-advanced-kicker { color: var(--pw-ink-muted); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-xs); font-weight: var(--pw-fw-semibold-role); letter-spacing: var(--pw-letter-label); text-transform: var(--pw-label-case); }
.pw-advanced-title { color: var(--pw-ink); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-m); font-weight: var(--pw-fw-semibold-role); }
.pw-mapping-content { display: flex; flex-direction: column; gap: calc(10px * var(--halcyon-gap, 1)); min-width: 0; padding: 0 calc(14px * var(--halcyon-pad, 1)) calc(14px * var(--halcyon-pad, 1)); }
.pw-mapping-description { margin: 0; color: var(--pw-ink); font-size: var(--pw-fs-s); line-height: 1.55; white-space: pre-line; overflow-wrap: anywhere; }
.pw-mapping-override { margin: 0; padding: calc(9px * var(--halcyon-pad, 1)) calc(10px * var(--halcyon-pad, 1)); border-inline-start: 3px solid var(--pw-accent-text); border-radius: calc(var(--pw-radius-control) * 0.5); background: color-mix(in srgb, var(--pw-accent-text) 8%, var(--pw-card-bg)); color: var(--pw-ink); font-size: var(--pw-fs-s); line-height: 1.5; overflow-wrap: anywhere; }
.pw-editor .pw-mapping-group { min-width: 0; padding: 0; overflow: clip; border: var(--pw-line-width) solid var(--pw-line); border-radius: calc(var(--pw-radius-control) * 0.85); background: var(--pw-surface-tile); }
.pw-editor .pw-mapping-group > summary { display: flex; align-items: center; min-height: 40px; padding: calc(8px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1)); color: var(--pw-ink); font-family: var(--pw-font-display-role); font-size: var(--pw-fs-s); font-weight: var(--pw-fw-semibold-role); cursor: pointer; }
.pw-editor .pw-mapping-group > summary::marker { color: var(--pw-accent-text); }
.pw-mapping-rows { display: flex; flex-direction: column; min-width: 0; }
.pw-editor .pw-editor-row { display: flex; flex-direction: column; gap: calc(6px * var(--halcyon-gap, 1)); min-width: 0; padding: calc(10px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1)); border-top: var(--pw-line-width) solid var(--pw-line); }
.pw-editor .pw-editor-row > label { display: flex; flex-direction: column; gap: 1px; min-width: 0; color: var(--pw-ink); font-size: var(--pw-fs-s); font-weight: var(--pw-fw-semibold-role); overflow-wrap: anywhere; }
.pw-map-name { color: var(--pw-ink); }
.pw-map-technical { display: block; min-width: 0; color: var(--pw-ink-muted); font-family: var(--pw-font-code-role); font-size: var(--pw-fs-xs); font-weight: var(--pw-fw-body-role); overflow-wrap: anywhere; }
/* Container queries follow the actual editor pane in HA, not the browser window. */
@container pw-editor (max-width: 420px) {
  .pw-editor-panel { padding: calc(11px * var(--halcyon-pad, 1)); }
  .pw-mapping-content { padding: 0 calc(10px * var(--halcyon-pad, 1)) calc(11px * var(--halcyon-pad, 1)); }
  .pw-order-row { gap: 4px; padding-inline: calc(2px * var(--halcyon-pad, 1)); }
  .pw-order-handle { width: 32px; }
  .pw-order-btn { width: 40px; }
}
@media (forced-colors: active) {
  .pw-editor .pw-visibility-group, .pw-editor .pw-editor-advanced, .pw-editor .pw-mapping-group, .pw-editor-panel, .pw-order-group, .pw-order-row, .pw-order-btn, .pw-order-reset, .pw-order-dropzone { border-color: CanvasText; background: Canvas; color: CanvasText; }
  .pw-editor .pw-vis-row:hover { background: Highlight; color: HighlightText; }
  .pw-order-group.is-drop-target-section { border-color: Highlight; }
  .pw-order-row.is-drop-target, .pw-order-dropzone.is-drop-target { outline: 2px dashed Highlight; outline-offset: -2px; background: Canvas; color: CanvasText; }
  .pw-order-row.is-drop-before::before, .pw-order-row.is-drop-after::after { background: Highlight; }
}
`;
/* ------------------------------------------------------------------------- */
/*                               DOM helpers                                 */
/* ------------------------------------------------------------------------- */

function createElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.setAttribute("class", className);
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function createIcon(icon, className) {
  const node = document.createElement("ha-icon");
  node.setAttribute("class", className ? `pw-icon ${className}` : "pw-icon");
  node.setAttribute("icon", icon);
  node.setAttribute("aria-hidden", "true");
  return node;
}

function createBubble(icon, className) {
  const bubble = createElement("span", className ? `pw-bubble ${className}` : "pw-bubble");
  append(bubble, createIcon(icon));
  return bubble;
}

function createSvgNode(tag, attrs) {
  const ns = "http://www.w3.org/2000/svg";
  const node = typeof document.createElementNS === "function"
    ? document.createElementNS(ns, tag)
    : document.createElement(tag);
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) setAttr(node, name, value);
  }
  return node;
}

function setNodeText(node, value) {
  if (!node) return;
  const next = value === undefined || value === null ? UNKNOWN_VALUE : String(value);
  if (node.textContent !== next) node.textContent = next;
}

function append(parent, ...children) {
  for (const child of children) {
    if (child === null || child === undefined) continue;
    parent.appendChild(child);
  }
  return parent;
}

function setAttr(node, name, value) {
  if (!node) return;
  const text = value === undefined || value === null ? "" : String(value);
  if (typeof node.getAttribute === "function" && node.getAttribute(name) === text) return;
  node.setAttribute(name, text);
}

function removeAttr(node, name) {
  if (!node) return;
  if (typeof node.hasAttribute === "function" && !node.hasAttribute(name)) return;
  node.removeAttribute(name);
}

function toggleHidden(node, hidden) {
  if (!node) return;
  setHiddenAttribute(node, Boolean(hidden));
}

function setHiddenAttribute(node, hidden) {
  if (!node) return;
  const currentlyHidden = typeof node.hasAttribute === "function" && node.hasAttribute("hidden");
  if (hidden === currentlyHidden) return;
  if (hidden) node.setAttribute("hidden", "");
  else node.removeAttribute("hidden");
}

function setButtonEnabled(node, enabled) {
  if (!node) return;
  if (enabled) {
    if (typeof node.hasAttribute === "function" && node.hasAttribute("disabled")) {
      node.removeAttribute("disabled");
    }
    if ("disabled" in node) node.disabled = false;
  } else {
    if (typeof node.hasAttribute === "function" && !node.hasAttribute("disabled")) {
      node.setAttribute("disabled", "");
    }
    if ("disabled" in node) node.disabled = true;
  }
}

function setStyleProperty(node, property, value) {
  if (!node || !node.style || typeof node.style.setProperty !== "function") return;
  const next = String(value);
  if (typeof node.style.getPropertyValue === "function" && node.style.getPropertyValue(property) === next) return;
  node.style.setProperty(property, next);
}

function toggleClass(node, className, active) {
  if (!node) return;
  const current = typeof node.getAttribute === "function" ? (node.getAttribute("class") || "") : "";
  const names = new Set(current.split(/\s+/).filter(Boolean));
  if (active) names.add(className);
  else names.delete(className);
  const next = Array.from(names).join(" ");
  if (next !== current) setAttr(node, "class", next);
}

/* ------------------------------------------------------------------------- */
/*                             View building                                 */
/* ------------------------------------------------------------------------- */

const ELECTRICAL_ROWS = [
  { key: "input_voltage", labelKey: "label.input_voltage", icon: "mdi:flash" },
  { key: "output_voltage", labelKey: "label.output_voltage", icon: "mdi:flash" },
  { key: "output_current", labelKey: "label.output_current", icon: "mdi:current-ac" },
  { key: "output_real_power", labelKey: "label.output_real_power", icon: "mdi:flash" },
  { key: "output_apparent_power", labelKey: "label.output_apparent_power", icon: "mdi:flash" },
  { key: "output_load", labelKey: "label.output_load", icon: "mdi:gauge" },
];

const BATTERY_TILE_DEFS = [
  { role: "battery_test_result", icon: "mdi:battery-check" },
  { role: "battery_voltage_positive", icon: "mdi:battery-plus" },
  { role: "battery_voltage_negative", icon: "mdi:battery-minus" },
];

const DIAGNOSTIC_DEVICE_DEFS = [
  { role: "manufacturer", icon: "mdi:factory", meta: true },
  { role: "model", icon: "mdi:information-outline", meta: true },
  { role: "firmware", icon: "mdi:chip", meta: true },
  { role: "serial_number", icon: "mdi:identifier", meta: true },
  { role: "topology", icon: "mdi:server-network", meta: true },
];

const DIAGNOSTIC_NOMINAL_DEFS = [
  { role: "rated_apparent_power", icon: "mdi:flash", meta: true },
  { role: "rated_active_power", icon: "mdi:flash-outline", meta: true },
  { role: "nominal_output_voltage", icon: "mdi:flash", meta: true },
  { role: "nominal_output_frequency", icon: "mdi:sine-wave", meta: true },
  { role: "input_phases", icon: "mdi:counter", meta: true },
  { role: "output_phases", icon: "mdi:counter", meta: true },
  { role: "bypass_phases", icon: "mdi:counter", meta: true },
  { role: "battery_cells", icon: "mdi:battery", meta: true },
  { role: "load_segment_count", icon: "mdi:toggle-switch", meta: true },
  { role: "load_segment_supported", icon: "mdi:toggle-switch", meta: true },
];

const DIAGNOSTIC_TECHNICAL_DEFS = [
  { role: "input_source", icon: "mdi:power-plug", meta: true },
  { role: "abm_status", icon: "mdi:battery", meta: true },
];

const INFO_WARNINGS = new Set([
  "warning_on_battery",
  "warning_battery_test_in_progress",
  "warning_bypass_active",
]);

const WARNING_ICONS = {
  warning_power_failure: "mdi:flash-off",
  warning_low_battery: "mdi:battery-alert",
  warning_ups_failed: "mdi:power-plug-off",
  warning_on_battery: "mdi:battery",
  warning_battery_test_in_progress: "mdi:progress-clock",
  warning_bypass_active: "mdi:swap-horizontal",
  warning_communication_lost: "mdi:lan-disconnect",
  warning_going_shutdown: "mdi:power",
  warning_overtemperature: "mdi:thermometer",
  warning_overload: "mdi:gauge",
  warning_epo_active: "mdi:stop-circle-outline",
  warning_main_neutral_loss: "mdi:alert-outline",
  warning_main_phase_error: "mdi:alert-outline",
  warning_site_fault: "mdi:alert-outline",
  warning_bypass_abnormal: "mdi:swap-horizontal",
  warning_bypass_phase_error: "mdi:swap-horizontal",
  warning_battery_open: "mdi:battery-alert",
  warning_battery_overcharge: "mdi:battery-alert",
  warning_overload_warning: "mdi:gauge",
  warning_fan_lock: "mdi:fan",
  warning_maintain_cover_open: "mdi:alert-outline",
  warning_charger_fault: "mdi:battery-alert",
};

/* ------------------------------------------------------------------------- */
/*                              Card element                                 */
/* ------------------------------------------------------------------------- */

class PowerWalkerUpsCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._built = false;
    this._language = "";
    this._view = null;
    this._refs = null;
    this._textCache = new Map();
    this._roleNodeSeq = 0;
    this._roleNodes = [];
    this._temperatureHistory = PowerWalkerUpsCard._emptyTemperatureHistory("");
    this._tempHistoryRefreshMs = TEMP_HISTORY_REFRESH_MS;
    this._tempGraphSignature = "";
    this._onRoleClick = (event) => {
      const role = event && event.currentTarget && event.currentTarget.getAttribute
        ? event.currentTarget.getAttribute("data-role")
        : (event && event.currentTarget && event.currentTarget.__pwRole);
      this._handleRoleClick(role);
    };
  }

  static getConfigElement() {
    return document.createElement("powerwalker-ups-card-editor");
  }

  static getStubConfig() {
    return { type: `custom:${CARD_TYPE}`, name: OFFICIAL_MODEL };
  }

  static get version() {
    return CARD_VERSION;
  }

  setConfig(config) {
    const normalized = normalizeConfig(config);
    const configChanged = !this._config || JSON.stringify(this._config) !== JSON.stringify(normalized);
    this._config = normalized;
    if (configChanged && this._hass && this.isConnected) {
      this._rebuild();
      this._updateView();
    } else if (this._built && configChanged) {
      this._updateView();
    }
  }

  getConfig() {
    if (!this._config) return null;
    return Object.assign({}, this._config, {
      entities: Object.assign({}, this._config.entities),
      sections: Object.assign({}, this._config.sections),
      tiles: Object.assign({}, this._config.tiles),
      tile_order: [...this._config.tile_order],
      tile_layout: this._config.tile_layout.map((record) => Object.assign({}, record)),
      tile_display_modes: Object.assign({}, this._config.tile_display_modes),
    });
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const language = normalizeLanguage(hass);
    if (!this._built || this._language !== language) {
      this._language = language;
      this._rebuild();
    }
    this._updateView();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    if (this._config && this._hass && !this._built) {
      this._rebuild();
      this._updateView();
    }
  }

  getCardSize() {
    return 22;
  }

  _registerRoleNode(role, button, valueEl, manualText = false, unitEl = null, diagnostic = false) {
    const key = `role-${++this._roleNodeSeq}`;
    this._roleNodes.push({ key, role, button, valueEl, manualText, unitEl, diagnostic });
  }

  _makeRoleTile(role, icon, opts = {}) {
    const wide = Boolean(opts.wide);
    const className = `pw-tile pw-metric-tile${wide ? " pw-tile-wide" : ""}`;
    const button = createElement("button", className);
    button.setAttribute("type", "button");
    button.setAttribute("data-role", role);
    const head = createElement("span", "pw-tile-head");
    const nameEl = createElement("span", "pw-tile-name", displayRoleLabel(this._language || "en", role, 1));
    const iconEl = createIcon(icon, "pw-tile-icon");
    const iconWell = createElement("span", "pw-icon-well");
    append(iconWell, iconEl);
    append(head, iconWell, nameEl);
    const reading = createElement("span", "pw-metric-reading");
    const valueEl = createElement("span", "pw-metric-value", UNKNOWN_VALUE);
    const unitEl = createElement("span", "pw-metric-unit", "");
    unitEl.setAttribute("hidden", "");
    append(reading, valueEl, unitEl);
    append(button, head, reading);
    button.addEventListener("click", this._onRoleClick);
    this._registerRoleNode(role, button, valueEl, true, unitEl);
    this._refs.tileLabels[role] = nameEl;
    this._refs.node[`${role}Tile`] = button;
    return button;
  }

  _makeDiagnosticRow(role) {
    const button = createElement("button", "pw-terminal-row pw-terminal-row-interactive");
    button.setAttribute("type", "button");
    button.setAttribute("data-role", role);
    const nameEl = createElement("span", "pw-terminal-key", displayRoleLabel(this._language || "en", role, 1));
    const valueEl = createElement("span", "pw-terminal-value", UNKNOWN_VALUE);
    append(button, nameEl, valueEl);
    button.addEventListener("click", this._onRoleClick);
    this._registerRoleNode(role, button, valueEl, false, null, true);
    this._refs.tileLabels[role] = nameEl;
    this._refs.node[`${role}Row`] = button;
    return button;
  }

  _makeStaticDiagnosticRow(refName, labelKey) {
    const row = createElement("div", "pw-terminal-row pw-terminal-row-static");
    row.setAttribute("data-ref", refName);
    const nameEl = createElement("span", "pw-terminal-key", t(this._language || "en", labelKey));
    const valueEl = createElement("span", "pw-terminal-value", UNKNOWN_VALUE);
    append(row, nameEl, valueEl);
    this._refs.text[refName] = valueEl;
    this._refs.node[`${refName}Row`] = row;
    return row;
  }

  _makeGauge() {
    const wrap = createElement("span", "pw-gauge-wrap");
    wrap.setAttribute("aria-hidden", "true");
    const svg = createSvgNode("svg", {
      class: "pw-gauge-svg",
      viewBox: "0 0 100 100",
      "aria-hidden": "true",
      focusable: "false",
    });
    const ticks = [];
    for (let index = 0; index < GAUGE_TICKS; index += 1) {
      const coords = gaugeTickCoords(index);
      const line = createSvgNode("line", {
        class: "pw-gauge-tick",
        x1: coords.x1,
        y1: coords.y1,
        x2: coords.x2,
        y2: coords.y2,
      });
      append(svg, line);
      ticks.push(line);
    }
    append(wrap, svg);
    return { wrap, svg, ticks };
  }

  _makeTemperatureTile() {
    const lang = this._language || "en";
    const tile = createElement("button", "pw-tile pw-metric-tile pw-temp-tile");
    tile.setAttribute("type", "button");
    tile.setAttribute("data-role", "temperature");
    tile.setAttribute("data-tone", "neutral");
    tile.setAttribute("data-state", "unavailable");
    tile.setAttribute("data-temp-points", "0");
    const head = createElement("span", "pw-tile-head");
    const bubble = createElement("span", "pw-delta-bubble");
    bubble.setAttribute("aria-hidden", "true");
    append(bubble, createIcon("mdi:thermometer", "pw-tile-icon"));
    const nameEl = createElement("span", "pw-tile-name", displayRoleLabel(lang, "temperature", 1));
    append(head, bubble, nameEl);
    const reading = createElement("span", "pw-temp-reading");
    const valueEl = createElement("span", "pw-temp-value", UNKNOWN_VALUE);
    const unitEl = createElement("span", "pw-temp-unit", "");
    unitEl.setAttribute("hidden", "");
    append(reading, valueEl, unitEl);
    const svg = createSvgNode("svg", {
      class: "pw-temp-graph",
      viewBox: "0 0 100 40",
      preserveAspectRatio: "none",
      "aria-hidden": "true",
      focusable: "false",
      hidden: "",
    });
    const area = createSvgNode("path", { class: "pw-temp-area", d: "", hidden: "" });
    const line = createSvgNode("path", { class: "pw-temp-line", d: "", hidden: "" });
    const dots = createSvgNode("g", { class: "pw-temp-dots", "aria-hidden": "true" });
    append(svg, area, line, dots);
    append(tile, head, reading, svg);
    tile.addEventListener("click", this._onRoleClick);
    this._registerRoleNode("temperature", tile, valueEl, true, unitEl);
    this._refs.tileLabels.temperature = nameEl;
    tile.setAttribute("data-chart-tone", "neutral");
    this._refs.node.tempTile = tile;
    this._refs.node.tempGraphSvg = svg;
    this._refs.node.tempGraphArea = area;
    this._refs.node.tempGraphLine = line;
    this._refs.node.tempGraphDots = dots;
    return tile;
  }

  _makeAlertItem(key, icon, severity, labelText, helperText) {
    const item = createElement("div", "pw-alert-item");
    item.setAttribute("role", "listitem");
    item.setAttribute("data-alert", key);
    item.setAttribute("data-severity", severity);
    item.setAttribute("hidden", "");
    const iconWrap = createElement("span", "pw-alert-icon");
    append(iconWrap, createIcon(icon, "pw-icon-sm"));
    const copy = createElement("span", "pw-alert-copy");
    const labelEl = createElement("span", "pw-alert-label", labelText);
    append(copy, labelEl);
    let helperEl = null;
    if (helperText) {
      helperEl = createElement("span", "pw-alert-helper", helperText);
      append(copy, helperEl);
    }
    append(item, iconWrap, copy);
    return { item, labelEl, helperEl };
  }

  static _emptyTemperatureHistory(entityId) {
    return {
      entityId,
      samples: [],
      status: "idle",
      lastAttemptAt: 0,
      lastSuccessAt: 0,
      rangeStart: 0,
      rangeEnd: 0,
      inFlight: false,
      generation: 0,
      lastError: null,
    };
  }

  _ensureTemperatureHistory(view) {
    const info = view && view.roleData ? view.roleData.temperature : null;
    const entityId = info && info.entityId ? info.entityId : "";
    let history = this._temperatureHistory;
    if (!history) history = this._temperatureHistory = PowerWalkerUpsCard._emptyTemperatureHistory("");
    if (history.entityId !== entityId) {
      this._temperatureHistory = history = PowerWalkerUpsCard._emptyTemperatureHistory(entityId);
      this._tempGraphSignature = "";
    }
    if (!entityId || !this._hass) return;
    if (typeof this._hass.callWS !== "function") {
      if (history.status === "idle") history.status = "error";
      this._renderTemperatureGraph(view);
      return;
    }
    if (history.inFlight) return;
    const now = Date.now();
    const refreshMs = Number.isFinite(this._tempHistoryRefreshMs) ? this._tempHistoryRefreshMs : TEMP_HISTORY_REFRESH_MS;
    if (history.lastAttemptAt && now - history.lastAttemptAt < refreshMs) return;
    this._fetchTemperatureHistory(entityId);
  }

  _fetchTemperatureHistory(entityId) {
    const history = this._temperatureHistory;
    if (!history || history.entityId !== entityId || history.inFlight) return;
    if (!this._hass || typeof this._hass.callWS !== "function") {
      history.status = "error";
      return;
    }
    const now = Date.now();
    const start = now - TEMP_HISTORY_WINDOW_MS;
    const end = now;
    const generation = ++history.generation;
    history.inFlight = true;
    history.lastAttemptAt = now;
    history.status = history.samples.length ? history.status : "loading";
    this._renderTemperatureGraph(this._view);
    const request = {
      type: "history/history_during_period",
      start_time: new Date(start).toISOString(),
      end_time: new Date(end).toISOString(),
      entity_ids: [entityId],
      include_start_time_state: true,
      significant_changes_only: false,
      minimal_response: true,
      no_attributes: true,
    };
    let pending;
    try {
      pending = Promise.resolve(this._hass.callWS(request));
    } catch (error) {
      this._failTemperatureHistory(history, generation, error);
      return;
    }
    pending.then(
      (response) => this._completeTemperatureHistory(history, generation, entityId, start, end, response),
      (error) => this._failTemperatureHistory(history, generation, error)
    );
  }

  _completeTemperatureHistory(history, generation, entityId, start, end, response) {
    if (this._temperatureHistory !== history || generation !== history.generation || history.entityId !== entityId) return;
    history.inFlight = false;
    try {
      const raw = parseTemperatureHistory(response, entityId, start, end);
      const samples = aggregateTemperatureHistory(raw);
      history.samples = samples;
      history.rangeStart = start;
      history.rangeEnd = end;
      history.lastSuccessAt = Date.now();
      history.lastError = null;
      history.status = samples.length ? "ready" : "empty";
    } catch (error) {
      history.status = history.samples.length ? "error" : "empty";
      history.lastError = String(error && error.message ? error.message : error || "history unavailable");
    }
    this._tempGraphSignature = "";
    this._renderTemperatureGraph(this._view);
  }

  _failTemperatureHistory(history, generation, error) {
    if (this._temperatureHistory !== history || generation !== history.generation) return;
    history.inFlight = false;
    history.lastError = String(error && error.message ? error.message : error || "history unavailable");
    history.status = "error";
    // Retain the last successful samples: a transient API error must not erase the trend.
    this._tempGraphSignature = "";
    this._renderTemperatureGraph(this._view);
  }

  _renderTemperatureGraph(view) {
    if (!this._built || !this._refs || !this._refs.node.tempTile || !view) return;
    const refs = this._refs;
    const tempInfo = view.roleData ? view.roleData.temperature : null;
    const entityId = tempInfo && tempInfo.entityId ? tempInfo.entityId : "";
    const history = this._temperatureHistory && this._temperatureHistory.entityId === entityId
      ? this._temperatureHistory
      : PowerWalkerUpsCard._emptyTemperatureHistory(entityId);
    const graph = buildTemperatureSparkline(history.samples);
    setAttr(refs.node.tempTile, "data-temp-points", String(graph.points));
    setAttr(refs.node.tempTile, "data-history-state", history.status || "idle");
    const graphSignature = `${graph.line}|${graph.area}|${graph.points}|${graph.segments}|${JSON.stringify(graph.dots)}`;
    if (this._tempGraphSignature === graphSignature) return;
    this._tempGraphSignature = graphSignature;
    setAttr(refs.node.tempGraphLine, "d", graph.line);
    setAttr(refs.node.tempGraphArea, "d", graph.area);
    toggleHidden(refs.node.tempGraphLine, !graph.line);
    toggleHidden(refs.node.tempGraphArea, !graph.area);
    const dots = refs.node.tempGraphDots;
    if (dots) {
      while (dots.firstChild) dots.removeChild(dots.firstChild);
      for (const dot of graph.dots) {
        append(dots, createSvgNode("path", { class: "pw-temp-point", d: `M${dot.x} ${dot.y} h0.01` }));
      }
      toggleHidden(dots, graph.dots.length === 0);
    }
    toggleHidden(refs.node.tempGraphSvg, !graph.line && graph.dots.length === 0);
  }

  _rebuild() {
    if (!this.shadowRoot) return;
    while (this.shadowRoot.firstChild) {
      this.shadowRoot.removeChild(this.shadowRoot.firstChild);
    }
    this._textCache = new Map();
    this._roleNodeSeq = 0;
    this._roleNodes = [];
    this._tempGraphSignature = "";
    this._refs = {
      text: {},
      node: {},
      sections: {},
      tileLabels: {},
      phaseHeads: {},
      warningChips: {},
      alerts: {},
      grids: {},
    };
    this._batterySegmentsRendered = undefined;
    const lang = this._language || "en";
    const style = document.createElement("style");
    style.textContent = STYLES;
    this.shadowRoot.appendChild(style);

    const haCard = createElement("ha-card", "pw-card");
    const root = createElement("div", "pw-root");
    root.setAttribute("lang", lang);
    append(haCard, root);
    this.shadowRoot.appendChild(haCard);
    this._refs.node.root = root;

    /* Header mirroring WANAS Adaptive: title box, then a top row with independent status pills */
    const header = createElement("header", "pw-header");
    const title = createElement("h2", "pw-title", t(lang, "cardTitle"));
    const batteryTestAction = createElement("button", "pw-battery-test-action");
    batteryTestAction.setAttribute("type", "button");
    batteryTestAction.disabled = true;
    batteryTestAction.setAttribute("aria-disabled", "true");
    batteryTestAction.setAttribute("data-battery-test-action", "unavailable");
    batteryTestAction.setAttribute("title", t(lang, "action.run_battery_test"));
    batteryTestAction.setAttribute("aria-label", t(lang, "action.run_battery_test"));
    append(batteryTestAction, createIcon("mdi:battery-check"));
    const headerActions = createElement("div", "pw-header-actions");
    append(headerActions, batteryTestAction);
    append(header, title, headerActions);
    append(root, header);
    this._refs.node.header = header;
    this._refs.node.batteryTestAction = batteryTestAction;
    this._refs.text.title = title;

    const topRow = createElement("div", "pw-top-row");
    const connection = createElement("div", "pw-pill pw-connection");
    connection.setAttribute("role", "status");
    connection.setAttribute("aria-live", "polite");
    connection.setAttribute("data-tone", "neutral");
    const connDot = createElement("span", "pw-pill-dot pw-conn-dot");
    connDot.setAttribute("aria-hidden", "true");
    const connText = createElement("span", "pw-conn-text", t(lang, "conn.unknown"));
    append(connection, connDot, connText);
    const workStatus = createElement("div", "pw-pill pw-work-status");
    workStatus.setAttribute("role", "status");
    workStatus.setAttribute("aria-live", "polite");
    workStatus.setAttribute("data-tone", "neutral");
    const workDot = createElement("span", "pw-pill-dot pw-work-dot");
    workDot.setAttribute("aria-hidden", "true");
    const workText = createElement("span", "pw-work-text", t(lang, "status.unknown"));
    append(workStatus, workDot, workText);
    const batteryHealth = createElement("button", "pw-pill pw-battery-health");
    batteryHealth.setAttribute("type", "button");
    batteryHealth.setAttribute("data-role", "battery_test_result");
    batteryHealth.setAttribute("data-tone", "neutral");
    batteryHealth.setAttribute("aria-live", "polite");
    batteryHealth.disabled = true;
    const batteryHealthDot = createElement("span", "pw-pill-dot pw-battery-health-dot");
    batteryHealthDot.setAttribute("aria-hidden", "true");
    const batteryHealthText = createElement("span", "pw-battery-health-text", t(lang, "battery_health.unavailable"));
    append(batteryHealth, batteryHealthDot, batteryHealthText);
    batteryHealth.addEventListener("click", this._onRoleClick);
    this._registerRoleNode("battery_test_result", batteryHealth, batteryHealthText, true, null);
    append(topRow, connection, workStatus, batteryHealth);
    append(root, topRow);
    this._refs.node.topRow = topRow;
    this._refs.node.connection = connection;
    this._refs.node.connDot = connDot;
    this._refs.node.workStatus = workStatus;
    this._refs.node.workDot = workDot;
    this._refs.node.batteryHealth = batteryHealth;
    this._refs.node.batteryHealthDot = batteryHealthDot;
    this._refs.text.connection = connText;
    this._refs.text.workStatus = workText;
    this._refs.text.batteryHealth = batteryHealthText;

    /* Readable empty state when no own entities are configured */
    const setup = createElement("div", "pw-state pw-setup");
    setup.setAttribute("hidden", "");
    const setupIcon = createElement("span", "pw-state-icon");
    append(setupIcon, createIcon("mdi:power-plug-off"));
    const setupTitle = createElement("h3", "pw-state-title", t(lang, "setup.title"));
    const setupBody = createElement("p", "pw-state-body", t(lang, "setup.body"));
    append(setup, setupIcon, setupTitle, setupBody);
    this._refs.node.setup = setup;

    const content = createElement("div", "pw-content");
    append(root, setup, content);
    this._refs.node.content = content;

    /* Alerts: only real active warnings/errors; empty when everything is clear */
    const alerts = createElement("div", "pw-alerts");
    alerts.setAttribute("hidden", "");
    const alertList = createElement("div", "pw-alert-list");
    alertList.setAttribute("role", "list");
    alertList.setAttribute("aria-label", t(lang, "label.active_warnings"));
    append(alerts, alertList);
    append(content, alerts);
    this._refs.node.alerts = alerts;
    this._refs.node.alertList = alertList;
    const commAlert = this._makeAlertItem("comm", "mdi:lan-disconnect", "danger", t(lang, "comm.title"), t(lang, "comm.body"));
    append(alertList, commAlert.item);
    this._refs.alerts.comm = commAlert;
    this._refs.node.alertComm = commAlert.item;
    const batteryAlert = this._makeAlertItem("battery", "mdi:battery-alert", "danger", "", t(lang, "overall.battery_problem_helper"));
    append(alertList, batteryAlert.item);
    this._refs.alerts.battery = batteryAlert;
    this._refs.node.alertBattery = batteryAlert.item;
    this._refs.text.alertBatteryLabel = batteryAlert.labelEl;
    for (const role of WARNING_ROLES) {
      const severity = INFO_WARNINGS.has(role) ? "info" : "danger";
      const alertItem = this._makeAlertItem(role, WARNING_ICONS[role] || "mdi:alert-outline", severity, t(lang, `label.${role}`), "");
      append(alertList, alertItem.item);
      this._refs.warningChips[role] = alertItem.item;
      this._refs.alerts[role] = alertItem;
    }

    /* -------------------------- Main group --------------------------- */
    const mainSection = createElement("section", "pw-section pw-section-main");
    this._refs.sections.main = mainSection;
    const visualGrid = createElement("div", "pw-tile-grid pw-visual-grid");
    visualGrid.setAttribute("data-layout-group", "main");

    /* Load tile: WANAS Adaptive efficiency pattern with the 24-tick segment gauge */
    const loadTile = createElement("button", "pw-load-tile");
    loadTile.setAttribute("type", "button");
    loadTile.setAttribute("data-role", "output_load_r");
    const loadHead = createElement("span", "pw-tile-head");
    append(loadHead, createElement("span", "pw-tile-name", t(lang, "label.output_load")));
    const loadReading = createElement("span", "pw-load-reading");
    const loadValue = createElement("span", "pw-load-value", UNKNOWN_VALUE);
    const loadUnit = createElement("span", "pw-load-unit", "%");
    append(loadReading, loadValue, loadUnit);
    const loadGauge = this._makeGauge();
    const loadWarning = createElement("span", "pw-load-warning");
    loadWarning.setAttribute("hidden", "");
    const loadWarningText = createElement("span", "", "");
    append(loadWarning, createIcon("mdi:alert-outline", "pw-icon-sm"), loadWarningText);
    append(loadTile, loadHead, loadReading, loadGauge.wrap, loadWarning);
    loadTile.addEventListener("click", this._onRoleClick);
    this._registerRoleNode("output_load_r", loadTile, loadValue, true, loadUnit);
    this._refs.node.loadTile = loadTile;
    this._refs.node.loadGauge = loadGauge.wrap;
    this._refs.node.loadSvg = loadGauge.svg;
    this._refs.node.loadTicks = loadGauge.ticks;
    this._refs.node.loadRing = loadGauge.wrap;
    this._refs.node.loadWarning = loadWarning;
    this._refs.text.loadValue = loadValue;
    this._refs.text.loadUnit = loadUnit;
    this._refs.text.loadWarning = loadWarningText;

    /* Battery tile: exactly one HTML segment per displayed percentage point. */
    const batteryTile = createElement("button", "pw-battery-tile");
    batteryTile.setAttribute("type", "button");
    batteryTile.setAttribute("data-role", "battery_level");
    batteryTile.setAttribute("data-tone", "neutral");
    batteryTile.setAttribute("data-state", "unavailable");
    batteryTile.setAttribute("data-empty", "true");
    batteryTile.setAttribute("data-level", "");
    batteryTile.setAttribute("data-fill-percent", "");
    const batteryMeter = createElement("span", "pw-battery-meter");
    batteryMeter.setAttribute("aria-hidden", "true");
    batteryMeter.setAttribute("data-state", "unavailable");
    batteryMeter.setAttribute("data-tone", "neutral");
    batteryMeter.setAttribute("data-fill-count", "");
    const batterySegments = createElement("span", "pw-battery-segments");
    for (let segmentIndex = 0; segmentIndex < 100; segmentIndex += 1) {
      append(batterySegments, createElement("span", "pw-battery-segment"));
    }
    append(batteryMeter, batterySegments);
    const batteryHead = createElement("span", "pw-tile-head");
    append(batteryHead, createIcon("mdi:battery-high", "pw-tile-icon"), createElement("span", "pw-tile-name", t(lang, "label.battery_short")));
    const batteryMain = createElement("span", "pw-battery-main");
    const batteryReading = createElement("span", "pw-battery-reading");
    const batteryValue = createElement("span", "pw-battery-value", UNKNOWN_VALUE);
    const batteryUnit = createElement("span", "pw-battery-unit", "%");
    append(batteryReading, batteryValue, batteryUnit);
    append(batteryMain, batteryReading);
    append(batteryTile, batteryHead, batteryMain, batteryMeter);
    batteryTile.addEventListener("click", this._onRoleClick);
    this._registerRoleNode("battery_level", batteryTile, batteryValue, true, batteryUnit);
    this._refs.node.batteryTile = batteryTile;
    this._refs.node.batteryMeter = batteryMeter;
    this._refs.node.batterySegments = batterySegments;
    this._refs.text.batteryValue = batteryValue;
    this._refs.text.batteryUnit = batteryUnit;

    /* Runtime tile: digital HH:MM:SS with h / min / s centered under their digits */
    const runtimeTile = createElement("button", "pw-runtime-tile");
    runtimeTile.setAttribute("type", "button");
    runtimeTile.setAttribute("data-role", "battery_runtime");
    runtimeTile.setAttribute("data-on-battery", "false");
    const runtimeHead = createElement("span", "pw-tile-head");
    append(runtimeHead, createIcon("mdi:timer-outline", "pw-tile-icon"), createElement("span", "pw-tile-name", t(lang, "label.battery_runtime")));
    const runtimeClock = createElement("span", "pw-runtime-clock");
    const makeRuntimePart = (refName, labelKey) => {
      const part = createElement("span", "pw-runtime-part");
      const digits = createElement("span", "pw-runtime-digits", "00");
      const label = createElement("span", "pw-runtime-label", t(lang, labelKey));
      append(part, digits, label);
      this._refs.text[refName] = digits;
      return part;
    };
    const sep1 = createElement("span", "pw-runtime-sep", ":");
    const sep2 = createElement("span", "pw-runtime-sep", ":");
    sep1.setAttribute("aria-hidden", "true");
    sep2.setAttribute("aria-hidden", "true");
    append(
      runtimeClock,
      makeRuntimePart("runtimeHours", "runtime.h"), sep1,
      makeRuntimePart("runtimeMinutes", "runtime.min"), sep2,
      makeRuntimePart("runtimeSeconds", "runtime.s")
    );
    const runtimeEmpty = createElement("span", "pw-runtime-empty", UNKNOWN_VALUE);
    runtimeEmpty.setAttribute("hidden", "");
    const runtimeMain = createElement("span", "pw-runtime-main");
    append(runtimeMain, runtimeClock, runtimeEmpty);
    append(runtimeTile, runtimeHead, runtimeMain);
    runtimeTile.addEventListener("click", this._onRoleClick);
    this._registerRoleNode("battery_runtime", runtimeTile, this._refs.text.runtimeHours, true, null);
    this._refs.node.runtimeTile = runtimeTile;
    this._refs.node.runtimeMain = runtimeMain;
    this._refs.node.runtimeClock = runtimeClock;
    this._refs.node.runtimeEmpty = runtimeEmpty;

    append(visualGrid, loadTile, batteryTile, runtimeTile);
    append(mainSection, visualGrid);
    this._refs.grids.main = visualGrid;

    /* ----------------------- Electrical group ----------------------- */
    const electricalSection = createElement("section", "pw-section pw-section-electrical");
    this._refs.sections.electrical = electricalSection;

    const electricalGrid = createElement("div", "pw-tile-grid pw-electrical-grid");
    electricalGrid.setAttribute("data-layout-group", "electrical");
    append(
      electricalGrid,
      this._makeRoleTile("input_voltage_r", "mdi:transmission-tower"),
      this._makeRoleTile("output_voltage_r", "mdi:flash"),
      this._makeRoleTile("output_real_power_r", "mdi:flash-outline"),
      this._makeRoleTile("output_apparent_power_r", "mdi:flash"),
      this._makeRoleTile("input_frequency", "mdi:sine-wave"),
      this._makeRoleTile("bypass_frequency", "mdi:sine-wave"),
      this._makeRoleTile("output_current_r", "mdi:current-ac"),
      this._makeRoleTile("bypass_voltage", "mdi:flash-outline"),
      this._makeTemperatureTile()
    );
    append(electricalSection, electricalGrid);
    this._refs.grids.electrical = electricalGrid;

    /* Conditional multi-phase table (hidden for single-phase devices) */
    const phasesBox = createElement("div", "pw-phases");
    phasesBox.setAttribute("hidden", "");
    phasesBox.setAttribute("aria-label", t(lang, "phases.title"));
    const elecTable = createElement("div", "pw-elec-table");
    const elecHeaderRow = createElement("div", "pw-elec-row");
    append(elecHeaderRow, createElement("span", "pw-elec-label"));
    for (const phase of PHASES) {
      const head = createElement("span", "pw-elec-head", phase.toUpperCase());
      head.setAttribute("aria-label", t(lang, `phase.${phase}`));
      this._refs.phaseHeads[phase] = head;
      append(elecHeaderRow, head);
    }
    append(elecTable, elecHeaderRow);
    for (const row of ELECTRICAL_ROWS) {
      const rowEl = createElement("div", "pw-elec-row");
      const label = createElement("span", "pw-elec-label");
      append(label, createIcon(row.icon, "pw-icon-sm"), createElement("span", "", t(lang, row.labelKey)));
      append(rowEl, label);
      for (const phase of PHASES) {
        const role = `${row.key}_${phase}`;
        const cell = createElement("button", "pw-elec-cell");
        cell.setAttribute("type", "button");
        cell.setAttribute("data-role", role);
        const value = createElement("span", "", UNKNOWN_VALUE);
        append(cell, value);
        cell.addEventListener("click", this._onRoleClick);
        this._registerRoleNode(role, cell, value);
        this._refs.node[`elecCell_${role}`] = cell;
        append(rowEl, cell);
      }
      append(elecTable, rowEl);
    }
    append(phasesBox, elecTable);
    this._refs.node.elecTable = elecTable;
    this._refs.node.phasesBox = phasesBox;
    append(electricalSection, phasesBox);

    /* ------------------------- Battery group ------------------------ */
    const batterySection = createElement("section", "pw-section pw-section-battery");
    this._refs.sections.battery = batterySection;
    const batteryDetailsGrid = createElement("div", "pw-tile-grid pw-battery-details-grid");
    batteryDetailsGrid.setAttribute("data-layout-group", "battery");
    append(
      batteryDetailsGrid,
      this._makeRoleTile("battery_voltage_positive", "mdi:battery-plus"),
      this._makeRoleTile("battery_voltage_negative", "mdi:battery-minus")
    );
    append(batterySection, batteryDetailsGrid);
    this._refs.grids.battery = batteryDetailsGrid;

    /* --------------- Diagnostics: terminal report, collapsed by default ---------------- */
    const diagnosticsSection = createElement("section", "pw-section pw-section-diagnostics");
    this._refs.sections.diagnostics = diagnosticsSection;
    const diagDetails = document.createElement("details");
    diagDetails.setAttribute("class", "pw-diagnostics");
    const diagSummary = document.createElement("summary");
    diagSummary.setAttribute("class", "pw-diag-summary");
    const diagPrompt = createElement("span", "pw-terminal-prompt", ">_");
    diagPrompt.setAttribute("aria-hidden", "true");
    const diagChevron = createElement("span", "pw-summary-chevron");
    append(diagChevron, createIcon("mdi:chevron-down", "pw-icon-sm"));
    append(
      diagSummary,
      diagPrompt,
      createElement("span", "pw-diag-summary-title", t(lang, "section.diagnostics")),
      diagChevron
    );
    const diagBody = createElement("div", "pw-diagnostics-body");
    const terminal = createElement("div", "pw-terminal");
    terminal.setAttribute("role", "group");
    terminal.setAttribute("aria-label", t(lang, "diag.report_label"));
    const addDiagGroup = (labelKey) => {
      const group = createElement("section", "pw-terminal-group");
      const rows = createElement("div", "pw-terminal-rows");
      append(
        group,
        createElement("h4", "pw-terminal-section-title", t(lang, labelKey)),
        rows
      );
      append(terminal, group);
      return rows;
    };
    const deviceRows = addDiagGroup("diag.group_device");
    append(
      deviceRows,
      this._makeStaticDiagnosticRow("officialModel", "label.official_model")
    );
    for (const def of DIAGNOSTIC_DEVICE_DEFS) append(deviceRows, this._makeDiagnosticRow(def.role));
    const nominalRows = addDiagGroup("diag.group_nominal");
    for (const def of DIAGNOSTIC_NOMINAL_DEFS) append(nominalRows, this._makeDiagnosticRow(def.role));
    const technicalRows = addDiagGroup("diag.group_technical");
    for (const def of DIAGNOSTIC_TECHNICAL_DEFS) append(technicalRows, this._makeDiagnosticRow(def.role));
    append(
      technicalRows,
      this._makeStaticDiagnosticRow("fan", "label.fan"),
      this._makeStaticDiagnosticRow("charger", "label.charger")
    );
    append(diagBody, terminal);
    append(diagDetails, diagSummary, diagBody);
    append(diagnosticsSection, diagDetails);
    this._refs.node.diagDetails = diagDetails;
    this._refs.node.diagTerminal = terminal;

    append(content, mainSection, electricalSection, batterySection, diagnosticsSection);
    this._built = true;
    this._configSignature = JSON.stringify(this._config);
  }

  _updateText(key, value) {
    const node = this._refs && this._refs.text ? this._refs.text[key] : null;
    if (!node) return;
    const next = value === undefined || value === null ? UNKNOWN_VALUE : String(value);
    if (this._textCache.get(key) !== next) {
      node.textContent = next;
      this._textCache.set(key, next);
    }
  }

  _handleRoleClick(role) {
    if (!role || !this._view) return;
    const info = this._view.roleData[role];
    if (!info || !info.stateObj) return;
    const entityId = info.entityId;
    const event = new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }

  _applyTileLayout() {
    const refs = this._refs;
    if (!refs || !refs.grids || !this._config) return;
    const sections = layoutIdsBySection(this._config.tile_layout);
    for (const section of TILE_SECTIONS) {
      const grid = refs.grids[section];
      if (!grid) continue;
      const orderedNodes = sections[section]
        .map((id) => refs.node[TILE_BY_ID[id].ref || `${id}Tile`])
        .filter(Boolean);
      const current = Array.from(grid.children || []);
      if (current.length === orderedNodes.length && current.every((node, index) => node === orderedNodes[index])) continue;
      while (grid.firstChild) grid.removeChild(grid.firstChild);
      for (const node of orderedNodes) append(grid, node);
    }
  }

  _applyBatterySegments(view) {
    const refs = this._refs;
    if (!refs || !refs.node.batteryMeter || !refs.node.batterySegments || !view) return;
    const available = Boolean(view.battery.available && view.battery.pct !== null);
    const count = available ? Math.round(view.battery.pct) : null;
    if (this._batterySegmentsRendered !== count) {
      const segments = refs.node.batterySegments.children || [];
      for (let index = 0; index < segments.length; index += 1) {
        toggleClass(segments[index], "is-filled", count !== null && index < count);
      }
      this._batterySegmentsRendered = count;
    }
    setAttr(refs.node.batteryMeter, "data-state", available ? "available" : "unavailable");
    setAttr(refs.node.batteryMeter, "data-tone", view.battery.tone);
    setAttr(refs.node.batteryMeter, "data-fill-count", count === null ? "" : String(count));
  }

  _updateView() {
    if (!this._built || !this._config) return;
    const lang = this._language || "en";
    const view = computeViewModel(this._hass, this._config, lang);
    this._view = view;
    const refs = this._refs;


    setAttr(refs.node.root, "lang", lang);
    this._updateText("title", view.title);

    setAttr(refs.node.connection, "data-tone", view.connection.tone);
    this._updateText("connection", view.connection.label);
    setAttr(refs.node.workStatus, "data-tone", view.workMode.tone);
    this._updateText("workStatus", view.workMode.label);
    setAttr(refs.node.workStatus, "aria-label", t(lang, "hero.mode", { value: view.workMode.label }));
    setAttr(refs.node.batteryHealth, "data-tone", view.batteryHealth.tone);
    this._updateText("batteryHealth", view.batteryHealth.label);

    this._applyTileLayout();
    toggleHidden(refs.node.setup, !view.noEntities);
    toggleHidden(refs.node.content, view.noEntities);
    if (view.noEntities) {
      toggleHidden(refs.node.alerts, true);
      setButtonEnabled(refs.node.batteryHealth, false);
      return;
    }

    const layout = this._config.tile_layout;
    for (const tile of TILE_DEFINITIONS) {
      const tileNode = refs.node[tile.ref || `${tile.id}Tile`];
      if (!tileNode) continue;
      const assigned = layout.find((record) => record.id === tile.id);
      const section = assigned ? assigned.section : tile.section;
      const display = view.tileDisplay[tile.id] || { mode: "auto", support: "unknown", evidence: "", effectiveVisible: true, forcedUnavailable: false };
      const tileVisible = display.effectiveVisible;
      setAttr(tileNode, "data-display-mode", display.mode);
      setAttr(tileNode, "data-support", display.support);
      setAttr(tileNode, "data-support-evidence", display.evidence);
      setAttr(tileNode, "data-effective-visible", String(tileVisible));
      setAttr(tileNode, "data-forced-unavailable", String(display.forcedUnavailable));
      toggleHidden(tileNode, !tileVisible || this._config.sections[section] === false);
    }
    for (const section of SECTIONS) {
      const explicitlyHidden = Boolean(this._config.sections && this._config.sections[section] === false);
      const hasVisibleTiles = section === "diagnostics" || layout.some(
        (record) => record.section === section && view.tileDisplay[record.id] && view.tileDisplay[record.id].effectiveVisible
      );
      toggleHidden(refs.sections[section], explicitlyHidden || !hasVisibleTiles);
    }
    const batteryHealthRecord = tileLayoutMap(layout).battery_test_result;
    const batteryHealthSection = batteryHealthRecord ? batteryHealthRecord.section : TILE_BY_ID.battery_test_result.section;
    const batteryHealthDisplay = view.tileDisplay.battery_test_result;
    const batteryHealthHidden = Boolean(
      (batteryHealthDisplay && !batteryHealthDisplay.effectiveVisible) ||
      (this._config.sections && this._config.sections[batteryHealthSection] === false)
    );
    toggleHidden(refs.node.batteryHealth, batteryHealthHidden);
    setAttr(
      refs.grids.battery,
      "data-reserve-test-slot",
      !batteryHealthHidden && batteryHealthSection === "battery" ? "true" : "false"
    );

    /* Alerts: shown only for real active warnings/errors; no success component */
    const activeSet = new Set(view.activeWarnings);
    toggleHidden(refs.node.alerts, !view.hasAlerts);
    setAttr(refs.node.alerts, "data-count", String(view.alerts.length));
    toggleHidden(refs.node.alertComm, !view.commError);
    toggleHidden(refs.node.alertBattery, !view.batteryAlertActive);
    if (view.batteryAlertActive) this._updateText("alertBatteryLabel", view.batteryAlertLabel);
    for (const role of WARNING_ROLES) {
      toggleHidden(refs.warningChips[role], !activeSet.has(role));
    }

    for (const [role, labelNode] of Object.entries(refs.tileLabels)) {
      setNodeText(labelNode, displayRoleLabel(lang, role, view.phaseCount));
    }

    for (const entry of this._roleNodes) {
      const info = view.roleData[entry.role];
      if (!info) continue;
      let displayText = info.text;
      if (entry.diagnostic && !info.available) {
        displayText = readingReason(lang, info.readingStatus);
      }
      const roleDisplay = view.tileDisplay[entry.role];
      const forcedUnavailable = Boolean(roleDisplay && roleDisplay.forcedUnavailable);
      const unavailableLabel = t(lang, "display.unavailable_label");
      if (!entry.manualText) {
        const renderedText = forcedUnavailable ? unavailableLabel : displayText;
        if (this._textCache.get(entry.key) !== renderedText) {
          entry.valueEl.textContent = renderedText;
          this._textCache.set(entry.key, renderedText);
        }
      } else if (entry.unitEl) {
        setNodeText(entry.valueEl, forcedUnavailable ? unavailableLabel : info.valueText);
        toggleHidden(entry.unitEl, forcedUnavailable || !info.unitText);
        setNodeText(entry.unitEl, forcedUnavailable ? "" : info.unitText);
      }
      const hasState = Boolean(info.stateObj);
      setButtonEnabled(entry.button, hasState);
      setAttr(entry.button, "data-entity", hasState ? info.entityId : "");
      setAttr(entry.button, "data-state", info.available ? "ok" : info.readingStatus);
      setAttr(entry.button, "data-reading-state", info.available ? "ok" : info.readingStatus);
      const label = displayRoleLabel(lang, entry.role, view.phaseCount);
      const announcedValue = info.available ? displayText : readingReason(lang, info.readingStatus);
      const action = t(lang, "aria.open", { label }) + `: ${announcedValue}`;
      setAttr(entry.button, "aria-label", action);
    }

    /* Load tile: 24-tick gauge and overload warning from real warning bits only */
    setAttr(refs.node.loadTile, "data-tone", view.load.tone);
    setAttr(refs.node.loadTile, "data-state", view.load.available ? "ok" : "unavailable");
    setAttr(refs.node.loadTile, "data-gauge-band", view.load.gaugeBand);
    const loadForcedUnavailable = Boolean(view.tileDisplay.output_load_r && view.tileDisplay.output_load_r.forcedUnavailable);
    this._updateText("loadValue", loadForcedUnavailable ? t(lang, "display.unavailable_label") : view.load.valueText);
    this._updateText("loadUnit", loadForcedUnavailable ? "" : view.load.unitText);
    toggleHidden(refs.text.loadUnit, loadForcedUnavailable || !view.load.unitText);
    for (let index = 0; index < refs.node.loadTicks.length; index += 1) {
      toggleClass(refs.node.loadTicks[index], "is-on", index < view.load.activeTicks);
    }
    setAttr(refs.node.loadGauge, "data-active-ticks", String(view.load.activeTicks));
    toggleHidden(refs.node.loadWarning, !view.load.warning);
    this._updateText("loadWarning", view.load.warningLabel);
    setAttr(refs.node.loadTile, "aria-label", t(lang, "aria.load", { value: view.load.available ? view.load.text : readingReason(lang, view.roleData.output_load_r.readingStatus) }));

    /* Battery tile: displayed integer percentage and filled segment count use the same rounding. */
    setAttr(refs.node.batteryTile, "data-tone", view.battery.tone);
    setAttr(refs.node.batteryTile, "data-state", view.battery.available ? "ok" : "unavailable");
    const batteryPct = view.battery.available ? view.battery.pct : null;
    const batteryCount = batteryPct === null ? null : Math.round(batteryPct);
    setAttr(refs.node.batteryTile, "data-level", view.battery.level === null ? "" : String(view.battery.level));
    setAttr(refs.node.batteryTile, "data-fill-percent", batteryPct === null ? "" : String(batteryPct));
    setAttr(refs.node.batteryTile, "data-fill-count", batteryCount === null ? "" : String(batteryCount));
    setAttr(refs.node.batteryTile, "data-empty", String(batteryCount === 0));
    this._applyBatterySegments(view);
    const batteryForcedUnavailable = Boolean(view.tileDisplay.battery_level && view.tileDisplay.battery_level.forcedUnavailable);
    this._updateText("batteryValue", batteryForcedUnavailable ? t(lang, "display.unavailable_label") : view.battery.valueText);
    this._updateText("batteryUnit", batteryForcedUnavailable ? "" : view.battery.unitText);
    toggleHidden(refs.text.batteryUnit, batteryForcedUnavailable || !view.battery.unitText);
    setAttr(refs.node.batteryTile, "aria-label", t(lang, "aria.battery", { value: view.battery.available ? view.battery.text : readingReason(lang, view.roleData.battery_level.readingStatus) }));

    /* Runtime: HH:MM:SS or a dash, never a fabricated 00:00:00 */
    const runtimeClockOk = Boolean(view.runtime.clock && view.runtime.clock.available);
    setAttr(refs.node.runtimeTile, "data-state", runtimeClockOk ? "ok" : "unavailable");
    setAttr(refs.node.runtimeTile, "data-on-battery", view.workMode.state === "battery" ? "true" : "false");
    toggleHidden(refs.node.runtimeClock, !runtimeClockOk);
    toggleHidden(refs.node.runtimeEmpty, runtimeClockOk);
    if (runtimeClockOk) {
      this._updateText("runtimeHours", view.runtime.hoursText);
      this._updateText("runtimeMinutes", view.runtime.minutesText);
      this._updateText("runtimeSeconds", view.runtime.secondsText);
    } else {
      const runtimeForcedUnavailable = Boolean(view.tileDisplay.battery_runtime && view.tileDisplay.battery_runtime.forcedUnavailable);
      setNodeText(refs.node.runtimeEmpty, runtimeForcedUnavailable ? t(lang, "display.unavailable_label") : UNKNOWN_VALUE);
    }
    setAttr(refs.node.runtimeTile, "aria-label", `${t(lang, "label.battery_runtime")}: ${runtimeClockOk ? view.runtime.clockText : readingReason(lang, view.roleData.battery_runtime.readingStatus)}`);

    /* Temperature tile and sparkline: compact history, colour reflects only the battery test result */
    const tempInfo = view.roleData.temperature;
    setAttr(refs.node.tempTile, "data-tone", view.temperatureStatus.tone);
    setAttr(refs.node.tempTile, "data-state", view.temperatureStatus.available ? "ok" : "unavailable");
    setAttr(refs.node.tempTile, "data-chart-tone", view.batteryTest.tone);
    this._renderTemperatureGraph(view);
    setAttr(refs.node.tempTile, "aria-label", `${displayRoleLabel(lang, "temperature", view.phaseCount)}: ${view.temperatureStatus.available ? tempInfo.text : readingReason(lang, tempInfo.readingStatus)}`);
    this._ensureTemperatureHistory(view);

    /* Multi-phase table */
    const phaseCount = Math.max(1, Math.min(3, view.phaseCount || 1));
    setStyleProperty(refs.node.elecTable, "--pw-phase-count", String(phaseCount));
    toggleHidden(refs.node.phasesBox, phaseCount <= 1);
    for (let index = 0; index < PHASES.length; index += 1) {
      const phase = PHASES[index];
      toggleHidden(refs.phaseHeads[phase], index >= phaseCount);
      for (const row of ELECTRICAL_ROWS) {
        const role = `${row.key}_${phase}`;
        const cell = refs.node[`elecCell_${role}`];
        toggleHidden(cell, index >= phaseCount);
      }
    }

    /* Diagnostics: official/raw model, fan/charger; no operational duplicates */
    this._updateText("officialModel", view.displayModel || UNKNOWN_VALUE);
    this._updateText("fan", view.fan.text);
    setAttr(refs.node.fanRow, "data-tone", view.fan.tone === "danger" ? "danger" : "neutral");
    setAttr(refs.node.fanRow, "data-state", view.fan.known ? (view.fan.tone === "danger" ? "on" : "off") : "unavailable");
    this._updateText("charger", view.charger.text);
    setAttr(refs.node.chargerRow, "data-tone", view.charger.tone === "danger" ? "danger" : "neutral");
    setAttr(refs.node.chargerRow, "data-state", view.charger.known ? (view.charger.tone === "danger" ? "on" : "off") : "unavailable");
  }
}

/* ------------------------------------------------------------------------- */
/*                             Card editor                                   */
/* ------------------------------------------------------------------------- */

/* ------------------------------------------------------------------------- */
/*                             Card editor                                   */
/* ------------------------------------------------------------------------- */

class PowerWalkerUpsCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._built = false;
    this._language = "en";
    this._inputs = {};
    this._sectionChecks = {};
    this._tileModes = {};
    this._visibilityGroups = {};
    this._visibilityRows = {};
    this._sectionRows = {};
    this._mappingGroups = {};
    this._nameInput = null;
    this._deviceSelect = null;
    this._deviceSignature = "";
    this._datalist = null;
    this._datalistSignature = "";
    this._orderGroupsContainer = null;
    this._orderReset = null;
    this._orderLive = null;
    this._orderButtons = {};
    this._orderRows = {};
    this._orderGroups = {};
    this._orderDropzones = {};
    this._orderSignature = "";
    this._draggedTile = null;
    this._dragOverTile = null;
    this._dropTarget = null;
  }

  setConfig(config) {
    this._config = normalizeConfig(config);
    if (!this._built) this._build();
    this._fill();
  }

  set hass(hass) {
    this._hass = hass;
    const language = normalizeLanguage(hass);
    if (language !== this._language) {
      this._language = language;
      this._rebuild();
      return;
    }
    if (!this._built) this._build();
    this._updateDeviceOptions();
    this._updateDatalist();
    this._syncOrderRows();
  }

  get hass() {
    return this._hass;
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    while (this.shadowRoot.firstChild) this.shadowRoot.removeChild(this.shadowRoot.firstChild);
    const lang = this._language || "en";
    const style = document.createElement("style");
    style.textContent = STYLES;
    this.shadowRoot.appendChild(style);

    this._inputs = {};
    this._sectionChecks = {};
    this._tileModes = {};
    this._visibilityGroups = {};
    this._visibilityRows = {};
    this._sectionRows = {};
    this._mappingGroups = {};
    this._orderGroupsContainer = null;
    this._orderReset = null;
    this._orderLive = null;
    this._orderButtons = {};
    this._orderRows = {};
    this._orderGroups = {};
    this._orderDropzones = {};
    this._orderSignature = "";
    this._draggedTile = null;
    this._dragOverTile = null;
    this._dropTarget = null;
    this._deviceSignature = "";
    this._datalistSignature = "";

    const shell = createElement("div", "pw-editor");
    append(shell, createElement("h3", "", t(lang, "editor.title")));
    const controls = createElement("div", "pw-editor-controls");

    /* Home Assistant supplies the only card preview. This editor contains controls only. */
    const basic = createElement("section", "pw-editor-panel pw-editor-basic");
    append(basic, createElement("h4", "", t(lang, "editor.basic_title")));
    const nameField = createElement("div", "pw-field");
    const nameLabel = createElement("label", "", t(lang, "editor.name"));
    nameLabel.setAttribute("for", "pw-editor-name");
    const nameInput = document.createElement("input");
    nameInput.setAttribute("type", "text");
    nameInput.setAttribute("id", "pw-editor-name");
    nameInput.setAttribute("autocomplete", "off");
    append(nameField, nameLabel, nameInput);
    append(basic, nameField);
    this._nameInput = nameInput;
    nameInput.addEventListener("change", () => this._handleChange());

    const deviceField = createElement("div", "pw-field");
    const deviceLabel = createElement("label", "", t(lang, "editor.device"));
    deviceLabel.setAttribute("for", "pw-editor-device");
    const deviceSelect = document.createElement("select");
    deviceSelect.setAttribute("id", "pw-editor-device");
    append(deviceField, deviceLabel, deviceSelect, createElement("div", "pw-hint", t(lang, "editor.device_hint")));
    append(basic, deviceField);
    this._deviceSelect = deviceSelect;
    deviceSelect.addEventListener("change", () => this._handleChange());
    append(controls, basic);

    const visibility = createElement("section", "pw-editor-panel pw-editor-visibility");
    visibility.setAttribute("aria-labelledby", "pw-editor-visibility-title");
    const visibilityHead = createElement("div", "pw-editor-section-head");
    const visibilityTitle = createElement("h4", "", t(lang, "editor.visibility_title"));
    visibilityTitle.setAttribute("id", "pw-editor-visibility-title");
    append(visibilityHead, visibilityTitle, createElement("p", "pw-hint", t(lang, "editor.visibility_hint")));
    append(visibility, visibilityHead);
    const groups = createElement("div", "pw-visibility-groups");
    for (const groupKey of VISIBILITY_GROUPS) {
      const details = document.createElement("details");
      details.setAttribute("class", "pw-visibility-group");
      details.setAttribute("data-visibility-group", groupKey);
      details.setAttribute("open", "");
      details.open = true;
      append(details, createElement("summary", "", t(lang, `section.${groupKey}`)));
      const body = createElement("div", "pw-visibility-body");
      if (groupKey === "diagnostics") {
        const row = createElement("label", "pw-vis-row pw-vis-section-row");
        row.setAttribute("data-visibility", "diagnostics");
        row.setAttribute("data-visibility-group", "diagnostics");
        const checkbox = document.createElement("input");
        checkbox.setAttribute("type", "checkbox");
        checkbox.setAttribute("data-section", "diagnostics");
        checkbox.addEventListener("change", () => this._handleChange());
        const copy = createElement("span", "pw-vis-copy");
        append(copy, createElement("span", "pw-vis-name", t(lang, "editor.show_diagnostics")));
        append(row, checkbox, copy);
        append(body, row);
        this._sectionChecks.diagnostics = checkbox;
        this._sectionRows.diagnostics = row;
        this._visibilityRows.diagnostics = row;
      } else {
        const sectionRow = createElement("label", "pw-vis-row pw-vis-section-row");
        sectionRow.setAttribute("data-visibility", `section:${groupKey}`);
        sectionRow.setAttribute("data-visibility-group", groupKey);
        const sectionCheckbox = document.createElement("input");
        sectionCheckbox.setAttribute("type", "checkbox");
        sectionCheckbox.setAttribute("data-section", groupKey);
        sectionCheckbox.addEventListener("change", () => this._handleChange());
        const sectionCopy = createElement("span", "pw-vis-copy");
        append(
          sectionCopy,
          createElement("span", "pw-vis-name", `${t(lang, "editor.show_section")} — ${t(lang, `section.${groupKey}`)}`)
        );
        append(sectionRow, sectionCheckbox, sectionCopy);
        append(body, sectionRow);
        this._sectionChecks[groupKey] = sectionCheckbox;
        this._sectionRows[groupKey] = sectionRow;

        for (const tile of TILE_DEFINITIONS.filter((definition) => definition.group === groupKey)) {
          const row = createElement("div", "pw-vis-row pw-vis-tile-row");
          row.setAttribute("data-visibility", tile.id);
          row.setAttribute("data-visibility-group", groupKey);
          const copy = createElement("span", "pw-vis-copy");
          const readableName = displayRoleLabel(lang, tile.id, 1);
          append(
            copy,
            createElement("span", "pw-vis-name", readableName),
            createElement("span", "pw-vis-role", tile.id)
          );
          const modeField = createElement("label", "pw-vis-mode-field");
          append(modeField, createElement("span", "pw-vis-mode-caption", t(lang, "editor.display_mode")));
          const modeSelect = document.createElement("select");
          modeSelect.setAttribute("class", "pw-vis-mode");
          modeSelect.setAttribute("data-tile-mode", tile.id);
          modeSelect.setAttribute("aria-label", `${t(lang, "editor.display_mode")}: ${readableName}`);
          for (const mode of DISPLAY_MODES) {
            const option = document.createElement("option");
            option.setAttribute("value", mode);
            option.textContent = t(lang, `editor.display_mode_${mode}`);
            append(modeSelect, option);
          }
          modeSelect.addEventListener("change", () => this._handleChange());
          append(modeField, modeSelect);
          append(row, copy, modeField);
          append(body, row);
          this._tileModes[tile.id] = modeSelect;
          this._visibilityRows[tile.id] = row;
        }
      }
      append(details, body);
      append(groups, details);
      this._visibilityGroups[groupKey] = details;
    }
    append(visibility, groups);
    append(controls, visibility);

    /* Layout controls move every visible or hidden tile within and between the three tile sections. */
    const order = createElement("section", "pw-editor-panel pw-editor-order");
    order.setAttribute("aria-labelledby", "pw-editor-order-title");
    const orderHead = createElement("div", "pw-editor-section-head");
    const orderTitle = createElement("h4", "", t(lang, "editor.order_title"));
    orderTitle.setAttribute("id", "pw-editor-order-title");
    append(orderHead, orderTitle, createElement("p", "pw-hint", t(lang, "editor.order_hint")));
    append(order, orderHead);
    const toolbar = createElement("div", "pw-order-toolbar");
    const reset = createElement("button", "pw-order-reset", t(lang, "editor.order_reset"));
    reset.setAttribute("type", "button");
    reset.setAttribute("data-order-reset", "");
    reset.addEventListener("click", () => this._resetTileLayout());
    append(toolbar, reset);
    append(order, toolbar);
    const orderGroups = createElement("div", "pw-order-groups");
    append(order, orderGroups);
    const live = createElement("p", "pw-order-live", "");
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    live.setAttribute("aria-atomic", "true");
    append(order, live);
    append(controls, order);
    this._orderGroupsContainer = orderGroups;
    this._orderReset = reset;
    this._orderLive = live;

    /* Advanced mapping is complete but does not dominate the default view. */
    const advanced = document.createElement("details");
    advanced.setAttribute("class", "pw-editor-advanced");
    advanced.setAttribute("data-editor-advanced", "mapping");
    const advancedSummary = document.createElement("summary");
    append(
      advancedSummary,
      createElement("span", "pw-advanced-kicker", t(lang, "editor.advanced_kicker")),
      createElement("span", "pw-advanced-title", t(lang, "editor.entities"))
    );
    const mapping = createElement("div", "pw-mapping-content");
    append(
      mapping,
      createElement("p", "pw-mapping-description", t(lang, "editor.mapping_description")),
      createElement("p", "pw-mapping-override", t(lang, "editor.mapping_override"))
    );
    for (const group of MAPPING_GROUPS) {
      const groupDetails = document.createElement("details");
      groupDetails.setAttribute("class", "pw-mapping-group");
      groupDetails.setAttribute("data-mapping-group", group.key);
      append(groupDetails, createElement("summary", "", t(lang, `editor.group_${group.key}`)));
      const rows = createElement("div", "pw-mapping-rows");
      for (const role of group.roles) {
        const row = createElement("div", "pw-editor-row");
        row.setAttribute("data-mapping-role", role);
        const label = document.createElement("label");
        const inputId = `pw-editor-${role}`;
        label.setAttribute("for", inputId);
        append(
          label,
          createElement("span", "pw-map-name", displayRoleLabel(lang, role, 1)),
          createElement("code", "pw-map-technical", DEFAULT_ENTITIES[role])
        );
        const input = document.createElement("input");
        input.setAttribute("type", "text");
        input.setAttribute("id", inputId);
        input.setAttribute("list", "pw-editor-entities");
        input.setAttribute("data-role", role);
        input.setAttribute("placeholder", t(lang, "editor.placeholder"));
        input.setAttribute("autocomplete", "off");
        input.setAttribute("autocapitalize", "none");
        input.setAttribute("spellcheck", "false");
        input.addEventListener("change", () => this._handleChange());
        this._inputs[role] = input;
        append(row, label, input);
        append(rows, row);
      }
      append(groupDetails, rows);
      append(mapping, groupDetails);
      this._mappingGroups[group.key] = groupDetails;
    }
    append(advanced, advancedSummary, mapping);
    append(controls, advanced);

    const datalist = document.createElement("datalist");
    datalist.setAttribute("id", "pw-editor-entities");
    append(controls, datalist);
    this._datalist = datalist;

    append(shell, controls);
    this.shadowRoot.appendChild(shell);
    this._built = true;
  }

  _rebuild() {
    this._built = false;
    this._build();
    if (this._config) this._fill();
    this._updateDeviceOptions();
    this._updateDatalist();
  }

  _fill() {
    if (!this._built || !this._config) return;
    if (this._nameInput) this._nameInput.value = this._config.name || "";
    this._updateDeviceOptions();
    if (this._deviceSelect) this._deviceSelect.value = this._config.device_id || "";
    for (const section of SECTIONS) {
      const checkbox = this._sectionChecks[section];
      if (checkbox) checkbox.checked = this._config.sections[section] !== false;
    }
    for (const tile of TILE_IDS) {
      const modeSelect = this._tileModes[tile];
      if (modeSelect) modeSelect.value = this._config.tile_display_modes[tile] || "auto";
    }
    for (const role of Object.keys(DEFAULT_ENTITIES)) {
      const input = this._inputs[role];
      if (!input) continue;
      input.value = (this._config.entities && this._config.entities[role]) || "";
    }
    this._syncOrderRows();
  }

  _tileEffectivelyHidden(tileId, view) {
    const record = tileLayoutMap(this._config.tile_layout)[tileId];
    const section = record ? record.section : (TILE_BY_ID[tileId] || {}).section;
    if (!section || this._config.sections[section] === false) return true;
    const computed = view || (this._hass ? computeViewModel(this._hass, this._config, this._language || "en") : null);
    const display = computed && computed.tileDisplay ? computed.tileDisplay[tileId] : null;
    return display ? !display.effectiveVisible : this._config.tile_display_modes[tileId] === "always_hide";
  }

  _tileAutomaticallyHidden(tileId, view) {
    const display = view && view.tileDisplay ? view.tileDisplay[tileId] : null;
    const record = tileLayoutMap(this._config.tile_layout)[tileId];
    return Boolean(display && display.mode === "auto" && display.confirmedUnsupported && (!record || this._config.sections[record.section] !== false));
  }

  _layoutStructure(layout) {
    return JSON.stringify((layout || []).map((record) => [record.id, record.section, record.position]));
  }

  _updateOrderResetState() {
    if (!this._orderReset || !this._config) return;
    setButtonEnabled(this._orderReset, this._layoutStructure(this._config.tile_layout) !== this._layoutStructure(DEFAULT_TILE_LAYOUT));
  }

  _syncOrderRows() {
    if (!this._built || !this._orderGroupsContainer || !this._config) return;
    const lang = this._language || "en";
    const view = this._hass ? computeViewModel(this._hass, this._config, lang) : null;
    const hiddenSignature = TILE_IDS.map((id) => [id, this._tileEffectivelyHidden(id, view), this._tileAutomaticallyHidden(id, view)]);
    const signature = JSON.stringify([lang, this._config.tile_layout, this._config.tile_display_modes, hiddenSignature]);
    if (signature === this._orderSignature && this._orderGroupsContainer.children.length) {
      this._updateOrderResetState();
      return;
    }
    this._orderSignature = signature;
    this._orderButtons = {};
    this._orderRows = {};
    this._orderGroups = {};
    this._orderDropzones = {};
    this._draggedTile = null;
    this._dragOverTile = null;
    this._dropTarget = null;
    const container = this._orderGroupsContainer;
    while (container.firstChild) container.removeChild(container.firstChild);

    for (const group of LAYOUT_GROUPS) {
      const section = createElement("section", "pw-order-group");
      section.setAttribute("data-order-group", group.key);
      const headingId = `pw-order-group-${group.key}`;
      const heading = createElement("h5", "pw-order-group-title", t(lang, `editor.order_group_${group.key}`));
      heading.setAttribute("id", headingId);
      const list = createElement("ol", "pw-order-list");
      list.setAttribute("aria-labelledby", headingId);
      const ids = this._config.tile_layout.filter((record) => record.section === group.key).map((record) => record.id);
      for (const id of ids) {
        const label = displayRoleLabel(lang, id, 1);
        const effectiveHidden = this._tileEffectivelyHidden(id, view);
        const automaticHidden = this._tileAutomaticallyHidden(id, view);
        const row = createElement("li", `pw-order-row${effectiveHidden ? " is-hidden-tile" : ""}${automaticHidden ? " is-auto-hidden-tile" : ""}`);
        row.setAttribute("data-order-tile", id);
        const handle = createElement("span", "pw-order-handle", "⋮⋮");
        handle.setAttribute("draggable", "true");
        handle.setAttribute("aria-hidden", "true");
        handle.setAttribute("title", t(lang, "editor.order_drag", { label }));
        handle.addEventListener("dragstart", (event) => this._handleDragStart(event, id, row, handle));
        handle.addEventListener("dragend", () => this._finishDrag());
        const copy = createElement("span", "pw-order-copy");
        append(copy, createElement("span", "pw-order-name", label), createElement("code", "pw-order-role", id));
        append(row, handle, copy);
        if (effectiveHidden) {
          const hiddenBadge = createElement("span", "pw-order-hidden", t(lang, automaticHidden ? "editor.order_hidden_auto" : "editor.order_hidden"));
          if (automaticHidden) hiddenBadge.setAttribute("data-auto-hidden", "true");
          append(row, hiddenBadge);
        }
        const makeButton = (direction, glyph) => {
          const button = createElement("button", `pw-order-btn pw-order-${direction}`, glyph);
          button.setAttribute("type", "button");
          button.setAttribute("data-order-action", direction);
          button.setAttribute("data-order-tile", id);
          button.setAttribute("aria-label", t(lang, direction === "up" ? "editor.order_up" : "editor.order_down", { label }));
          button.addEventListener("click", () => this._moveTile(id, direction));
          return button;
        };
        const up = makeButton("up", "↑");
        const down = makeButton("down", "↓");
        setButtonEnabled(up, moveTileInLayout(this._config.tile_layout, id, "up") !== null);
        setButtonEnabled(down, moveTileInLayout(this._config.tile_layout, id, "down") !== null);
        append(row, up, down);
        row.addEventListener("dragover", (event) => this._handleDragOver(event, id, row));
        row.addEventListener("dragleave", (event) => this._handleDragLeave(event, id, row));
        row.addEventListener("drop", (event) => this._handleDrop(event, { kind: "tile", tileId: id }));
        append(list, row);
        this._orderRows[id] = row;
        this._orderButtons[id] = { up, down, handle };
      }
      const dropzone = createElement("div", "pw-order-dropzone", t(lang, "editor.order_dropzone"));
      dropzone.setAttribute("data-order-dropzone", group.key);
      dropzone.addEventListener("dragover", (event) => this._handleSectionDragOver(event, group.key, dropzone));
      dropzone.addEventListener("dragleave", (event) => this._handleSectionDragLeave(event, group.key, dropzone));
      dropzone.addEventListener("drop", (event) => this._handleDrop(event, { kind: "section", section: group.key }));
      append(section, heading, list, dropzone);
      append(container, section);
      this._orderGroups[group.key] = section;
      this._orderDropzones[group.key] = dropzone;
    }
    this._updateOrderResetState();
  }

  _clearDropMarks() {
    for (const row of Object.values(this._orderRows)) {
      toggleClass(row, "is-drop-target", false);
      toggleClass(row, "is-drop-before", false);
      toggleClass(row, "is-drop-after", false);
      removeAttr(row, "data-drop-position");
    }
    for (const group of Object.values(this._orderGroups)) toggleClass(group, "is-drop-target-section", false);
    for (const dropzone of Object.values(this._orderDropzones)) toggleClass(dropzone, "is-drop-target", false);
    this._dragOverTile = null;
    this._dropTarget = null;
  }

  _clearDragDecorations() {
    this._clearDropMarks();
    for (const row of Object.values(this._orderRows)) toggleClass(row, "is-dragging", false);
  }

  _finishDrag() {
    this._draggedTile = null;
    this._clearDragDecorations();
  }

  _handleDragStart(event, tileId, row, handle) {
    if (!this._config || !TILE_BY_ID[tileId] || !tileLayoutMap(this._config.tile_layout)[tileId]) return;
    this._clearDragDecorations();
    this._draggedTile = tileId;
    toggleClass(row, "is-dragging", true);
    if (event && event.dataTransfer) {
      try {
        event.dataTransfer.effectAllowed = "move";
        if (typeof event.dataTransfer.setData === "function") event.dataTransfer.setData("text/plain", tileId);
      } catch (_err) {
        // Some synthetic or restricted drag sources expose a read-only DataTransfer.
      }
    }
    setAttr(handle, "title", t(this._language || "en", "editor.order_drag", { label: displayRoleLabel(this._language || "en", tileId, 1) }));
  }

  _placementForEvent(event, row) {
    if (!event || !Number.isFinite(event.clientY) || !row || typeof row.getBoundingClientRect !== "function") return "before";
    const rect = row.getBoundingClientRect();
    if (!rect || !(rect.height > 0)) return "before";
    return event.clientY > rect.top + rect.height / 2 ? "after" : "before";
  }

  _setDropHighlight(target) {
    this._clearDropMarks();
    this._dropTarget = target;
    const group = this._orderGroups[target.section];
    if (group) toggleClass(group, "is-drop-target-section", true);
    if (target.kind === "tile") {
      const row = this._orderRows[target.id];
      if (!row) return;
      toggleClass(row, "is-drop-target", true);
      toggleClass(row, target.placement === "after" ? "is-drop-after" : "is-drop-before", true);
      setAttr(row, "data-drop-position", target.placement);
      this._dragOverTile = target.id;
    } else {
      const dropzone = this._orderDropzones[target.section];
      if (dropzone) toggleClass(dropzone, "is-drop-target", true);
    }
  }

  _handleDragOver(event, tileId, row) {
    if (!this._config || !this._draggedTile || this._draggedTile === tileId) return;
    const placement = this._placementForEvent(event, row);
    const nextLayout = moveTileForDrop(this._config.tile_layout, this._draggedTile, tileId, { placement });
    if (!nextLayout) {
      if (this._dropTarget && this._dropTarget.kind === "tile" && this._dropTarget.id === tileId) this._clearDropMarks();
      return;
    }
    if (event && typeof event.preventDefault === "function") event.preventDefault();
    if (event && event.dataTransfer) {
      try { event.dataTransfer.dropEffect = "move"; } catch (_err) { /* read-only synthetic DataTransfer */ }
    }
    const target = tileLayoutMap(this._config.tile_layout)[tileId];
    const current = this._dropTarget;
    if (current && current.kind === "tile" && current.id === tileId && current.placement === placement && current.section === target.section) return;
    this._setDropHighlight({ kind: "tile", id: tileId, section: target.section, placement });
  }

  _handleDragLeave(event, tileId, row) {
    if (event && event.relatedTarget && typeof row.contains === "function" && row.contains(event.relatedTarget)) return;
    if (this._dropTarget && this._dropTarget.kind === "tile" && this._dropTarget.id === tileId) this._clearDropMarks();
  }

  _handleSectionDragOver(event, sectionKey, dropzone) {
    if (!this._config || !this._draggedTile) return;
    const nextLayout = moveTileForDrop(this._config.tile_layout, this._draggedTile, null, { section: sectionKey });
    if (!nextLayout) {
      if (this._dropTarget && this._dropTarget.kind === "section" && this._dropTarget.section === sectionKey) this._clearDropMarks();
      return;
    }
    if (event && typeof event.preventDefault === "function") event.preventDefault();
    if (event && event.dataTransfer) {
      try { event.dataTransfer.dropEffect = "move"; } catch (_err) { /* read-only synthetic DataTransfer */ }
    }
    const current = this._dropTarget;
    if (current && current.kind === "section" && current.section === sectionKey) return;
    this._setDropHighlight({ kind: "section", section: sectionKey });
  }

  _handleSectionDragLeave(event, sectionKey, dropzone) {
    if (event && event.relatedTarget && typeof dropzone.contains === "function" && dropzone.contains(event.relatedTarget)) return;
    if (this._dropTarget && this._dropTarget.kind === "section" && this._dropTarget.section === sectionKey) this._clearDropMarks();
  }

  _handleDrop(event, target) {
    if (!this._config) return;
    let source = this._draggedTile;
    if (!source && event && event.dataTransfer && typeof event.dataTransfer.getData === "function") {
      try { source = event.dataTransfer.getData("text/plain"); } catch (_err) { source = null; }
    }
    if (!source || !tileLayoutMap(this._config.tile_layout)[source]) return;
    let nextLayout = null;
    if (target.kind === "section") {
      nextLayout = moveTileForDrop(this._config.tile_layout, source, null, { section: target.section });
    } else {
      let placement = this._dropTarget && this._dropTarget.kind === "tile" && this._dropTarget.id === target.tileId ? this._dropTarget.placement : null;
      if (!placement) placement = this._placementForEvent(event, this._orderRows[target.tileId]);
      nextLayout = moveTileForDrop(this._config.tile_layout, source, target.tileId, { placement });
    }
    if (!nextLayout) return;
    if (event && typeof event.preventDefault === "function") event.preventDefault();
    this._finishDrag();
    this._commitTileLayout(nextLayout, { focusTile: source, preferredAction: null, announce: true });
  }

  _cloneCurrentConfig() {
    return Object.assign({}, this._config, {
      entities: Object.assign({}, this._config.entities),
      sections: Object.assign({}, this._config.sections),
      tiles: Object.assign({}, this._config.tiles),
      tile_order: [...this._config.tile_order],
      tile_layout: this._config.tile_layout.map((record) => Object.assign({}, record)),
      tile_display_modes: Object.assign({}, this._config.tile_display_modes),
    });
  }

  _announceLayout(tileId, layout) {
    if (!this._orderLive) return;
    const lang = this._language || "en";
    const record = tileLayoutMap(layout)[tileId];
    if (!record) return;
    const sectionIds = layout.filter((item) => item.section === record.section).map((item) => item.id);
    this._orderLive.textContent = t(lang, "editor.order_position", {
      label: displayRoleLabel(lang, tileId, 1),
      section: t(lang, `section.${record.section}`),
      position: sectionIds.indexOf(tileId) + 1,
      total: sectionIds.length,
    });
  }

  _commitTileLayout(nextLayout, options = {}) {
    if (!this._config || !Array.isArray(nextLayout) || JSON.stringify(nextLayout) === JSON.stringify(this._config.tile_layout)) return;
    const next = this._cloneCurrentConfig();
    next.tile_layout = nextLayout.map((record) => Object.assign({}, record));
    next.tile_order = next.tile_layout.map((record) => record.id);
    const visible = Object.fromEntries(next.tile_layout.map((record) => [record.id, record.visible !== false]));
    next.tiles = Object.fromEntries(TILE_IDS.map((id) => [id, visible[id]]));
    this._config = next;
    this._syncOrderRows();
    if (options.focusTile) {
      const buttons = this._orderButtons[options.focusTile];
      if (buttons) {
        let target = options.preferredAction ? buttons[options.preferredAction] : null;
        if (!target || target.disabled) target = !buttons.up.disabled ? buttons.up : (!buttons.down.disabled ? buttons.down : null);
        if (target && typeof target.focus === "function") target.focus({ preventScroll: true });
      }
    }
    if (options.announce) this._announceLayout(options.focusTile, next.tile_layout);
    this._emitConfig(next);
  }

  _moveTile(tileId, direction) {
    if (!this._config) return;
    const nextLayout = moveTileInLayout(this._config.tile_layout, tileId, direction);
    if (!nextLayout) return;
    this._commitTileLayout(nextLayout, { focusTile: tileId, preferredAction: direction, announce: true });
  }

  _resetTileLayout() {
    if (!this._config || this._layoutStructure(this._config.tile_layout) === this._layoutStructure(DEFAULT_TILE_LAYOUT)) return;
    const next = this._cloneCurrentConfig();
    next.tile_layout = DEFAULT_TILE_LAYOUT.map((record) => Object.assign({}, record, { visible: next.tile_display_modes[record.id] !== "always_hide" }));
    next.tiles = Object.fromEntries(TILE_IDS.map((id) => [id, next.tile_display_modes[id] !== "always_hide"]));
    next.tile_order = next.tile_layout.map((record) => record.id);
    this._config = next;
    this._syncOrderRows();
    if (this._orderLive) this._orderLive.textContent = t(this._language || "en", "editor.order_reset_done");
    if (this._orderReset && typeof this._orderReset.focus === "function") this._orderReset.focus({ preventScroll: true });
    this._emitConfig(next);
  }

  _emitConfig(next) {
    const config = Object.assign({}, next, {
      entities: Object.assign({}, next.entities),
      sections: Object.assign({}, next.sections),
      tiles: Object.assign({}, next.tiles),
      tile_order: [...next.tile_order],
      tile_layout: next.tile_layout.map((record) => Object.assign({}, record)),
      tile_display_modes: Object.assign({}, next.tile_display_modes),
    });
    const event = new CustomEvent("config-changed", {
      detail: { config },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }

  _updateDeviceOptions() {
    if (!this._built || !this._deviceSelect) return;
    const lang = this._language || "en";
    const candidates = discoverUpsDevices(this._hass);
    const selected = (this._config && this._config.device_id) || "";
    const missing = Boolean(selected && this._hass && !candidates.some((candidate) => candidate.id === selected));
    const signature = JSON.stringify([candidates.map((candidate) => [candidate.id, candidate.name]), selected, missing, lang]);
    if (signature === this._deviceSignature) return;
    this._deviceSignature = signature;
    const select = this._deviceSelect;
    while (select.firstChild) select.removeChild(select.firstChild);
    const automatic = document.createElement("option");
    automatic.setAttribute("value", "");
    automatic.textContent = t(lang, "editor.device_auto");
    append(select, automatic);
    for (const candidate of candidates) {
      const option = document.createElement("option");
      option.setAttribute("value", candidate.id);
      option.textContent = `${candidate.name} · ${candidate.id}`;
      append(select, option);
    }
    if (missing) {
      const option = document.createElement("option");
      option.setAttribute("value", selected);
      option.textContent = `${t(lang, "editor.device_missing")} · ${selected}`;
      append(select, option);
    }
    select.value = selected;
  }

  _updateDatalist() {
    if (!this._built || !this._datalist) return;
    const states = this._hass && this._hass.states ? Object.keys(this._hass.states).sort() : [];
    const signature = states.join("\n");
    if (signature === this._datalistSignature) return;
    this._datalistSignature = signature;
    while (this._datalist.firstChild) this._datalist.removeChild(this._datalist.firstChild);
    for (const entityId of states) {
      const option = document.createElement("option");
      option.setAttribute("value", entityId);
      append(this._datalist, option);
    }
  }

  _handleChange() {
    if (!this._config) return;
    const next = this._cloneCurrentConfig();
    next.type = `custom:${CARD_TYPE}`;
    if (this._nameInput) next.name = this._nameInput.value.trim();
    const deviceId = this._deviceSelect ? String(this._deviceSelect.value || "").trim() : (this._config.device_id || "");
    if (deviceId) next.device_id = deviceId;
    else delete next.device_id;
    for (const role of Object.keys(DEFAULT_ENTITIES)) {
      const input = this._inputs[role];
      if (!input) continue;
      const value = String(input.value || "").trim();
      if (value) next.entities[role] = value;
      else delete next.entities[role];
    }
    for (const section of SECTIONS) {
      const checkbox = this._sectionChecks[section];
      if (checkbox) next.sections[section] = Boolean(checkbox.checked);
    }
    for (const tile of TILE_IDS) {
      const modeSelect = this._tileModes[tile];
      if (!modeSelect) continue;
      const mode = DISPLAY_MODES.includes(modeSelect.value) ? modeSelect.value : "auto";
      next.tile_display_modes[tile] = mode;
      const visible = mode !== "always_hide";
      next.tiles[tile] = visible;
      const record = next.tile_layout.find((item) => item.id === tile);
      if (record) record.visible = visible;
    }
    this._config = next;
    this._syncOrderRows();
    this._emitConfig(next);
  }
}
/* Strings with a missing translation are treated as test failures in the harness. */
const INTERNALS = {
  VERSION: CARD_VERSION,
  CARD_TYPE,
  OFFICIAL_MODEL,
  COMMERCIAL_MODEL_NAMES,
  GAUGE_TICKS,
  TEMP_HISTORY_LIMIT,
  TEMP_BUCKET_MS,
  TEMP_HISTORY_WINDOW_MS,
  TEMP_HISTORY_REFRESH_MS,
  BATTERY_TEST_DATE_ATTRS,
  DEFAULT_ENTITIES,
  ROLE_GROUPS,
  MAPPING_GROUPS,
  TILE_DEFINITIONS,
  TILE_IDS,
  TILE_BY_ID,
  LAYOUT_GROUPS,
  TILE_SECTIONS,
  DEFAULT_TILE_ORDER,
  DEFAULT_TILE_LAYOUT,
  DISPLAY_MODES,
  CONFIRMED_UNSUPPORTED_ROLES,
  SUPPORTED_PARAMETER_ATTRIBUTES,
  VISIBILITY_GROUPS,
  tileSpan,
  normalizeTileOrder,
  normalizeTileLayout,
  normalizeDisplayModes,
  moveTileInLayout,
  moveTileForDrop,
  layoutRows,
  moveTileInOrder,
  swapTilesForDrop,
  WARNING_ROLES,
  INFO_WARNINGS,
  SECTIONS,
  STRINGS,
  STYLES,
  normalizeConfig,
  resolveEntities,
  discoverUpsDevices,
  selectUpsDevice,
  registryRoleInfo,
  ownEntityIdInfo,
  commercialModelName,
  displayRoleLabel,
  gaugeTickCoords,
  computeViewModel,
  explicitParameterSupport,
  confirmedUnsupportedEvidence,
  resolveTileDisplay,
  formatRoleValue,
  formatDuration,
  formatDurationParts,
  formatRuntimeClock,
  splitValueUnit,
  buildTemperatureSparkline,
  historyTimestampMs,
  historyTemperatureValue,
  parseTemperatureHistory,
  aggregateTemperatureHistory,
  loadGaugeBand,
  batteryTestDateText,
  normalizeLanguage,
  stateStatus,
  isEntityAvailable,
  readingReason,
};

if (typeof globalThis !== "undefined") {
  globalThis.PowerWalkerUpsCardInternals = INTERNALS;
}
if (typeof window !== "undefined") {
  window.PowerWalkerUpsCardInternals = INTERNALS;
  window.customCards = window.customCards || [];
  if (!window.customCards.some((entry) => entry && entry.type === CARD_TYPE)) {
    window.customCards.push({
      type: CARD_TYPE,
      name: "PowerWalker UPS",
      description: "Theme-adaptive, read-only PowerWalker UPS dashboard card (Polish/English).",
      preview: false,
    });
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get("powerwalker-ups-card-editor")) {
    customElements.define("powerwalker-ups-card-editor", PowerWalkerUpsCardEditor);
  }
  if (!customElements.get(CARD_TYPE)) {
    customElements.define(CARD_TYPE, PowerWalkerUpsCard);
  }
}
