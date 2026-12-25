#!/usr/bin/env node
"use strict";

// Mirrors publicly reachable Galaxy image resources referenced by the
// checked-in 10.0.13 inventory. Original responses are kept as PNG files;
// the researched WebP inventory is never overwritten.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const manifestPath = path.join(root, "public/assets/galaxy-10.0.13-manifest.json");
const outputRoot = path.join(root, "public/assets/galaxy-original-server");
const reportPath = path.join(outputRoot, "DOWNLOAD-MANIFEST.json");
const groups = new Set(["hb", "aura", "rating"]);
const concurrency = Math.max(1, Math.min(12, Number(process.env.ASSET_SYNC_CONCURRENCY) || 6));

if (!fs.existsSync(manifestPath)) {
  console.error("Galaxy asset inventory not found:", manifestPath);
  process.exit(1);
}

const inventory = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const assets = (inventory.assets || []).filter(item => groups.has(item.group));
if (!assets.length) {
  console.error("No eligible public Galaxy image paths were found in the inventory.");
  process.exit(1);
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

async function download(item) {
  const basename = path.basename(item.file).replace(/\\.webp$/i, "");
  const filename = basename + ".png";
  const relativePath = path.join(item.group, filename);
  const destination = path.join(outputRoot, relativePath);
  const url = "https://galaxy.mobstudio.ru/server_pics/" + item.group + "/" + encodeURIComponent(filename);

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
      return { inventoryPath: item.file, url, status: response.status, downloaded: false };
    }
    const contentType = response.headers.get("content-type") || "";
    const buffer = Buffer.from(await response.arrayBuffer());
    const isPng = buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (!contentType.toLowerCase().includes("image/") || !isPng) {
      return { inventoryPath: item.file, url, status: "invalid-image-response", downloaded: false };
    }
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, buffer);
    return {
      inventoryPath: item.file,
      downloadedPath: path.relative(root, destination).split(path.sep).join("/"),
      url,
      bytes: buffer.length,
      sha256: sha256(buffer),
      downloaded: true
    };
  } catch (error) {
    return { inventoryPath: item.file, url, status: error.message, downloaded: false };
  }
}

async function main() {
  fs.mkdirSync(outputRoot, { recursive: true });
  const results = new Array(assets.length);
  let cursor = 0;
  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= assets.length) return;
      results[index] = await download(assets[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, assets.length) }, worker));

  const successful = results.filter(result => result.downloaded);
  const failed = results.filter(result => !result.downloaded);
  const report = {
    source: "https://galaxy.mobstudio.ru/server_pics/",
    inventory: "public/assets/galaxy-10.0.13-manifest.json",
    note: "Only publicly served image files were mirrored. This does not include server code, private APIs, or the 133 local smile files.",
    requested: assets.length,
    downloaded: successful.length,
    failed: failed.length,
    files: results
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\\n");
  console.log(`Galaxy public assets: ${successful.length}/${assets.length} downloaded.`);
  console.log("Report:", path.relative(root, reportPath));
  if (failed.length) {
    console.error("Missing or invalid files:", failed.length);
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
