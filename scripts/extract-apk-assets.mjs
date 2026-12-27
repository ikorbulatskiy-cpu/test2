import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm, writeFile, cp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDirForCatalog = () => path.join(root, "public");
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
  execFileSync("apktool", ["d", "-f", "-o", decoded, apkPath], { stdio: "inherit" });

  await mkdir(originalSource, { recursive: true });
  const smaliFiles = [];
  async function findSmali(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await findSmali(absolute);
      else if (entry.isFile() && entry.name.endsWith(".smali")) smaliFiles.push(absolute);
    }
  }
  await findSmali(decoded);
  const behaviorPatterns = [
    ["animation", /Landroid\/(?:view\/animation|animation)\//g],
    ["drawable_animation", /Landroid\/graphics\/drawable\/(?:AnimationDrawable|AnimatedVectorDrawable|TransitionDrawable);/g],
    ["touch_input", /(?:onTouchEvent|dispatchTouchEvent|MotionEvent|GestureDetector)/g],
    ["movement_and_rendering", /(?:onDraw|postInvalidate|invalidate|setTranslation[XY]|setX|setY|scrollTo|smoothScrollTo|Canvas;|SurfaceView;)/g],
    ["property_animation", /(?:ValueAnimator|ObjectAnimator|AnimatorSet|ViewPropertyAnimator)/g],
    ["planet_view", /PlanetView/g]
  ];
  const behaviorCounts = Object.fromEntries(behaviorPatterns.map(([name]) => [name, 0]));
  const relevantClasses = [];
  const methodCandidates = [];
  for (const file of smaliFiles) {
    const source = await readFile(file, "utf8");
    const classMatch = source.match(/^\.class[^\n]*? (L[^;]+;)/m);
    const hits = [];
    for (const [name, pattern] of behaviorPatterns) {
      const matches = source.match(pattern);
      if (matches?.length) {
        behaviorCounts[name] += matches.length;
        hits.push({ category: name, occurrences: matches.length });
      }
    }
    const className = classMatch?.[1] || path.basename(file, ".smali");
    if (hits.length) relevantClasses.push({ className, file: path.relative(decoded, file).split(path.sep).join("/"), hits });
    if (className === "Lru/mobstudio/andgalaxy/views/planetview/PlanetView;" || className === "Lru/mobstudio/andgalaxy/activities/AcGalaxyPlanet;" || (className.startsWith("Lru/mobstudio/andgalaxy/") && hits.length)) {
      const methods = [...source.matchAll(/^\.method[^\n]+/gm)].map((match) => match[0].trim()).filter((method) => /(?:touch|draw|move|anim|gesture|coord|position|click|planet|user|object|scroll)/i.test(method));
      methodCandidates.push({ className, methods });
    }
    }
  await writeFile(path.join(originalSource, "apk-behavior-map.json"), JSON.stringify({
    sourceArchive: "Galaxy 2.zip",
    apkEntry,
    smaliFilesScanned: smaliFiles.length,
    classesWithRelevantReferences: relevantClasses.length,
    referenceCounts: behaviorCounts,
    relevantClasses,
    firstPartyClasses: relevantClasses.filter((item) => item.className.startsWith("Lru/mobstudio/andgalaxy/")),
    planetViewReferenceClasses: relevantClasses.filter((item) => item.hits.some((hit) => hit.category === "planet_view")),
    methodCandidates,
    note: "Static symbol map from decoded APK bytecode. It does not reconstruct full runtime logic, animation timing, server behavior or game protocol."
  }, null, 2));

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
    if (!directory.isDirectory() || /^(layout|values(?:-[\w-]+)?)$/.test(directory.name)) continue;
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

  const imageExtensions = new Set([".png", ".webp", ".gif", ".jpg", ".jpeg", ".svg"]);
  const byFirstDirectory = (items, prefix) => {
    const counts = {};
    for (const item of items) {
      const relative = item.path.slice(prefix.length);
      const group = relative.includes("/") ? relative.split("/")[0] : "[root]";
      counts[group] = (counts[group] || 0) + 1;
    }
    return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
  };
  const apkAssetFiles = inventory.filter((item) => item.path.startsWith("original-source/apk-assets/"));
  const androidResourceFiles = inventory.filter((item) =>
    item.path.startsWith("original-source/res/") || item.path.startsWith("original-resources/")
  );
  const visualFiles = inventory.filter((item) => imageExtensions.has(path.extname(item.path).toLowerCase()));
  const animationResourceFiles = androidResourceFiles.filter((item) =>
    /(?:^|\/)(?:anim|animator)(?:-[^/]+)?\//.test(item.path)
  );
  const drawableXmlFiles = androidResourceFiles.filter((item) =>
    /\.xml$/i.test(item.path) && /(?:^|\/)(?:drawable|drawable-[^/]+)\//.test(item.path)
  );
  const animatedDrawableFiles = [];
  for (const item of drawableXmlFiles) {
    const file = path.join(publicDirForCatalog(), "web", item.path);
    const xml = await readFile(file, "utf8");
    if (/<(?:animated-vector|animation-list|animated-selector|objectAnimator|set|translate|rotate|scale|alpha)\b/i.test(xml)) {
      animatedDrawableFiles.push(item.path);
    }
  }
  const catalog = {
    sourceArchive: "Galaxy 2.zip",
    apkEntry,
    totalIndexedFiles: inventory.length,
    apkAssetFiles: apkAssetFiles.length,
    androidResourceFiles: androidResourceFiles.length,
    visualAssetCount: visualFiles.length,
    apkAssetDirectories: byFirstDirectory(apkAssetFiles, "original-source/apk-assets/"),
    androidResourceDirectories: {
      decodedLayoutAndValues: byFirstDirectory(inventory.filter((item) => item.path.startsWith("original-source/res/")), "original-source/res/"),
      otherResourceTypes: byFirstDirectory(inventory.filter((item) => item.path.startsWith("original-resources/")), "original-resources/")
    },
    visualAssets: visualFiles,
    animationResourceFiles: animationResourceFiles.map((item) => item.path),
    animatedDrawableXmlCandidates: animatedDrawableFiles,
    animatedImageCandidates: visualFiles.filter((item) => [".gif", ".webp"].includes(path.extname(item.path).toLowerCase())).map((item) => item.path),
    note: "A file extension or drawable XML reference is only a source candidate. Runtime animation timing, frame selection and character movement are not inferred by this catalog."
  };
  await writeFile(path.join(originalSource, "apk-resource-catalog.json"), JSON.stringify(catalog, null, 2));
  console.log("Extracted original APK assets and decoded Android layouts for source verification.");
  console.log("SHA-256 inventory written. Files indexed:", inventory.length);
} finally {
  await rm(temp, { recursive: true, force: true });
}
