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
  const entries = execFileSync("unzip", ["-Z1", archive], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
  const apkEntry = entries.find((entry) => path.posix.basename(entry) === "Galaxy-10.0.13.apk");
  if (!apkEntry) throw new Error("Galaxy-10.0.13.apk was not found inside Galaxy 2.zip.");

  const apkPath = path.join(temp, "Galaxy-10.0.13.apk");
  const apkBytes = execFileSync("unzip", ["-p", archive, apkEntry], { maxBuffer: 64 * 1024 * 1024 });
  await writeFile(apkPath, apkBytes);

  const decoded = path.join(temp, "decoded");
  execFileSync("apktool", ["d", "-f", "-s", "-o", decoded, apkPath], { stdio: "inherit" });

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

  const sourceLayoutsOut = path.join(root, "public", "web", "original-source", "layout");
  await mkdir(sourceLayoutsOut, { recursive: true });
  for (const name of ["ac_galaxy_login.xml", "ac_galaxy_register.xml", "ac_galaxy_full.xml", "fr_planet.xml"]) {
    const source = path.join(sourceLayouts, name);
    try { await cp(source, path.join(sourceLayoutsOut, name)); } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  const sourceValues = path.join(decoded, "res", "values");
  const valuesOut = path.join(root, "public", "web", "original-source", "values");
  await mkdir(valuesOut, { recursive: true });
  for (const name of ["strings.xml", "colors.xml", "dimens.xml"]) {
    const source = path.join(sourceValues, name);
    try { await cp(source, path.join(valuesOut, name)); } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  const stringsXml = await readFile(path.join(sourceValues, "strings.xml"), "utf8");
  const layoutText = await Promise.all(
    ["ac_galaxy_login.xml", "ac_galaxy_register.xml", "ac_galaxy_full.xml", "fr_planet.xml"]
      .map((name) => readFile(path.join(sourceLayouts, name), "utf8").catch((error) => {
        if (error.code === "ENOENT") return "";
        throw error;
      }))
  );
  const stringIds = [...new Set(layoutText.flatMap((xml) => [...xml.matchAll(/@string\\/(CLIENT_TEXT_\\d+)/g)].map((match) => match[1])))];
  console.log("\\n===== VERIFIED STRING RESOURCES REFERENCED BY ORIGINAL LAYOUTS =====");
  for (const id of stringIds) {
    const escapedId = id.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\  const sourceValues = path.join(decoded, "res", "values");
  const valuesOut = path.join(root, "public", "web", "original-source", "values");
  await mkdir(valuesOut, { recursive: true });
  for (const name of ["strings.xml", "colors.xml", "dimens.xml"]) {
    const source = path.join(sourceValues, name);
    try { await cp(source, path.join(valuesOut, name)); } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }");
    const match = stringsXml.match(new RegExp(`<string\\\\s+name=["']${escapedId}["'][^>]*>[\\\\s\\\\S]*?<\\\\/string>`));
    console.log(match ? match[0] : `String resource not found: ${id}`);
  }
  console.log("===== END VERIFIED STRING RESOURCES =====");

  const originalResources = path.join(root, "public", "web", "original-resources");
  await rm(originalResources, { recursive: true, force: true });
  await mkdir(originalResources, { recursive: true });
  for (const directory of await readdir(path.join(decoded, "res"), { withFileTypes: true })) {
    if (!directory.isDirectory() || !/^(drawable|mipmap)/.test(directory.name)) continue;
    await cp(path.join(decoded, "res", directory.name), path.join(originalResources, directory.name), { recursive: true });
  }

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
  console.log("Extracted original APK assets and decoded Android layouts for source verification.");
} finally {
  await rm(temp, { recursive: true, force: true });
}
