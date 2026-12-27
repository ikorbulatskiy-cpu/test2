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
          sourceLine: line.trim().slice(0, 500),
          sourceContext: file.relative === "zd/l.smali"
            ? lines.slice(Math.max(0, index - 10), Math.min(lines.length, index + 11)).map((sourceLine) => sourceLine.trim())
            : undefined
        });
      }
      if (line.startsWith(".end method")) currentMethod = null;
    }
  }
  const orderedKeys = appearanceReferences
    .filter((reference) => reference.sourceFile === "he/d.smali" && reference.method?.includes("<clinit>") && reference.sourceLine.includes("const-string"))
    .map((reference) => ({
      assetKey: reference.sourceLine.match(/"([^"]+)"/)?.[1],
      sourceLine: reference.line,
      sourceMethod: reference.method
    }))
    .filter((reference) => reference.assetKey);
  if (orderedKeys.length !== 141) {
    throw new Error("Expected 141 ordered appearance resource keys in he/d.smali, found " + orderedKeys.length);
  }
  const orderedAppearanceAssets = orderedKeys.map((reference, index) => {
    const prefix = reference.assetKey.slice("hb/".length);
    const candidates = appearanceManifest.filter((item) => path.posix.basename(item.sourceEntry).startsWith(prefix));
    if (candidates.length !== 1) {
      throw new Error("Expected one APK asset for " + reference.assetKey + ", found " + candidates.length);
    }
    return {
      order: index + 1,
      assetKey: reference.assetKey,
      sourceEntry: candidates[0].sourceEntry,
      output: candidates[0].output,
      width: candidates[0].width,
      height: candidates[0].height,
      bytes: candidates[0].bytes,
      sha256: candidates[0].sha256,
      sourceFile: "he/d.smali",
      sourceLine: reference.sourceLine,
      sourceMethod: reference.sourceMethod
    };
  });
  const defaultBodyMatches = appearanceManifest.filter((item) => path.posix.basename(item.sourceEntry) === "default_body.png");
  const defaultBodyReferences = appearanceReferences.filter((reference) =>
    reference.sourceFile === "qd/l0.smali" && reference.sourceLine.includes("hb/default_body.png")
  );
  if (defaultBodyMatches.length !== 1 || defaultBodyReferences.length !== 1) {
    throw new Error("Could not uniquely verify the separate default_body.png resource reference");
  }
  const defaultBodyAsset = {
    ...defaultBodyMatches[0],
    assetKey: "hb/default_body.png",
    sourceFile: defaultBodyReferences[0].sourceFile,
    sourceLine: defaultBodyReferences[0].line,
    sourceMethod: defaultBodyReferences[0].method
  };
  const loaderReferences = appearanceReferences.filter((reference) => reference.sourceFile === "zd/l.smali");

  const traceFiles = ["zd/l.smali", "zd/a.smali", "zd/b.smali", "zd/m.smali", "r1/a.smali", "he/d.smali", "qd/l0.smali"];
  const appearanceImplementationTrace = [];
  for (const file of smaliFiles.filter((item) => traceFiles.includes(item.relative))) {
    const source = await readFile(file.absolute, "utf8");
    const lines = source.split(/\\r?\\n/);
    let method = null;
    let methodLines = [];
    for (const line of lines) {
      if (line.startsWith(".method ")) {
        method = line.trim();
        methodLines = [line];
      } else if (method) {
        methodLines.push(line);
        if (line.startsWith(".end method")) {
          appearanceImplementationTrace.push({ sourceFile: file.relative, method, source: methodLines.join("\\n") });
          method = null;
          methodLines = [];
        }
      }
    }
  }
  if (!appearanceImplementationTrace.some((item) => item.sourceFile === "zd/l.smali" && item.method.includes(" c(I)V")) ||
      !appearanceImplementationTrace.some((item) => item.sourceFile === "zd/a.smali") ||
      !appearanceImplementationTrace.some((item) => item.sourceFile === "zd/b.smali")) {
    throw new Error("Could not extract the appearance loader implementation trace from the decoded APK");
  }

  await writeFile(
    path.join(output, "appearance-code-references.json"),
    JSON.stringify({
      sourceApk: "galaxy95.apk",
      package: "ru.mobstudio.andgalaxy",
      version: "9.5.42",
      scannedSmaliFiles: smaliFiles.length,
      matchingReferences: appearanceReferences.length,
      orderedAppearanceResourceTable: {
        sourceFile: "he/d.smali",
        sourceMethod: "<clinit>",
        entries: orderedAppearanceAssets
      },
      defaultBodyAsset,
      assetLoaderReferences: loaderReferences,
      appearanceImplementationTrace,
      references: appearanceReferences,
      note: "Static literal-reference scan only. Absence of a literal reference does not prove that the asset is unused; dynamic names and server-provided mappings may not appear as strings."
    }, null, 2)
  );

  const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const galleryAssets = [...orderedAppearanceAssets, { ...defaultBodyAsset, order: null }];
  const cards = galleryAssets.map((item) => {
    const relative = item.output.slice("independent/assets/appearance/".length);
    const label = relative.split("/").pop();
    const orderLabel = item.order ? "Original resource table #" + item.order : "Separate default body";
    return '<figure><img loading="lazy" src="./' + relative.split("/").map(encodeURIComponent).join("/") + '" alt="' + escapeHtml(label) + '"><figcaption>' + escapeHtml(orderLabel) + '<br>' + escapeHtml(item.assetKey || ("assets/hb/" + relative)) + '<br>' + item.width + ' × ' + item.height + ' px<br>' + item.bytes + ' bytes<br>' + item.sha256 + '</figcaption></figure>';
  }).join("\n");
  const gallery = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Galaxy 9.5.42 appearance asset audit</title><style>body{font:14px system-ui;margin:20px;background:#f4f4f4}h1{font-size:20px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}figure{margin:0;padding:10px;background:white;border:1px solid #ddd;overflow-wrap:anywhere}img{display:block;width:100%;height:160px;object-fit:contain;background:#eee}figcaption{font-size:11px;margin-top:8px}</style><h1>Galaxy 9.5.42 assets/hb: ' + appearanceManifest.length + ' files</h1><p>Source file names and SHA-256 values are preserved. No semantic labels or selector order are inferred.</p><main>' + cards + '</main></html>';
  await writeFile(path.join(appearanceOutput, "index.html"), gallery);

  await writeFile(
    path.join(output, "source-manifest.json"),
    JSON.stringify({
      login: loginManifest,
      appearance: appearanceManifest,
      appearanceOrder: {
        sourceFile: "he/d.smali",
        sourceMethod: "<clinit>",
        entries: orderedAppearanceAssets,
        defaultBody: defaultBodyAsset
      }
    }, null, 2)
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
