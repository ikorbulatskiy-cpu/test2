import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm, writeFile, cp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archive = path.join(root, "Galaxy 2.zip");
const originalSource = path.join(root, "public", "web", "original-source");
const apkAssetsOutput = path.join(originalSource, "apk-assets");
const temp = await mkdtemp(path.join(tmpdir(), "galaxy-web-"));

async function inventoryFiles(directory, prefix) {
  const rows = [];
  async function visit(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      else if (entry.isFile()) {
        const bytes = await readFile(absolute);
        rows.push({
          path: path.posix.join(prefix, path.relative(directory, absolute).split(path.sep).join("/")),
          bytes: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex")
        });
      }
    }
  }
  await visit(directory);
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}

try {
  const entries = execFileSync("unzip", ["-Z1", archive], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
  const apkEntry = entries.find((entry) => path.posix.basename(entry) === "Galaxy-10.0.13.apk");
  if (!apkEntry) throw new Error("Galaxy-10.0.13.apk was not found inside Galaxy 2.zip.");

  const apkPath = path.join(temp, "Galaxy-10.0.13.apk");
  const apkBytes = execFileSync("unzip", ["-p", archive, apkEntry], { maxBuffer: 64 * 1024 * 1024 });
  await writeFile(apkPath, apkBytes);

  const decoded = path.join(temp, "decoded");
  execFileSync("apktool", ["d", "-f", "-s", "-o", decoded, apkPath], { stdio: "inherit" });

  const sourceLayouts = path.join(decoded, "res", "layout");
  for (const name of ["ac_galaxy_login.xml", "ac_galaxy_register.xml", "ac_galaxy_full.xml", "fr_planet.xml"]) {
    const file = path.join(sourceLayouts, name);
    try {
      const xml = await readFile(file, "utf8");
      console.log(`\\n===== VERIFIED APK SOURCE: ${name} =====\\n${xml}\\n===== END ${name} =====`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      console.log(`APK layout not present: ${name}`);
    }
  }

  const decodedResources = path.join(decoded, "res");
  const originalResourceSource = path.join(originalSource, "res");
  await rm(originalResourceSource, { recursive: true, force: true });
  await mkdir(originalResourceSource, { recursive: true });
  for (const directory of await readdir(decodedResources, { withFileTypes: true })) {
    if (!directory.isDirectory()) continue;
    if (!/^(layout|values(?:-[\w-]+)?)$/.test(directory.name)) continue;
    await cp(path.join(decodedResources, directory.name), path.join(originalResourceSource, directory.name), { recursive: true });
  }


  const layoutNames = (await readdir(sourceLayouts)).filter((name) => name.endsWith(".xml"));
  const layoutText = await Promise.all(layoutNames.map((name) => readFile(path.join(sourceLayouts, name), "utf8")));
  const stringIds = [...new Set(layoutText.flatMap((xml) => [...xml.matchAll(/@string\/([A-Za-z0-9_]+)/g)].map((match) => match[1])))];
  console.log("\n===== ORIGINAL APK RESOURCE EXTRACTION =====");
  console.log(`Layouts preserved: ${layoutNames.length}`);
  console.log(`String references found in layouts: ${stringIds.length}`);
  for (const id of stringIds) {
    let found = false;
    for (const directory of (await readdir(path.join(decoded, "res"), { withFileTypes: true })).filter((entry) => entry.isDirectory() && /^values(?:-[\w-]+)?$/.test(entry.name))) {
      const file = path.join(decoded, "res", directory.name, "strings.xml");
      try {
        const xml = await readFile(file, "utf8");
        const start = xml.indexOf('name="' + id + '"');
        if (start < 0) continue;
        const open = xml.lastIndexOf("<string", start);
        const close = xml.indexOf("</string>", start);
        if (open >= 0 && close >= 0) {
          console.log(directory.name + ": " + xml.slice(open, close + 9));
          found = true;
        }
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    if (!found) console.log("String resource not found in values directories: " + id);
  }
  console.log("===== END ORIGINAL APK RESOURCE EXTRACTION =====");

  const originalResources = path.join(root, "public", "web", "original-resources");
  await rm(originalResources, { recursive: true, force: true });
  await mkdir(originalResources, { recursive: true });
  for (const directory of await readdir(path.join(decoded, "res"), { withFileTypes: true })) {
    if (!directory.isDirectory() || !/^(drawable|mipmap)/.test(directory.name)) continue;
    await cp(path.join(decoded, "res", directory.name), path.join(originalResources, directory.name), { recursive: true });
  }

  const sourceAssets = path.join(decoded, "assets");
  await readdir(sourceAssets);
  await rm(apkAssetsOutput, { recursive: true, force: true });
  await mkdir(apkAssetsOutput, { recursive: true });
  await cp(sourceAssets, apkAssetsOutput, { recursive: true });

  // Keep APK assets separate from the official web assets. Both sources contain
  // overlapping filenames (for example smiles@2x.png), so merging them would
  // overwrite one original with another and invalidate the source inventory.
  const inventory = [
    ...await inventoryFiles(apkAssetsOutput, "original-source/apk-assets"),
    ...await inventoryFiles(originalResourceSource, "original-source/res"),
    ...await inventoryFiles(originalResources, "original-resources")
  ];
  await writeFile(path.join(root, "public", "web", "original-source", "apk-inventory.json"), JSON.stringify({
    sourceArchive: "Galaxy 2.zip",
    apkEntry,
    extractedFileCount: inventory.length,
    files: inventory
  }, null, 2));
  console.log("Extracted original APK assets and decoded Android layouts for source verification.");
  console.log("SHA-256 inventory written. Files indexed:", inventory.length);
} finally {
  await rm(temp, { recursive: true, force: true });
}
