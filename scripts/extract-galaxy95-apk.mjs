import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXPECTED_APK_SHA256 = "ff507fa35e755c79f020689a0a85a66038a4760de276852d80c969678a3382c7";
const EXPECTED_APK_BYTES = 8680223;
const apkPath = path.join(root, "galaxy95.apk");
const outputRoot = path.join(root, "public", "web", "original-source", "galaxy95");
const tempRoot = await mkdtemp(path.join(os.tmpdir(), "galaxy95-decode-"));

async function inventory(directory, prefix = "") {
  const rows = [];
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(absolute);
      } else if (entry.isFile()) {
        const bytes = await readFile(absolute);
        rows.push({
          path: path.posix.join(prefix, path.relative(directory, absolute).split(path.sep).join("/")),
          bytes: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex")
        });
      }
    }
  }
  await walk(directory);
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}

try {
  const apkBytes = await readFile(apkPath);
  const apkSha256 = createHash("sha256").update(apkBytes).digest("hex");
  if (apkBytes.length !== EXPECTED_APK_BYTES || apkSha256 !== EXPECTED_APK_SHA256) {
    throw new Error(`Unexpected galaxy95.apk file: ${apkBytes.length} bytes, SHA-256 ${apkSha256}`);
  }

  const decoded = path.join(tempRoot, "decoded");
  execFileSync("apktool", ["d", "-f", "-o", decoded, apkPath], { stdio: "inherit" });

  const manifestPath = path.join(decoded, "AndroidManifest.xml");
  const manifest = await readFile(manifestPath, "utf8");
  if (!manifest.includes('package="ru.mobstudio.andgalaxy"') || !/android:versionName="9\.5\.42"/.test(manifest)) {
    console.error("Decoded manifest header:", manifest.split("\n").slice(0, 8).join("\n"));
    throw new Error("galaxy95.apk manifest identity mismatch; inspect the decoded header above before changing expected package/version.");
  }

  const assetsSource = path.join(decoded, "assets");
  const resourcesSource = path.join(decoded, "res");
  await readdir(assetsSource);
  await readdir(resourcesSource);

  await rm(outputRoot, { recursive: true, force: true });
  const assetsTarget = path.join(outputRoot, "assets");
  const resourcesTarget = path.join(outputRoot, "res");
  await mkdir(outputRoot, { recursive: true });
  await cp(assetsSource, assetsTarget, { recursive: true });
  await cp(resourcesSource, resourcesTarget, { recursive: true });

  const smaliFiles = [];
  async function findSmali(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await findSmali(absolute);
      else if (entry.isFile() && entry.name.endsWith(".smali")) smaliFiles.push(absolute);
    }
  }
  await findSmali(decoded);

  const classes = [];
  const smaliTarget = path.join(outputRoot, "smali-source");
  await mkdir(smaliTarget, { recursive: true });
  let firstPartySmaliFileCount = 0;
  for (const file of smaliFiles) {
    const source = await readFile(file, "utf8");
    const classMatch = source.match(/^\.class[^\n]*? (L[^;]+;)/m);
    const className = classMatch?.[1] || "";
    if (!className.startsWith("Lru/mobstudio/andgalaxy/")) continue;
    const relativeSmaliPath = path.relative(decoded, file);
    const preservedSmaliPath = path.join(smaliTarget, relativeSmaliPath);
    await mkdir(path.dirname(preservedSmaliPath), { recursive: true });
    await cp(file, preservedSmaliPath);
    firstPartySmaliFileCount += 1;
    const methods = [...source.matchAll(/^\.method[^\n]+/gm)]
      .map((match) => match[0].trim())
      .filter((method) => /planet|touch|draw|move|anim|gesture|coord|position|user|chat|login|register|recover/i.test(method));
    if (methods.length) classes.push({ className, methods });
  }

  const files = [
    ...await inventory(assetsTarget, "assets"),
    ...await inventory(resourcesTarget, "res")
  ];
  const report = {
    source: "galaxy95.apk",
    package: "ru.mobstudio.andgalaxy",
    versionName: "9.5.42",
    apkBytes: apkBytes.length,
    apkSha256,
    decodedSmaliFileCount: smaliFiles.length,
    preservedFirstPartySmaliFileCount: firstPartySmaliFileCount,
    firstPartySmaliDirectory: "smali-source/",
    firstPartyClassesWithRelevantMethods: classes,
    extractedFileCount: files.length,
    files,
    note: "Android bytecode is analyzed as a reference. It is not executed by the Node.js server; server behavior must be ported and tested separately."
  };
  await writeFile(path.join(outputRoot, "apk-analysis.json"), JSON.stringify(report, null, 2));
  console.log("Galaxy 9.5.42 verified and extracted:", files.length, "assets/resources.");
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
