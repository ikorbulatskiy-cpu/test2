import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, writeFile, cp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archive = path.join(root, "Galaxy 2.zip");
const output = path.join(root, "public", "web", "assets");
const temp = await mkdtemp(path.join(tmpdir(), "galaxy-web-"));
try {
  const entries = execFileSync("unzip", ["-Z1", archive], { encoding: "utf8" }).split(/\\r?\\n/).filter(Boolean);
  const apkEntry = entries.find((entry) => path.posix.basename(entry) === "Galaxy-10.0.13.apk");
  if (!apkEntry) throw new Error("Galaxy-10.0.13.apk was not found inside Galaxy 2.zip.");
  const apkPath = path.join(temp, "Galaxy-10.0.13.apk");
  const apkBytes = execFileSync("unzip", ["-p", archive, apkEntry], { maxBuffer: 64 * 1024 * 1024 });
  await writeFile(apkPath, apkBytes);
  const decoded = path.join(temp, "decoded");
  await mkdir(decoded, { recursive: true });
  execFileSync("unzip", ["-q", apkPath, "-d", decoded]);
  const sourceAssets = path.join(decoded, "assets");
  await readdir(sourceAssets);
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(sourceAssets, output, { recursive: true });
  const browserDir = path.join(output, "browser");
  await mkdir(browserDir, { recursive: true });
  const originalCss = await readFile(path.join(sourceAssets, "browser_new.css"), "utf8");
  const pagesCss = originalCss.replaceAll("/web/assets/", "../");
  await writeFile(path.join(browserDir, "browser_new.css"), pagesCss);
  console.log("Extracted original APK assets and rewrote CSS asset URLs for the /test2/ Pages base path.");
} finally {
  await rm(temp, { recursive: true, force: true });
}
