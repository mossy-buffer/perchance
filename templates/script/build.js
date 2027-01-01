#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = __dirname;
const SRC_DIR = path.join(ROOT, "src");
const DIST_DIR = path.join(ROOT, "dist");
const OUT_FILE = path.join(DIST_DIR, "plugin.js");

const FILES = [
  "index.js"
];

const HEADER = `/**
 * Perchance Custom Script Template 0.1.0
 * - Zero external dependencies. No native dialogs (alert/confirm/prompt).
 */
(function () {
  "use strict";
`;
const FOOTER = "})();\n";

fs.mkdirSync(DIST_DIR, { recursive: true });
const body = FILES.map((f) => `\n  // === ${f} ===\n` + fs.readFileSync(path.join(SRC_DIR, f), "utf8")).join("");
const output = HEADER + body + FOOTER;

fs.writeFileSync(OUT_FILE, output, "utf8");
execFileSync(process.execPath, ["--check", OUT_FILE], { stdio: "inherit" });
console.log(`Built ${path.relative(ROOT, OUT_FILE)} (${FILES.length} modules) — syntax OK`);
