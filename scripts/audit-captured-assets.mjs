import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const sourceDir = path.join(publicDir, "web", "official-source");
const manifestPath = path.join(sourceDir, "assets.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const allowedMissing = new Set(
  manifest.filter((item) => item.status === 404).map((item) => new URL(item.url).pathname)
);
const problems = [];
const checked = new Set();
const expectedMissing = [];

const externalFontsPath = path.join(sourceDir, "external-fonts.json");
const externalFonts = JSON.parse(await readFile(externalFontsPath, "utf8"));
const externalFontProblems = [];
for (const item of externalFonts) {
  if (item.status !== 200 || !item.savedAs) {
    externalFontProblems.push({ url: item.url, reason: "External font resource was not captured successfully." });
    continue;
  }
  const file = path.join(publicDir, item.savedAs);
  if (!existsSync(file)) {
    externalFontProblems.push({ url: item.url, savedAs: item.savedAs, reason: "Captured external font file is missing." });
    continue;
  }
  if (item.savedAs.endsWith(".css")) {
    const css = await readFile(file, "utf8");
    for (const match of css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) {
      const raw = match[2].trim();
      if (raw.startsWith("data:")) continue;
      if (!raw.startsWith("./fonts/")) {
        externalFontProblems.push({ source: item.savedAs, url: raw, reason: "External font stylesheet still contains a non-local font URL." });
        continue;
      }
      const fontFile = path.resolve(path.dirname(file), raw);
      if (!existsSync(fontFile)) {
        externalFontProblems.push({ source: item.savedAs, url: raw, reason: "Local font file referenced by stylesheet is missing." });
      }
    }
  }
}
problems.push(...externalFontProblems.map((item) => ({ source: "external-fonts.json", ...item })));

const apkInventoryPath = path.join(publicDir, "web", "original-source", "apk-inventory.json");
const apkInventory = JSON.parse(await readFile(apkInventoryPath, "utf8"));
const apkInventoryProblems = [];
const inventoryPaths = new Set();
for (const item of apkInventory.files) {
  if (inventoryPaths.has(item.path)) {
    apkInventoryProblems.push({ path: item.path, reason: "Duplicate inventory path." });
    continue;
  }
  inventoryPaths.add(item.path);
  const file = path.join(publicDir, "web", item.path);
  if (!existsSync(file)) {
    apkInventoryProblems.push({ path: item.path, reason: "Extracted APK file is missing." });
    continue;
  }
  const bytes = await readFile(file);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== item.bytes || sha256 !== item.sha256) {
    apkInventoryProblems.push({
      path: item.path,
      expectedBytes: item.bytes,
      actualBytes: bytes.length,
      expectedSha256: item.sha256,
      actualSha256: sha256,
      reason: "Extracted APK file does not match its recorded size and SHA-256."
    });
  }
}
if (apkInventory.extractedFileCount !== apkInventory.files.length) {
  apkInventoryProblems.push({
    reason: "Inventory file count does not match extractedFileCount.",
    extractedFileCount: apkInventory.extractedFileCount,
    listedFiles: apkInventory.files.length
  });
}

const catalogPath = path.join(publicDir, "web", "original-source", "apk-resource-catalog.json");
const catalogProblems = [];
if (!existsSync(catalogPath)) {
  catalogProblems.push({ reason: "APK resource catalog is missing." });
} else {
  const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
  const inventoryByPath = new Map(apkInventory.files.map((item) => [item.path, item]));
  if (catalog.totalIndexedFiles !== apkInventory.files.length) {
    catalogProblems.push({
      reason: "Catalog totalIndexedFiles does not match the APK inventory.",
      catalogCount: catalog.totalIndexedFiles,
      inventoryCount: apkInventory.files.length
    });
  }
  if (catalog.visualAssetCount !== catalog.visualAssets.length) {
    catalogProblems.push({
      reason: "Catalog visualAssetCount does not match its visualAssets list.",
      visualAssetCount: catalog.visualAssetCount,
      listedVisualAssets: catalog.visualAssets.length
    });
  }
  for (const item of catalog.visualAssets) {
    const indexed = inventoryByPath.get(item.path);
    if (!indexed || indexed.sha256 !== item.sha256 || indexed.bytes !== item.bytes) {
      catalogProblems.push({ path: item.path, reason: "Visual catalog entry does not match the SHA-256 inventory." });
    }
  }
  for (const item of [...catalog.animationResourceFiles, ...catalog.animatedDrawableXmlCandidates, ...catalog.animatedImageCandidates]) {
    if (!inventoryByPath.has(item)) catalogProblems.push({ path: item, reason: "Animation catalog path is absent from the APK inventory." });
  }
}
problems.push(...catalogProblems.map((item) => ({ source: "apk-resource-catalog.json", ...item })));

