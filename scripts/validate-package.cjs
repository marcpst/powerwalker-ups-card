#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const pkg = readJson("package.json");
const repository = readJson("hacs.json");
const release = readJson("docs/release-metadata.json");
// Native Home Assistant Marketplace still reads its repository manifest from hacs.json.
const allowedRepositoryKeys = new Set(["content_in_root", "country", "filename", "hacs", "hide_default_branch", "homeassistant", "persistent_directory", "render_readme", "zip_release", "name"]);
const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };
check(repository.name === "PowerWalker UPS Card", "Marketplace repository name");
check(Object.keys(repository).every((key) => allowedRepositoryKeys.has(key)), "repository metadata contains only supported keys");
check(repository.filename === "powerwalker-ups-card.js", "plugin filename matches repository name");
for (const file of ["README.md", "README.pl.md", "LICENSE", "CHANGELOG.md", "docs/RELEASE_NOTES_2.2.0.md", "docs/RELEASE_NOTES_2.3.0.md", "docs/RELEASE_NOTES_2.4.0.md", "dist/powerwalker-ups-card.js"]) check(fs.existsSync(path.join(root, file)), `missing ${file}`);
check(pkg.version === release.version, "package/release version aligned");
check(release.tag === `v${pkg.version}`, "release tag aligned to SemVer");
check(!pkg.dependencies, "no runtime npm dependencies");
const source = fs.readFileSync(path.join(root, "dist", "powerwalker-ups-card.js"), "utf8");
check(source.includes('const CARD_VERSION = "2.4.0"'), "card version 2.4.0");
check(source.includes('type: "history/history_during_period"'), "official history command");
check(source.includes("this._hass.callWS(request)"), "authenticated hass.callWS");
for (const forbidden of ["write_register", "write_registers", "write_coil", "read_holding_registers", "pymodbus", "new WebSocket", "fetch(", "XMLHttpRequest", "callService", "hass.services", "chart.js", "setInterval(", "setTimeout(", "localStorage", "sessionStorage", "indexedDB", "sensor.ups_", "Wszystko w porządku"]) {
  check(!source.includes(forbidden), `forbidden source token: ${forbidden}`);
}
check(!/halcyon|--hx-[a-z]/i.test(source), "no private Halcyon theme dependency");
for (const token of ["--primary-text-color", "--card-background-color", "--success-color", "--warning-color", "--error-color", "--ha-font-family-body"]) check(source.includes(token), `native Home Assistant token: ${token}`);
check(source.includes("@media (prefers-contrast: more), (prefers-reduced-transparency: reduce)"), "decorative washes respect contrast/transparency preferences");
check(source.includes("@media (forced-colors: active)"), "forced-colors adaptation");
check(source.includes("@media (prefers-reduced-motion: reduce)"), "reduced motion adaptation");
check(source.includes('class="pw-terminal"') || source.includes('"pw-terminal"'), "monospace terminal diagnostics markup");
check(source.includes("gapBefore") && source.includes("invalidPending"), "Recorder sparse observations and explicit invalid gaps handled separately");
for (const token of ["TILE_DEFINITIONS", "MAPPING_GROUPS", "DEFAULT_TILE_ORDER", "DEFAULT_TILE_LAYOUT", "TILE_SECTIONS", "normalizeTileOrder", "normalizeTileLayout", "moveTileInLayout", "moveTileForDrop", "moveTileInOrder", "swapTilesForDrop", "pw-order-row", "pw-order-live", "pw-order-dropzone", "data-order-dropzone", "data-order-action", "_syncOrderRows", "_commitTileLayout", "pw-mapping-description"]) check(source.includes(token), `editor contract token: ${token}`);
for (const removed of ["_editorPreview", "_previewConfig", "_syncPreview", "_previewLive", "_handlePreviewClick", "_navigateTo", "_selectedTarget", "pw-editor-layout", "pw-editor-tile-hidden", "pw-editor-tile-selected", "data-editor-tile", "pw-battery-wave", "BATTERY_WAVE", "pw-battery-liquid", "@keyframes pw-battery"]) check(!source.includes(removed), `removed preview/legacy contract token stays absent: ${removed}`);
check(source.includes("legacyTiles && legacyTiles[id] === false") && source.includes("recordVisible.has(id)") && source.includes("visibility[id] = true"), "per-tile visibility defaults, explicit-flag precedence and legacy compatibility");
check(source.includes("const tileLayout = normalizeTileLayout(raw.tile_layout, raw.tile_order, raw.tiles)") && source.includes("tile_layout: tileLayout") && source.includes("tile_layout: this._config.tile_layout.map((record) => Object.assign({}, record))"), "canonical placement stored in Lovelace config with defensive copies and legacy migration");
check(source.includes("data-reading-state") && source.includes("function readingReason") && (source.includes('diag.value_invalid:') || source.includes('"diag.value_invalid"')), "detailed reading states and localized invalid-value diagnostics");
for (const token of ["--pw-terminal-bg: #101510", "--pw-terminal-value: #8dff9a", "--pw-terminal-label:", "font-variant-numeric", "forced-colors: active"]) check(source.includes(token), `terminal contract token: ${token}`);
check(source.includes(".pw-terminal-section-title") && !/\.pw-terminal-(?:section-title|key|value)\s*\{[^}]*text-transform:\s*uppercase/s.test(source), "terminal labels keep normal spelling and case");
check(source.includes('"pw-tile-grid pw-visual-grid"') || source.includes("pw-tile-grid pw-visual-grid"), "main tiles use the shared reorderable grid");
check(source.includes("--pw-runtime-base: color-mix(in srgb, var(--pw-runtime-tint) 14%, var(--pw-surface))") && source.includes("--pw-test-base: color-mix(in srgb, var(--pw-test-color) 14%, var(--pw-surface))"), "semantic tinted bases for layered runtime/test gradients");
check((source.match(/radial-gradient\(ellipse 115% 150%/g) || []).length >= 3 && source.includes("color-mix(in srgb, var(--pw-runtime-tint) 30%, transparent)") && source.includes("color-mix(in srgb, var(--pw-test-color) 30%, transparent)"), "layered runtime/test light uses three radial pools and the measured 30% peak");
check(source.includes("for (let segmentIndex = 0; segmentIndex < 100; segmentIndex += 1)") && source.includes("grid-template-columns: repeat(20, minmax(0, 1fr));") && source.includes("aspect-ratio: 1 / 1;"), "battery creates 100 square HTML segments in a 20-column grid");
check(source.includes(".pw-battery-segment { border: 1px solid CanvasText; background-color: Canvas !important; }") && source.includes(".pw-battery-segment.is-filled { background-color: CanvasText !important; }"), "forced-colors keeps battery squares distinguishable with system colors");
for (const [doc, nativeTerm] of [["README.md", "native"], ["README.pl.md", "natywnego"]]) {
  const text = fs.readFileSync(path.join(root, doc), "utf8").toLowerCase();
  for (const term of ["2.4.0", "tile_layout", "tile_order", "100", nativeTerm, "#8dff9a", "#101510"]) check(text.includes(term), `${doc} documents 2.4.0 placement, data states, terminal and native preview`);
}
check(!source.includes("count > 1") && !source.includes("bucket - previous.bucket > 1"), "empty Recorder buckets are not treated as discontinuities");
const stylesStart = source.indexOf("const STYLES = `");
const stylesEnd = source.indexOf("DOM helpers", stylesStart);
check(stylesStart > 0 && stylesEnd > stylesStart, "locatable local styles block");
const styles = source.slice(stylesStart, stylesEnd);
check(!/linear-gradient|url\(\s*["']?https?:/i.test(styles), "no bespoke linear gradients or remote style resources");
check(!/\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML/.test(source), "no HTML string injection");
const dist = fs.readdirSync(path.join(root, "dist")).filter((name) => name.endsWith(".js"));
check(dist.length === 1 && dist[0] === repository.filename, "one plugin JS at dist/<filename>");
if (problems.length) { console.error(`FAIL: ${problems.length} package checks failed`); for (const p of problems) console.error(` - ${p}`); process.exit(1); }
console.log(`OK card ${pkg.version}: Marketplace repository structure, metadata, docs, one dependency-free dist/${repository.filename}, native theming and read-only/history boundary`);
