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
for (const file of ["README.md", "README.pl.md", "LICENSE", "CHANGELOG.md", "docs/RELEASE_NOTES_2.2.0.md", "dist/powerwalker-ups-card.js"]) check(fs.existsSync(path.join(root, file)), `missing ${file}`);
check(pkg.version === release.version, "package/release version aligned");
check(release.tag === `v${pkg.version}`, "release tag aligned to SemVer");
check(!pkg.dependencies, "no runtime npm dependencies");
const source = fs.readFileSync(path.join(root, "dist", "powerwalker-ups-card.js"), "utf8");
check(source.includes('const CARD_VERSION = "2.2.0"'), "card version 2.2.0");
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
for (const token of ["TILE_DEFINITIONS", "MAPPING_GROUPS", "pw-editor-layout", "pw-editor-tile-hidden", "pw-editor-tile-selected", "_handlePreviewClick", "pw-mapping-description"]) check(source.includes(token), `editor contract token: ${token}`);
check(source.includes("this._config.tiles[tile.id] === false") && source.includes("raw.tiles && raw.tiles[tile] === false"), "per-tile visibility defaults and legacy compatibility");
check(source.includes("--pw-runtime-base: color-mix") && source.includes("--pw-test-base: color-mix"), "semantic tinted bases for layered runtime/test gradients");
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
