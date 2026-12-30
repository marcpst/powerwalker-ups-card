#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const sourcePath = path.join(root, "src", "powerwalker-ups-card.js");
const cssPath = path.join(root, "src", "powerwalker-ups-card.css");
const distPath = path.join(root, "dist", "powerwalker-ups-card.js");
const source = fs.readFileSync(sourcePath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const placeholder = '"__PW_STYLES__"';

if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw new Error("package.json version is not SemVer");
if (!source.includes(`const CARD_VERSION = "${pkg.version}";`)) throw new Error("source CARD_VERSION differs from package.json");
if (source.split(placeholder).length !== 2) throw new Error("source must contain one stylesheet placeholder");
if (css.includes("`") || css.includes("${")) throw new Error("stylesheet contains a template-literal delimiter");
if (!css.trim()) throw new Error("stylesheet is empty");

const output = source.replace(placeholder, `\`${css}\``);
fs.mkdirSync(path.dirname(distPath), { recursive: true });
fs.writeFileSync(distPath, output);
console.log(`Built dist/powerwalker-ups-card.js (${Buffer.byteLength(output)} bytes, version ${pkg.version})`);
