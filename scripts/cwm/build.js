#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = __dirname;
const SRC_DIR = path.join(ROOT, "src");
const DIST_DIR = path.join(ROOT, "dist");
const OUT_FILE = path.join(DIST_DIR, "cwm.js");

// Explicit concatenation order (doubles as architecture index)
const FILES = [
  "config.js",

  "core/utils.js",
  "core/perchance.js",
  "core/state.js",
  "core/json.js",

  "domain/clothing.js",
  "domain/time.js",
  "domain/psychology.js",
  "domain/memory.js",

  "engine/reminder.js",
  "engine/fact-engine.js",
  "engine/analyzer.js",
  "engine/bootstrap.js",
  "engine/wardrobe-gen.js",
  "engine/image.js",

  "ui/styles.js",
  "ui/modals.js",
  "ui/render.js",
  "ui/events.js"
];

const HEADER = `/**
 * Perchance Character & World Manager 7.5.1 (Hidden-from-AI Bootstrap Config & BM25 Memory)
 * - Zero-Context Bootstrap Config: supports Wardrobe/Style, Dislikes, and Setting inside
 *   [SYSTEM; hiddenFrom=ai] initialMessages (including collapsible <details> blocks) so they
 *   consume 0 AI context tokens while keeping full CWM bootstrap fidelity
 * - Keeps all v7.5.0 features: BM25 Memory Archive (300 entries), Lorebook .txt Export,
 *   Shared Sessions, Allure & Context-Sorted Wardrobe, Bilingual DE/EN (zero dependencies).
 */
(function () {
  "use strict";
`;

const FOOTER = "})();\n";

fs.mkdirSync(DIST_DIR, { recursive: true });
const body = FILES.map((f) => {
  const banner = `\n  // === ${f} ===\n`;
  return banner + fs.readFileSync(path.join(SRC_DIR, f), "utf8");
}).join("");
const output = HEADER + body + FOOTER;

fs.writeFileSync(OUT_FILE, output, "utf8");
execFileSync(process.execPath, ["--check", OUT_FILE], { stdio: "inherit" });

const lines = output.split("\n").length - 1;
const kb = (Buffer.byteLength(output, "utf8") / 1024).toFixed(1);
console.log(`Built ${path.relative(ROOT, OUT_FILE)} (${FILES.length} modules, ${lines} lines, ${kb} KB) — syntax OK`);
