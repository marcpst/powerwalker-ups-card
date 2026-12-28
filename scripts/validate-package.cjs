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
for (const file of ["README.md", "README.pl.md", "LICENSE", "CHANGELOG.md", "docs/RELEASE_NOTES_2.2.0.md", "docs/RELEASE_NOTES_2.3.0.md", "docs/RELEASE_NOTES_2.4.0.md", "docs/RELEASE_NOTES_2.5.0.md", "docs/RELEASE_NOTES_3.0.0.md", "dist/powerwalker-ups-card.js"]) check(fs.existsSync(path.join(root, file)), `missing ${file}`);
check(pkg.version === release.version, "package/release version aligned");
check(release.tag === `v${pkg.version}`, "release tag aligned to SemVer");
check(!pkg.dependencies, "no runtime npm dependencies");
const source = fs.readFileSync(path.join(root, "dist", "powerwalker-ups-card.js"), "utf8");
check(pkg.version === "3.0.0", "release version is 3.0.0");
check(source.includes(`const CARD_VERSION = "${pkg.version}"`), "runtime card version matches package/release metadata");
check(source.includes('type: "history/history_during_period"'), "official history command");
check(source.includes("this._hass.callWS(request)"), "authenticated hass.callWS");
for (const forbidden of ["write_register", "write_registers", "write_coil", "read_holding_registers", "pymodbus", "new WebSocket", "fetch(", "XMLHttpRequest", "callService", "hass.services", "chart.js", "setInterval(", "setTimeout(", "localStorage", "sessionStorage", "indexedDB", "sensor.ups_", "Wszystko w porządku"]) {
  check(!source.includes(forbidden), `forbidden source token: ${forbidden}`);
}
const privateTokens = [...new Set([...source.matchAll(/--halcyon-[a-z0-9-]+/g)].map((match) => match[0]))];
check(privateTokens.length >= 20 && privateTokens.every((token) => source.includes(`var(${token},`)), "every optional Halcyon token is consumed only through an explicit fallback");
check(!/--hx-(?!g\b)[a-z0-9-]+/i.test(source) && source.includes("var(--hx-g, none)"), "only the real optional --hx-g sheen is read; no other private --hx-* flag exists");
check(!/@import|Halcyon\.js|halcyon-cards|halcyon-ui|url\(\s*["']?https?:/.test(source), "no Halcyon/remote asset import or runtime dependency");
check(!/halcyon-(?:modern|night|mono|mission|tactile|dot|monochrome|minimal|condensed|glass|porcelain)|\[data-theme|body\.theme/.test(source), "no theme detection by Halcyon name or DOM selector");
for (const token of ["--primary-text-color", "--secondary-text-color", "--card-background-color", "--ha-card-background", "--primary-color", "--accent-color", "--secondary-background-color", "--ha-font-family-body", "--ha-font-family-heading", "--ha-font-weight-heading", "--ha-tile-border-radius"]) check(source.includes(`var(${token}`), `native Home Assistant token: ${token}`);
check(source.includes("@media (prefers-contrast: more), (prefers-reduced-transparency: reduce)"), "decorative washes respect contrast/transparency preferences");
check(source.includes("@media (forced-colors: active)"), "forced-colors adaptation");
check(source.includes("@media (prefers-reduced-motion: reduce)"), "reduced motion adaptation");
check(source.includes('class="pw-terminal"') || source.includes('"pw-terminal"'), "monospace terminal diagnostics markup");
check(source.includes("gapBefore") && source.includes("invalidPending"), "Recorder sparse observations and explicit invalid gaps handled separately");
for (const token of ["TILE_DEFINITIONS", "MAPPING_GROUPS", "DEFAULT_TILE_ORDER", "DEFAULT_TILE_LAYOUT", "TILE_SECTIONS", "normalizeTileOrder", "normalizeTileLayout", "normalizeDisplayModes", "DISPLAY_MODES", "tile_display_modes", "data-tile-mode", "confirmedUnsupportedEvidence", "CONFIRMED_UNSUPPORTED_ROLES", "moveTileInLayout", "moveTileForDrop", "moveTileInOrder", "swapTilesForDrop", "pw-order-row", "pw-order-live", "pw-order-dropzone", "data-order-dropzone", "data-order-action", "_syncOrderRows", "_commitTileLayout", "pw-mapping-description"]) check(source.includes(token), `editor contract token: ${token}`);
for (const removed of ["_editorPreview", "_previewConfig", "_syncPreview", "_previewLive", "_handlePreviewClick", "_navigateTo", "_selectedTarget", "pw-editor-layout", "pw-editor-tile-hidden", "pw-editor-tile-selected", "data-editor-tile", "pw-battery-wave", "BATTERY_WAVE", "pw-battery-liquid", "@keyframes pw-battery"]) check(!source.includes(removed), `removed preview/legacy contract token stays absent: ${removed}`);
check(source.includes("legacyTiles && legacyTiles[id] === false") && source.includes("recordVisible.has(id)") && source.includes("visibility[id] = true"), "per-tile visibility defaults, explicit-flag precedence and legacy compatibility");
check(source.includes("const normalizedLayout = normalizeTileLayout(raw.tile_layout, raw.tile_order, raw.tiles)") && source.includes("const tileLayout = normalizedLayout.map") && source.includes("tile_layout: tileLayout") && source.includes("tile_layout: this._config.tile_layout.map((record) => Object.assign({}, record))"), "canonical placement stored in Lovelace config with defensive copies and legacy migration");
check(source.includes("const tileDisplayModes = normalizeDisplayModes(raw.tile_display_modes, raw.tiles, normalizedLayout)") && source.includes("tile_display_modes: tileDisplayModes") && source.includes("tile_display_modes: Object.assign({}, this._config.tile_display_modes)") && source.includes('DISPLAY_MODES = Object.freeze(["auto", "always_show", "always_hide"])'), "tri-state display modes persist separately with defensive copies and auto default");
check(source.includes("confirmedUnsupportedEvidence(hass, selection, roleData, role, info)") && source.includes("healthyOwnReading") && source.includes("info.status !== \"unavailable\"") && source.includes("powerwalker_ups_parameter_supported"), "auto-hide requires reliable metadata or confirmed healthy-device role evidence, never bare unavailable");
check(source.includes('display.unavailable_label') && source.includes("forcedUnavailable ? unavailableLabel : info.valueText"), "always-show mode renders a localized unavailable label without fabricated values");
check(source.includes("data-reading-state") && source.includes("function readingReason") && (source.includes('diag.value_invalid:') || source.includes('"diag.value_invalid"')), "detailed reading states and localized invalid-value diagnostics");
for (const token of ["--pw-terminal-bg: var(--pw-surface-2)", "--pw-terminal-border: var(--pw-line)", "--pw-terminal-label: var(--pw-muted)", "--pw-terminal-value: var(--pw-text)", "--pw-terminal-accent: var(--pw-accent-text)", "--pw-terminal-focus: var(--pw-focus)", "--pw-terminal-danger: var(--pw-text-strong)", "font-variant-numeric", "forced-colors: active"]) check(source.includes(token), `native-theme terminal contract token: ${token}`);
for (const token of ["var(--ha-card-background", "var(--card-background-color", "var(--primary-text-color", "var(--secondary-text-color", "var(--divider-color", "var(--primary-color", "var(--ha-card-border-color"]) check(source.includes(token), `terminal derives from standard HA token: ${token}`)
check(source.includes(".pw-terminal-section-title") && !/\.pw-terminal-(?:section-title|key|value)\s*\{[^}]*text-transform:\s*uppercase/s.test(source), "terminal labels keep normal spelling and case");
check(source.includes('"pw-tile-grid pw-visual-grid"') || source.includes("pw-tile-grid pw-visual-grid"), "main tiles use the shared reorderable grid");
check(source.includes("--pw-sheen: var(--hx-g, none)") && source.includes("background-color: var(--pw-highlight-bg);\n  background-image: var(--pw-sheen);"), "runtime/test consume only the real optional theme sheen over an accent-tinted native surface");
check(source.includes("--pw-highlight-bg: color-mix(in srgb, var(--pw-accent) 22%, var(--pw-surface-2))") && source.includes("--pw-highlight-hover-bg: color-mix(in srgb, var(--pw-accent) 18%, var(--pw-surface-3))") && source.includes("--pw-highlight-active-bg: color-mix(in srgb, var(--pw-accent) 16%, var(--pw-surface-3))"), "interaction highlight roles are local accent/surface mixes with accessible hover/active ceilings");
check(!/--pw-(?:runtime-(?:tint|base|hover-base)|test-(?:color|base)|ok|warn|danger|info|on-accent)\b/.test(source) && !/radial-gradient|--success-color|--warning-color|--error-color|--info-color/.test(source), "no fixed yellow/green/red/amber palette or replacement gradient remains in runtime");
check(source.includes("--pw-gauge-level: var(--pw-accent-text)") && source.includes("--pw-temp-graph-color: var(--pw-accent-text)") && !source.includes("data-gauge-band=") && !source.includes("[data-chart-tone"), "gauge and temperature graphics follow theme accent-text, never load/temperature status CSS bands; stable data hooks may remain for behaviour");
check(source.includes(".pw-test-result-tile[data-test-tone=\"ok\"],\n.pw-test-result-tile[data-test-tone=\"danger\"] {\n  --pw-test-ink: var(--pw-highlight-ink);") && (source.match(/--pw-test-ink:/g) || []).length === 3, "positive and negative battery tests share one theme highlight and neutral/forced-color ink roles; outcome remains text/value/icon semantics");
check(source.includes("--pw-runtime-ink: CanvasText !important") && source.includes("--pw-terminal-bg: Canvas !important") && source.includes("--pw-terminal-focus: Highlight !important") && source.includes("background-image: none !important"), "forced-colors overrides highlight ink and theme aliases with system colors and no gradients");
check(source.includes("for (let segmentIndex = 0; segmentIndex < 100; segmentIndex += 1)") && source.includes("grid-template-columns: repeat(20, minmax(0, 1fr));") && source.includes("aspect-ratio: 1 / 1;"), "battery creates 100 square HTML segments in a 20-column grid");
check(source.includes(".pw-battery-segment { border: 1px solid CanvasText; background-color: Canvas !important; }") && source.includes(".pw-battery-segment.is-filled { background-color: CanvasText !important; }"), "forced-colors keeps battery squares distinguishable with system colors");
for (const [doc, nativeTerm, themeTerm] of [["README.md", "native", "theme-driven"], ["README.pl.md", "natywnego", "sterowana motywem"]]) {
  const text = fs.readFileSync(path.join(root, doc), "utf8").toLowerCase();
  for (const term of ["3.0.0", themeTerm, "gradients", "tile_layout", "tile_order", "tile_display_modes", "always_show", "always_hide", "100", nativeTerm]) check(text.includes(term), `${doc} documents 3.0 theme layer, display modes, placement, battery and native preview`);
}
check(!source.includes("count > 1") && !source.includes("bucket - previous.bucket > 1"), "empty Recorder buckets are not treated as discontinuities");
const stylesStart = source.indexOf("const STYLES = `");
const stylesEnd = source.indexOf("DOM helpers", stylesStart);
check(stylesStart > 0 && stylesEnd > stylesStart, "locatable local styles block");
const styles = source.slice(stylesStart, stylesEnd);
const terminalPaletteBlock = styles.slice(styles.indexOf(".pw-diagnostics {"), styles.indexOf("}", styles.indexOf(".pw-diagnostics {")) + 1);
check(terminalPaletteBlock.length > 100 && !/#[0-9a-f]{3,8}\b/i.test(terminalPaletteBlock), "Diagnostics aliases contain no hard-coded green/black/light colors");
check(!/#[0-9a-f]{3,8}\b/i.test(styles) && !/\brgba?\(/i.test(styles), "complete visual layer contains no hard-coded hex/rgb palette");
check(!/(?:linear|radial|conic)-gradient\(|url\(\s*["']?https?:|@import/i.test(styles), "no card-authored gradient wash, remote style resource or theme import");
check(!/--(?:success|warning|error|info|state-active)-color\b|--pw-(?:ok|warn|danger|info|on-accent)\b/.test(styles), "no semantic status colour role or palette remains in styles");
check(styles.includes("border: var(--pw-card-border-width) solid var(--pw-card-border)") && styles.includes("background: var(--pw-card-bg)") && styles.includes("box-shadow: var(--pw-shadow)"), "outer card delegates background, frame and elevation to active theme");
check(!/\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML/.test(source), "no HTML string injection");
const dist = fs.readdirSync(path.join(root, "dist")).filter((name) => name.endsWith(".js"));
check(dist.length === 1 && dist[0] === repository.filename, "one plugin JS at dist/<filename>");
if (problems.length) { console.error(`FAIL: ${problems.length} package checks failed`); for (const p of problems) console.error(` - ${p}`); process.exit(1); }
console.log(`OK card ${pkg.version}: Marketplace repository structure, metadata, docs, one dependency-free dist/${repository.filename}, native theming and read-only/history boundary`);