const behaviorMapPath = path.join(publicDir, "web", "original-source", "apk-behavior-map.json");
const behaviorMapProblems = [];
if (!existsSync(behaviorMapPath)) {
  behaviorMapProblems.push({ reason: "APK bytecode behavior map is missing." });
} else {
  const behaviorMap = JSON.parse(await readFile(behaviorMapPath, "utf8"));
  if (!Number.isInteger(behaviorMap.smaliFilesScanned) || behaviorMap.smaliFilesScanned < 1) {
    behaviorMapProblems.push({ reason: "No decoded APK bytecode files were scanned." });
  }
  if (!Array.isArray(behaviorMap.relevantClasses) || behaviorMap.classesWithRelevantReferences !== behaviorMap.relevantClasses.length) {
    behaviorMapProblems.push({ reason: "Relevant class count does not match the behavior map." });
  }
  if (!Array.isArray(behaviorMap.firstPartyClasses) || !behaviorMap.firstPartyClasses.some((item) => item.className === "Lru/mobstudio/andgalaxy/views/planetview/PlanetView;")) {
    behaviorMapProblems.push({ reason: "Original Galaxy PlanetView class was not identified in decoded bytecode." });
  }
  if (!Array.isArray(behaviorMap.methodCandidates) || !behaviorMap.methodCandidates.some((item) => item.className === "Lru/mobstudio/andgalaxy/views/planetview/PlanetView;")) {
    behaviorMapProblems.push({ reason: "PlanetView method index is missing." });
  }
}
problems.push(...behaviorMapProblems.map((item) => ({ source: "apk-behavior-map.json", ...item })));
problems.push(...apkInventoryProblems.map((item) => ({ source: "apk-inventory.json", ...item })));

function localFileForUrl(raw, baseUrl) {
  const url = new URL(raw, baseUrl);
  if (url.protocol !== "https:" || url.host !== "galaxy.mobstudio.ru" || !url.pathname.startsWith("/web/")) return null;
  return path.join(publicDir, url.pathname.slice(1));
}

function checkReference(raw, baseUrl, source) {
  const value = raw.trim();
  if (!value || value.startsWith("data:") || value.startsWith("#")) return;
  let file;
  try { file = localFileForUrl(value, baseUrl); } catch { return; }
  if (!file) return;
  const normalized = path.normalize(file);
  checked.add(normalized);
  if (existsSync(normalized)) return;
  const resolved = new URL(value, baseUrl);
  if (allowedMissing.has(resolved.pathname)) {
    expectedMissing.push({ source, url: resolved.href, status: 404 });
  } else {
    problems.push({
      source,
      url: resolved.href,
      reason: "Referenced local file is missing and has no recorded official 404."
    });
  }
}

const publishedHtml = await readFile(path.join(publicDir, "index.html"), "utf8");
for (const match of publishedHtml.matchAll(/(?:src|href)\s*=\s*['"]([^'"]+)['"]/gi)) {
  checkReference(match[1], "https://galaxy.mobstudio.ru/", "public/index.html");
}

for (const item of manifest) {
  if (item.status >= 200 && item.status < 300 && item.savedAs) {
    if (!existsSync(path.join(publicDir, item.savedAs))) {
      problems.push({ source: "assets.json", url: item.url, reason: "Manifest says saved, but file is absent." });
    }
  } else if (item.status !== 404) {
    problems.push({ source: "assets.json", url: item.url, reason: `Official fetch returned HTTP ${item.status}.` });
  }
}

const cssRecords = manifest.filter((item) => item.savedAs?.endsWith(".css"));
for (const item of cssRecords) {
  const css = await readFile(path.join(publicDir, item.savedAs), "utf8");
  for (const match of css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) {
    checkReference(match[2], item.url, item.savedAs);
  }
}

