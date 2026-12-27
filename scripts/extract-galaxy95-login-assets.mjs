import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apk = path.join(root, "galaxy95.apk");
const output = path.join(root, "public", "independent", "assets");
await mkdir(output, { recursive: true });

const archiveEntries = execFileSync("unzip", ["-Z1", apk], { encoding: "utf8" })
  .split(/\r?\n/)
  .filter(Boolean);

const resources = [
  { file: "logo_title.png", preferredEntry: "res/drawable-xhdpi/logo_title.png", width: 208, height: 96 },
  { file: "default_userpic.png", preferredEntry: "res/drawable-xhdpi/default_userpic.png", width: 100, height: 100 }
];

const loginManifest = [];
for (const resource of resources) {
  const candidates = archiveEntries.filter((entry) => entry.endsWith("/" + resource.file));
  const entry = candidates.includes(resource.preferredEntry)
    ? resource.preferredEntry
    : candidates.length === 1 ? candidates[0] : null;
  if (!entry) {
    throw new Error("Could not uniquely resolve APK resource " + resource.file + ". Candidates: " + candidates.join(", "));
  }
  const bytes = execFileSync("unzip", ["-p", apk, entry], { maxBuffer: 8 * 1024 * 1024 });
  if (bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    throw new Error("Missing or invalid PNG resource in galaxy95.apk: " + entry);
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width !== resource.width || height !== resource.height) {
    throw new Error("Unexpected dimensions for " + entry + ": " + width + "x" + height);
  }
  await writeFile(path.join(output, resource.file), bytes);
  loginManifest.push({
    sourceApk: "galaxy95.apk",
    sourceEntry: entry,
    output: "independent/assets/" + resource.file,
    bytes: bytes.length,
    width,
    height,
    sha256: createHash("sha256").update(bytes).digest("hex")
  });
}

const appearanceEntries = archiveEntries
  .filter((entry) => entry.startsWith("assets/hb/") && !entry.endsWith("/"))
  .sort((a, b) => a.localeCompare(b));
if (appearanceEntries.length !== 142) {
  throw new Error("Expected 142 Galaxy 9.5.42 appearance resources under assets/hb/, found " + appearanceEntries.length);
}

const appearanceManifest = [];
for (const entry of appearanceEntries) {
  const relative = entry.slice("assets/hb/".length);
  if (!relative || relative.split("/").some((part) => !part || part === "." || part === "..")) {
    throw new Error("Unsafe APK appearance asset path: " + entry);
  }
  const bytes = execFileSync("unzip", ["-p", apk, entry], { maxBuffer: 8 * 1024 * 1024 });
  const destination = path.join(output, "appearance", relative);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  appearanceManifest.push({
    sourceEntry: entry,
    output: "independent/assets/appearance/" + relative,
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
