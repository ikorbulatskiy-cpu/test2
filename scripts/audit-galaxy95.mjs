import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const apk = path.join(root, "galaxy95.apk");
const out = path.join(root, "galaxy95-audit");
const decoded = path.join(out, "decoded");
await mkdir(out, { recursive: true });
const bytes = await readFile(apk);
const sha256 = createHash("sha256").update(bytes).digest("hex");
execFileSync("apktool", ["d", "-f", "-o", decoded, apk], { stdio: "inherit" });

async function walk(dir, base = dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await walk(full, base));
    else if (entry.isFile()) {
      const info = await stat(full);
      result.push({ path: path.relative(base, full).split(path.sep).join("/"), bytes: info.size });
    }
  }
  return result;
}
const inventory = await walk(decoded);
const layoutsDir = path.join(decoded, "res", "layout");
const layouts = [];
try {
  for (const name of (await readdir(layoutsDir)).filter(n => n.endsWith(".xml")).sort()) {
    const text = await readFile(path.join(layoutsDir, name), "utf8");
    const ids = [...text.matchAll(/@\+?id\/([A-Za-z0-9_]+)/g)].map(m => m[1]);
    const customViews = [...text.matchAll(/<([A-Za-z0-9_.]+)(?:\\s|>)/g)].map(m => m[1]).filter(n => n.includes("."));
    layouts.push({ name, bytes: Buffer.byteLength(text), ids: [...new Set(ids)], customViews: [...new Set(customViews)] });
    await writeFile(path.join(out, "layout-" + name), text);
  }
} catch {}
const values = [];
for (const item of inventory.filter(x => /^res\/values[^/]*\/[^/]+\.xml$/.test(x.path))) {
  const text = await readFile(path.join(decoded, "res", item.path.split("/").slice(1).join(path.sep)), "utf8").catch(() => "");
  for (const m of text.matchAll(/<string(?:\s+name="([^"]+)")?[^>]*>([\s\S]*?)<\/string>/g)) {
    const value = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (value) values.push({ file: item.path, name: m[1] || null, value: value.slice(0, 500) });
  }
}
const manifest = await readFile(path.join(decoded, "AndroidManifest.xml"), "utf8").catch(() => "");
const report = {
  source: "galaxy95.apk",
  sha256,
  apkBytes: bytes.length,
  packageName: manifest.match(/package="([^"]+)"/)?.[1] || null,
  versionCode: manifest.match(/versionCode="([^"]+)"/)?.[1] || null,
  versionName: manifest.match(/versionName="([^"]+)"/)?.[1] || null,
  permissions: [...manifest.matchAll(/<uses-permission[^>]+android:name="([^"]+)"/g)].map(m => m[1]),
  decodedFileCount: inventory.length,
  layoutCount: layouts.length,
  layouts,
  strings: values,
  resourceInventory: inventory,
  limitations: [
    "Static APK resource and manifest inspection only.",
    "This report does not reconstruct runtime behavior, server-side logic, live game data, or private network protocols.",
    "Original copyrighted assets and code are catalogued for analysis, not copied into the independent product."
  ]
};
await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2));
await writeFile(path.join(out, "report.md"), [
  "# galaxy95.apk static audit",
  "",
  "- SHA-256: " + sha256,
  "- APK bytes: " + bytes.length,
  "- Package: " + (report.packageName || "not parsed"),
  "- Version: " + (report.versionName || "not parsed"),
  "- Decoded files: " + inventory.length,
  "- Layout XML files: " + layouts.length,
  "",
  "## Permissions",
  ...report.permissions.map(x => "- " + x),
  "",
  "## Layouts",
  ...layouts.map(x => "- " + x.name + " (" + x.bytes + " bytes), ids: " + x.ids.join(", ")),
  "",
  "## Limits",
  ...report.limitations.map(x => "- " + x)
].join("\n"));
console.log("GALAXY95_AUDIT_SUMMARY");
console.log(JSON.stringify({ sha256, apkBytes: bytes.length, packageName: report.packageName, versionName: report.versionName, decodedFileCount: inventory.length, layoutCount: layouts.length, permissions: report.permissions, layouts: layouts.map(x => ({name:x.name, ids:x.ids})) }, null, 2));
