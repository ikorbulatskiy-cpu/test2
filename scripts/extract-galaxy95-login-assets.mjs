import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apk = path.join(root, "galaxy95.apk");
const output = path.join(root, "public", "independent", "assets");
const temp = await mkdtemp(path.join(tmpdir(), "galaxy95-assets-"));
const decoded = path.join(temp, "decoded");

async function listFiles(directory, prefix = "") {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    const relative = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) result.push(...await listFiles(absolute, relative));
    else if (entry.isFile()) result.push({ absolute, relative });
  }
  return result.sort((a, b) => a.relative.localeCompare(b.relative));
}

try {
  execFileSync("apktool", ["d", "-f", "-o", decoded, apk], { stdio: "inherit" });
  await mkdir(output, { recursive: true });

  const loginResources = [
    { source: "res/drawable-xhdpi/logo_title.png", output: "logo_title.png", width: 208, height: 96 },
    { source: "res/drawable-xhdpi/default_userpic.png", output: "default_userpic.png", width: 100, height: 100 }
  ];
  const loginManifest = [];
  for (const resource of loginResources) {
    const sourcePath = path.join(decoded, resource.source);
    const bytes = await readFile(sourcePath);
    if (bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
      throw new Error("Missing or invalid decoded APK PNG: " + resource.source);
    }
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    if (width !== resource.width || height !== resource.height) {
      throw new Error("Unexpected dimensions for " + resource.source + ": " + width + "x" + height);
    }
    await writeFile(path.join(output, resource.output), bytes);
    loginManifest.push({
      sourceApk: "galaxy95.apk",
      sourceEntry: resource.source,
      output: "independent/assets/" + resource.output,
      bytes: bytes.length,
      width,
      height,
      sha256: createHash("sha256").update(bytes).digest("hex")
    });
  }

  const appearanceRoot = path.join(decoded, "assets", "hb");
  const appearanceFiles = await listFiles(appearanceRoot);
  if (appearanceFiles.length !== 142) {
    throw new Error("Expected 142 decoded Galaxy 9.5.42 appearance resources under assets/hb/, found " + appearanceFiles.length);
  }

  const appearanceOutput = path.join(output, "appearance");
  await rm(appearanceOutput, { recursive: true, force: true });
  await mkdir(appearanceOutput, { recursive: true });
  const appearanceManifest = [];
  for (const file of appearanceFiles) {
    const bytes = await readFile(file.absolute);
    const destination = path.join(appearanceOutput, file.relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(file.absolute, destination);
    if (bytes.length < 26 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
      throw new Error("Invalid PNG appearance resource: " + file.relative);
    }
    appearanceManifest.push({
      sourceEntry: "assets/hb/" + file.relative,
      output: "independent/assets/appearance/" + file.relative,
      bytes: bytes.length,
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
      colorType: bytes[25],
      sha256: createHash("sha256").update(bytes).digest("hex")
    });
  }


  const smaliRoots = (await readdir(decoded, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && (entry.name === "smali" || /^smali_classes[0-9]+$/.test(entry.name)))
    .map((entry) => path.join(decoded, entry.name));
  const smaliFiles = [];
  for (const directory of smaliRoots) smaliFiles.push(...(await listFiles(directory)).filter((file) => file.relative.endsWith(".smali")));
  const appearanceReferences = [];
  for (const file of smaliFiles) {
    const source = await readFile(file.absolute, "utf8");
    const lines = source.split(/\r?\n/);
    let currentMethod = null;
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (line.startsWith(".method ")) currentMethod = line.trim();
      if (line.includes("assets/hb") || line.includes("default_body") || (line.includes("const-string") && line.includes("hb/"))) {
        appearanceReferences.push({
          sourceFile: file.relative,
          line: index + 1,
          method: currentMethod,
          sourceLine: line.trim().slice(0, 500)
        });
      }
      if (line.startsWith(".end method")) currentMethod = null;
    }
  }
  await writeFile(
    path.join(output, "appearance-code-references.json"),
    JSON.stringify({
      sourceApk: "galaxy95.apk",
      package: "ru.mobstudio.andgalaxy",
      version: "9.5.42",
      scannedSmaliFiles: smaliFiles.length,
      matchingReferences: appearanceReferences.length,
      references: appearanceReferences,
      note: "Static literal-reference scan only. Absence of a literal reference does not prove that the asset is unused; dynamic names and server-provided mappings may not appear as strings."
    }, null, 2)
  );

  const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const cards = appearanceManifest.map((item) => {
    const relative = item.output.slice("independent/assets/appearance/".length);
    const label = relative.split("/").pop();
    return '<figure><img loading="lazy" src="./' + relative.split("/").map(encodeURIComponent).join("/") + '" alt="' + escapeHtml(label) + '"><figcaption>' + escapeHtml("assets/hb/" + relative) + '<br>' + item.width + ' × ' + item.height + ' px<br>' + item.bytes + ' bytes<br>' + item.sha256 + '</figcaption></figure>';
  }).join("\\n");
  const gallery = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Galaxy 9.5.42 appearance asset audit</title><style>body{font:14px system-ui;margin:20px;background:#f4f4f4}h1{font-size:20px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}figure{margin:0;padding:10px;background:white;border:1px solid #ddd;overflow-wrap:anywhere}img{display:block;width:100%;height:160px;object-fit:contain;background:#eee}figcaption{font-size:11px;margin-top:8px}</style><h1>Galaxy 9.5.42 assets/hb: ' + appearanceManifest.length + ' files</h1><p>Source file names and SHA-256 values are preserved. No semantic labels or selector order are inferred.</p><main>' + cards + '</main></html>';
  await writeFile(path.join(appearanceOutput, "index.html"), gallery);

  await writeFile(
    path.join(output, "source-manifest.json"),
    JSON.stringify({ login: loginManifest, appearance: appearanceManifest }, null, 2)
  );
  console.log("Extracted and verified Galaxy 9.5.42 resources:", {
    loginImages: loginManifest.length,
    appearanceImages: appearanceManifest.length,
    scannedSmaliFiles: smaliFiles.length,
    appearanceCodeReferences: appearanceReferences.length,
    loginSources: loginManifest.map(({ sourceEntry }) => sourceEntry)
  });
} finally {
  await rm(temp, { recursive: true, force: true });
}
