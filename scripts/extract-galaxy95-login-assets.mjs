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
  execFileSync("apktool", ["d", "-f", "-s", "-o", decoded, apk], { stdio: "inherit" });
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
    appearanceManifest.push({
      sourceEntry: "assets/hb/" + file.relative,
      output: "independent/assets/appearance/" + file.relative,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex")
    });
  }

  await writeFile(
    path.join(output, "source-manifest.json"),
    JSON.stringify({ login: loginManifest, appearance: appearanceManifest }, null, 2)
  );
  console.log("Extracted and verified Galaxy 9.5.42 resources:", {
    loginImages: loginManifest.length,
    appearanceImages: appearanceManifest.length,
    loginSources: loginManifest.map(({ sourceEntry }) => sourceEntry)
  });
} finally {
  await rm(temp, { recursive: true, force: true });
}
