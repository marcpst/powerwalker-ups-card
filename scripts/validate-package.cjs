#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(root, rel));
const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };

let pkg, hacs, lock, source, css, dist;
try {
  pkg = JSON.parse(read("package.json"));
  hacs = JSON.parse(read("hacs.json"));
  lock = JSON.parse(read("package-lock.json"));
  source = read("src/powerwalker-ups-card.js");
  css = read("src/powerwalker-ups-card.css");
  dist = read("dist/powerwalker-ups-card.js");
} catch (error) {
  console.error(`FAIL: cannot read package files: ${error.message}`);
  process.exit(1);
}

const required = [
  "README.md", "CHANGELOG.md", "LICENSE", "hacs.json", "package.json", "package-lock.json",
  "src/powerwalker-ups-card.js", "src/powerwalker-ups-card.css", "dist/powerwalker-ups-card.js",
  "scripts/build.cjs", "scripts/validate-package.cjs", "tests/card-functional.cjs",
  ".github/workflows/ci.yml",
];
for (const file of required) check(exists(file), `missing ${file}`);
check(/^\d+\.\d+\.\d+$/.test(pkg.version), "package version is SemVer");
check(pkg.name === "powerwalker-ups-card", "package name");
check(pkg.license === "MIT", "MIT license in package metadata");
check(!pkg.dependencies && !pkg.devDependencies && !pkg.optionalDependencies, "card has no npm dependencies");
check(lock.lockfileVersion >= 3 && lock.version === pkg.version && lock.packages?.[""]?.version === pkg.version, "lockfile version matches package");
check(Object.keys(lock.packages || {}).length === 1, "lockfile has no installed dependencies");

const hacsKeys = new Set(["name", "filename", "render_readme", "homeassistant", "content_in_root", "country", "hacs", "hide_default_branch", "persistent_directory", "zip_release"]);
check(Object.keys(hacs).every((key) => hacsKeys.has(key)), "hacs.json contains only supported keys");
check(hacs.name === "PowerWalker UPS Card" && hacs.filename === "powerwalker-ups-card.js", "Marketplace name and plugin filename");
check(hacs.render_readme === true && /^\d{4}\.\d+\.\d+$/.test(hacs.homeassistant), "Marketplace README and Home Assistant minimum");
check(hacs.zip_release !== true && hacs.content_in_root !== true, "Marketplace installs the single dist module from the repository root");

const distFiles = fs.readdirSync(path.join(root, "dist"));
check(distFiles.length === 1 && distFiles[0] === hacs.filename, "dist contains exactly the Marketplace module");
const expectedDist = source.replace('"__PW_STYLES__"', `\`${css}\``);
check(dist === expectedDist, "dist is built from src JavaScript and CSS without drift");
check(source.includes(`const CARD_VERSION = "${pkg.version}";`) && dist.includes(`const CARD_VERSION = "${pkg.version}";`), "runtime version matches package.json");
check(source.includes('const CARD_TYPE = "powerwalker-ups-card";') && source.includes("customElements.define(CARD_TYPE"), "card custom element is preserved");
check(source.includes('customElements.define("powerwalker-ups-card-editor"'), "editor custom element is preserved");

try {
  new vm.Script(dist, { filename: "powerwalker-ups-card.js" });
} catch (error) {
  problems.push(`distribution syntax error: ${error.message}`);
}

// Optional visual tokens must never be required for rendering or interaction.
const optionalUses = [...css.matchAll(/var\(\s*--(?:halcyon|hx)-[a-z0-9-]+/gi)];
check(optionalUses.length > 0, "optional Halcyon token integration is present");
for (const match of optionalUses) {
  const after = css.slice(match.index + match[0].length);
  check(/^\s*,/.test(after), `optional token lacks fallback: ${match[0]}var(...)`);
}
check(/ha-card\.pw-card[\s\S]*?container-type:\s*inline-size/.test(css), "card is a local query container");
check(/zoom:\s*var\(--halcyon-zoom,\s*1\)/.test(css), "native zoom token has a neutral fallback");
check(/@container\s+pw-(?:card|tile|editor)\b/.test(css), "component layout responds to local containers");
check(/--pw-fw-number-role:\s*calc\(var\(--halcyon-number-weight,\s*var\(--halcyon-num-weight/.test(css), "numeric weight reads native Halcyon tokens");
check(/background-color:\s*var\(--pw-active-bg\)/.test(css), "active components use the shared active role");
check(!/--halcyon-(?:font|text|surface)/.test(source), "JavaScript does not detect or require Halcyon");

// The card is read-only: only the Recorder history WebSocket is allowed.
check(!/\bfetch\s*\(|XMLHttpRequest|EventSource|new WebSocket|\.callService\s*\(/.test(source), "no write, service-call or direct network APIs");
check(source.includes("hass.callWS") && source.includes("history/history_during_period"), "temperature history uses the documented read-only callWS");
check(!/^\s*(?:import|export)\s/m.test(source) && !/\brequire\s*\(/.test(source), "distribution has no imports or runtime dependencies");

const readme = read("README.md");
const changelog = read("CHANGELOG.md");
check(readme.includes(`?v=${pkg.version}`), "README installation query uses the current version");
check(!/Halcyon (?:is|as) (?:a )?(?:required )?(?:dependency|requirement)/i.test(readme), "README does not present Halcyon as a dependency");
check(readme.includes("Halcyon is optional. PowerWalker UPS Card works without Halcyon and uses Home Assistant-compatible fallback styles."), "README states the required optional-Halcyon contract");
for (const section of ["## Requirements", "## Installation", "## Configuration", "## Optional Halcyon styling", "## Troubleshooting"]) {
  check(readme.includes(section), `README section ${section}`);
}
check(changelog.includes(`## ${pkg.version} — `), "CHANGELOG contains the current version");
check(read("LICENSE").includes("MIT License"), "LICENSE is MIT");

if (problems.length) {
  console.error(`FAIL: ${problems.length} package check(s) failed`);
  for (const problem of problems) console.error(` - ${problem}`);
  process.exit(1);
}
console.log(`OK PowerWalker UPS Card ${pkg.version}: metadata, source/dist integrity, optional-token fallbacks and read-only surface validated`);
