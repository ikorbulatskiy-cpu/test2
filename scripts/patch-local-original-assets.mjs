import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, copyFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const publicationPath = path.join(publicDir, "web", "official-source", "publication.json");
const publication = JSON.parse(await readFile(publicationPath, "utf8"));
const publishedRelative = publication.javascript.replace(/^\/+/, "");
const publishedPath = path.join(publicDir, publishedRelative);
const originalDir = path.join(publicDir, "web", "original-source", "official-web");
const originalPath = path.join(originalDir, path.basename(publishedPath));

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

async function countFiles(directory) {
  let count = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    count += entry.isDirectory() ? await countFiles(absolute) : 1;
  }
  return count;
}

await mkdir(originalDir, { recursive: true });
const originalBytes = await readFile(publishedPath);
await copyFile(publishedPath, originalPath);

let source = originalBytes.toString("utf8");
const originalSha256 = sha256(originalBytes);
const rewrites = [
  {
    id: "server_pics_png_template",
    from: "https://galaxy.mobstudio.ru/server_pics/%1.png",
    to: "./web/original-source/apk-assets/%1.png"
  },
  {
    id: "server_pics_template",
    from: "https://galaxy.mobstudio.ru/server_pics/%1",
    to: "./web/original-source/apk-assets/%1"
  }
].map((item) => {
  const count = source.split(item.from).length - 1;
  source = source.replaceAll(item.from, item.to);
  return { id: item.id, source: item.from, replacement: item.to, count };
});

if (rewrites.some((item) => item.count < 1)) {
  throw new Error("The captured client bundle did not contain every expected Galaxy server_pics template.");
}
if (source.includes("https://galaxy.mobstudio.ru/server_pics/%1")) {
  throw new Error("An original server_pics base template remains in the published client bundle.");
}

const assetDirectories = {};
for (const name of ["hb", "aura", "rating"]) {
  const directory = path.join(publicDir, "web", "original-source", "apk-assets", name);
  assetDirectories[name] = await countFiles(directory);
  if (assetDirectories[name] < 1) {
    throw new Error("Required original APK image directory is missing or empty: " + name);
  }
}

await writeFile(publishedPath, source);
const publishedSha256 = sha256(Buffer.from(source, "utf8"));
const report = {
  sourceBundle: publication.javascript,
  preservedOriginalBundle: path.relative(publicDir, originalPath).split(path.sep).join("/"),
  originalSha256,
  publishedSha256,
  localAssetBase: "./web/original-source/apk-assets/",
  rewrites,
  assetDirectories,
  note: "The original bundle is preserved byte-for-byte. The published bundle changes only the two server_pics URL templates so avatar, aura and rating images use the extracted APK files locally."
};
await writeFile(
  path.join(publicDir, "web", "original-source", "client-asset-rewrites.json"),
  JSON.stringify(report, null, 2)
);
console.log("Rewrote original client image base URLs to local APK assets:", rewrites.map((item) => ({ id: item.id, count: item.count })));
