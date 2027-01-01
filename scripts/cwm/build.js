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
 * Perchance Character & World Manager 7.6.1 (Mobile-First Bottom Nav & First-Class Image Tab)
 * - Dedicated Image Tab: 1-tap access with preview-first layout, Pose & Camera, and collapsible overrides
 * - Slim 1-Row Top Header: triples usable screen height on mobile (quick Analyze & Step Back buttons)
 * - Thumb-Friendly Bottom Tab Bar: Now | Image | Style | State | More with safe-area padding
 * - Toasts raised above bottom bar; larger 42-44px mobile touch targets. Zero dependencies.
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
