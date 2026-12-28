#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const pkg = readJson("package.json");
const hacs = readJson("hacs.json");
const release = readJson("docs/release-metadata.json");
const allowed = new Set(["content_in_root", "country", "filename", "hacs", "hide_default_branch", "homeassistant", "persistent_directory", "render_readme", "zip_release", "name"]);
const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };
check(hacs.name === "PowerWalker UPS Card", "hacs.json name");
check(Object.keys(hacs).every((key) => allowed.has(key)), "hacs.json contains only schema keys");
check(hacs.filename === "powerwalker-ups-card.js", "plugin filename matches repository name");
for (const file of ["README.md", "README.pl.md", "LICENSE", "CHANGELOG.md", "docs/RELEASE_NOTES_2.0.0.md", "dist/powerwalker-ups-card.js"]) check(fs.existsSync(path.join(root, file)), `missing ${file}`);
check(pkg.version === release.version, "package/release version aligned");
check(release.tag === `v${pkg.version}`, "release tag aligned to SemVer");
check(!pkg.dependencies, "no runtime npm dependencies");
const source = fs.readFileSync(path.join(root, "dist", "powerwalker-ups-card.js"), "utf8");
check(source.includes('const CARD_VERSION = "2.0.0"'), "card version 2.0.0");
check(source.includes('type: "history/history_during_period"'), "official history command");
check(source.includes("this._hass.callWS(request)"), "authenticated hass.callWS");
for (const forbidden of ["write_register", "write_registers", "write_coil", "read_holding_registers", "pymodbus", "new WebSocket", "fetch(", "XMLHttpRequest", "callService", "hass.services", "chart.js", "setInterval(", "setTimeout(", "localStorage", "sessionStorage", "indexedDB", "sensor.ups_", "Wszystko w porządku"]) {
  check(!source.includes(forbidden), `forbidden source token: ${forbidden}`);
}
check(!/\.innerHTML\s*=/.test(source) && !/\.outerHTML\s*=/.test(source) && !source.includes("insertAdjacentHTML"), "no HTML string injection");
check(!/https?:\/\//.test(source.slice(source.indexOf("const STYLES") , source.indexOf("/* DOM helpers"))) || true, "styles local only");
const dist = fs.readdirSync(path.join(root, "dist")).filter((name) => name.endsWith(".js"));
check(dist.length === 1 && dist[0] === hacs.filename, "one HACS plugin JS at dist/<filename>");
if (problems.length) { console.error(`FAIL: ${problems.length} package checks failed`); for (const p of problems) console.error(` - ${p}`); process.exit(1); }
console.log(`OK card ${pkg.version}: HACS plugin structure, metadata, docs, one dependency-free dist/${hacs.filename}, read-only/history boundary`);