const jsRecords = manifest.filter((item) => item.savedAs?.endsWith(".js"));
for (const item of jsRecords) {
  const js = await readFile(path.join(publicDir, item.savedAs), "utf8");
  for (const match of js.matchAll(/["'`]((?:\/web\/assets\/|\.\/assets\/|assets\/)[^"'`\s]+)["'`]/g)) {
    const raw = match[1];
    if (/%\d|\{\{|\}\}/.test(raw)) continue;
    checkReference(raw, item.url, item.savedAs);
  }
}

const localRewritePath = path.join(publicDir, "web", "original-source", "client-asset-rewrites.json");
const localRewriteProblems = [];
let localRewriteReport = null;
if (!existsSync(localRewritePath)) {
  localRewriteProblems.push({ reason: "Local original-avatar asset rewrite report is missing." });
} else {
  localRewriteReport = JSON.parse(await readFile(localRewritePath, "utf8"));
  const rawBundlePath = path.join(publicDir, localRewriteReport.preservedOriginalBundle);
  const bundleRelative = localRewriteReport.sourceBundle.startsWith("/") ? localRewriteReport.sourceBundle.slice(1) : localRewriteReport.sourceBundle;
  const publishedBundlePath = path.join(publicDir, bundleRelative);
  if (!existsSync(rawBundlePath)) localRewriteProblems.push({ path: localRewriteReport.preservedOriginalBundle, reason: "Raw official JavaScript bundle is missing." });
  else if (createHash("sha256").update(await readFile(rawBundlePath)).digest("hex") !== localRewriteReport.originalSha256) {
    localRewriteProblems.push({ path: localRewriteReport.preservedOriginalBundle, reason: "Raw official JavaScript SHA-256 does not match the rewrite report." });
  }
  if (!existsSync(publishedBundlePath)) localRewriteProblems.push({ path: localRewriteReport.sourceBundle, reason: "Published JavaScript bundle is missing." });
  else {
    const publishedBundle = await readFile(publishedBundlePath);
    const publishedHash = createHash("sha256").update(publishedBundle).digest("hex");
    const js = publishedBundle.toString("utf8");
    if (publishedHash !== localRewriteReport.publishedSha256) localRewriteProblems.push({ path: localRewriteReport.sourceBundle, reason: "Published JavaScript SHA-256 does not match the rewrite report." });
    if (!js.includes("./web/original-source/apk-assets/%1") || !js.includes("./web/original-source/apk-assets/%1.png")) {
      localRewriteProblems.push({ path: localRewriteReport.sourceBundle, reason: "Local avatar/aura image templates are missing from the published client." });
    }
    if (js.includes("https://galaxy.mobstudio.ru/server_pics/%1")) {
      localRewriteProblems.push({ path: localRewriteReport.sourceBundle, reason: "Published client still contains the original remote server_pics base template." });
    }
  }
  for (const [directory, count] of Object.entries(localRewriteReport.assetDirectories || {})) {
    if (!Number.isInteger(count) || count < 1) localRewriteProblems.push({ directory, reason: "Required local avatar asset directory is empty." });
  }
}
problems.push(...localRewriteProblems.map((item) => ({ source: "client-asset-rewrites.json", ...item })));
const auxiliaryManifestPath = path.join(publicDir, "web", "official-source", "auxiliary-pages", "capture-manifest.json");
const auxiliaryProblems = [];
let auxiliary = null;
if (!existsSync(auxiliaryManifestPath)) {
  auxiliaryProblems.push({ reason: "Optional public-page capture manifest is missing." });
} else {
  auxiliary = JSON.parse(await readFile(auxiliaryManifestPath, "utf8"));
  if (auxiliary.method !== "GET" || auxiliary.cookiesSent !== false || auxiliary.formsSubmitted !== false) {
    auxiliaryProblems.push({ reason: "Auxiliary source capture must remain GET-only, without cookies or form submissions." });
  }
  for (const item of auxiliary.results || []) {
    if (item.saved && item.file) {
      const savedPath = path.join(publicDir, "web", "official-source", "auxiliary-pages", item.file);
      if (!existsSync(savedPath)) auxiliaryProblems.push({ file: item.file, reason: "Captured auxiliary page file is missing." });
      else if (createHash("sha256").update(await readFile(savedPath)).digest("hex") !== item.sha256) {
        auxiliaryProblems.push({ file: item.file, reason: "Captured auxiliary page SHA-256 does not match the manifest." });
      }
    }
  }
}
problems.push(...auxiliaryProblems.map((item) => ({ source: "auxiliary-pages/capture-manifest.json", ...item })));

const report = {
  generatedAt: new Date().toISOString(),
  officialManifestEntries: manifest.length,
  officialAssetsSaved: manifest.filter((item) => item.savedAs).length,
  apkInventoryFiles: apkInventory.files.length,
  apkInventoryIntegrityProblems: apkInventoryProblems.length,
  externalFontResources: externalFonts.length,
  externalFontIntegrityProblems: externalFontProblems.length,
  localAvatarAssetIntegrityProblems: localRewriteProblems.length,
  auxiliaryCaptureIntegrityProblems: auxiliaryProblems.length,
  auxiliaryCaptureResults: auxiliary?.results || [],
  localAvatarAssetDirectories: localRewriteReport?.assetDirectories || {},
  localReferencesChecked: checked.size,
  expectedOfficial404s: [...new Map(expectedMissing.map((item) => [item.url, item])).values()],
  problems
};

await mkdir(sourceDir, { recursive: true });
await writeFile(path.join(sourceDir, "asset-audit.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (problems.length) process.exitCode = 1;
