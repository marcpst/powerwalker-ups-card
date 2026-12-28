#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const pkg = readJson("package.json");
const hacs = readJson("hacs.json");
const problems = [];
const check = (condition, message) => {
  if (!condition) problems.push(message);
};

const repositoryKeys = new Set([
  "content_in_root", "country", "filename", "hacs", "hide_default_branch",
  "homeassistant", "persistent_directory", "render_readme", "zip_release", "name",
]);
for (const file of ["README.md", "LICENSE", "CHANGELOG.md", "hacs.json", "package.json"]) {
  check(fs.existsSync(path.join(root, file)), `missing ${file}`);
}
check(/^\d+\.\d+\.\d+$/.test(pkg.version), "package version is SemVer");
check(hacs.name === "PowerWalker UPS Card", "Marketplace repository name");
check(hacs.filename === "powerwalker-ups-card.js", "Marketplace plugin filename");
check(hacs.render_readme === true && typeof hacs.homeassistant === "string", "Marketplace metadata fields");
check(Object.keys(hacs).every((key) => repositoryKeys.has(key)), "unsupported hacs.json key");
check(!pkg.dependencies && !pkg.devDependencies, "no npm dependencies");

const distDir = path.join(root, "dist");
const modules = fs.readdirSync(distDir).filter((name) => name.endsWith(".js"));
check(modules.length === 1 && modules[0] === hacs.filename, "one distribution module named by hacs.json");
const source = fs.readFileSync(path.join(distDir, hacs.filename), "utf8");
check(source.includes(`const CARD_VERSION = "${pkg.version}"`), "runtime version matches package.json");
check(source.length > 1000, "distribution module is not empty");

if (problems.length) {
  console.error(`FAIL: ${problems.length} package checks failed`);
  for (const problem of problems) console.error(` - ${problem}`);
  process.exit(1);
}
console.log(`OK card ${pkg.version}: Marketplace metadata, required files and distribution module`);
