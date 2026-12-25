#!/usr/bin/env node
"use strict";

// Install the original Galaxy 10.0.13 asset bundle without changing game data.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const archive = path.resolve(process.argv[2] || "../galaxy-original-assets.zip");
const target = path.resolve("public/assets/galaxy");
const temp = path.resolve(".galaxy-assets-import");
if (!fs.existsSync(archive)) {
  console.error("Asset archive not found:", archive);
  process.exit(1);
}
fs.rmSync(temp, { recursive: true, force: true });
fs.mkdirSync(temp, { recursive: true });
try {
  execFileSync("unzip", ["-q", archive, "-d", temp], { stdio: "inherit" });
  const manifestPath = path.join(temp, "ASSET-MANIFEST.json");
  if (!fs.existsSync(manifestPath)) throw new Error("ASSET-MANIFEST.json is missing");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const files = manifest.files || [];
  if (!files.length) throw new Error("Manifest contains no asset records");
  for (const item of files) {
    const source = path.join(temp, item.path);
    if (!fs.existsSync(source)) throw new Error("Missing asset: " + item.path);
    const digest = crypto.createHash("sha256").update(fs.readFileSync(source)).digest("hex");
    if (digest !== item.sha256) throw new Error("SHA-256 mismatch: " + item.path);
  }
  fs.mkdirSync(target, { recursive: true });
  for (const item of files) {
    const source = path.join(temp, item.path);
    const destination = path.join(target, item.path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
  }
  fs.copyFileSync(manifestPath, path.join(target, "ASSET-MANIFEST.json"));
  console.log(`Installed ${files.length} verified original assets into ${target}`);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
