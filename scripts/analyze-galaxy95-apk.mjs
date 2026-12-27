import { readdir, readFile, mkdir, writeFile, cp } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.argv[2] || "/tmp/galaxy95-decoded");
const out = path.resolve("analysis-output");
const appPrefix = "Lru/mobstudio/andgalaxy/";
const patterns = [
  ["rendering", /(?:onDraw|Canvas;|SurfaceView|PlanetView|drawBitmap|postInvalidate|invalidate)/i],
  ["movement", /(?:onTouchEvent|dispatchTouchEvent|MotionEvent|GestureDetector|move|coord|position|scroll)/i],
  ["network", /(?:WebSocket|Socket;|HttpURLConnection|OkHttp|retrofit|https?:\/\/|wss?:\/\/)/i],
  ["animation", /(?:ValueAnimator|ObjectAnimator|AnimatorSet|AnimationDrawable|Interpolator|runViewAnimation)/i],
  ["chat", /(?:chat|message|sendMessage|send_message|whisper|channel)/i],
  ["account", /(?:login|register|recovery|character|nickname|user_reg)/i]
];

async function walk(dir, callback) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file, callback);
    else await callback(file);
  }
}

const manifestPath = path.join(root, "AndroidManifest.xml");
const manifest = await readFile(manifestPath, "utf8");
const appId = manifest.match(/package="([^"]+)"/)?.[1] || null;
const versionCode = manifest.match(/android:versionCode="([^"]+)"/)?.[1] || null;
const versionName = manifest.match(/android:versionName="([^"]+)"/)?.[1] || null;

const smaliFiles = [];
const classes = [];
const endpoints = new Set();
const featureCounts = Object.fromEntries(patterns.map(([name]) => [name, 0]));
const methodCandidates = [];

await walk(root, async (file) => {
  if (!file.endsWith(".smali")) return;
  smaliFiles.push(file);
  const source = await readFile(file, "utf8");
  const className = source.match(/^\.class[^\n]*?\s(L[^;]+;)/m)?.[1] || "";
  const packageClass = className.startsWith(appPrefix);
  const hits = [];
  for (const [name, pattern] of patterns) {
    const found = source.match(new RegExp(pattern.source, "gi")) || [];
    if (found.length) {
      featureCounts[name] += found.length;
      if (packageClass) hits.push({ feature: name, count: found.length });
    }
  }
  for (const match of source.matchAll(/https?:\/\/[^\s"'<>]+|wss?:\/\/[^\s"'<>]+/g)) endpoints.add(match[0]);
  if (packageClass && hits.length) {
    classes.push({
      className,
      file: path.relative(root, file).split(path.sep).join("/"),
      hits
    });
    const methods = [...source.matchAll(/^\.method[^\n]+/gm)]
      .map(match => match[0].trim())
      .filter(method => /draw|touch|move|anim|gesture|coord|position|click|planet|user|object|scroll|chat|message|socket|connect|login|register/i.test(method));
    if (methods.length) methodCandidates.push({ className, methods });
  }
});

const layouts = [];
await walk(path.join(root, "res", "layout"), async file => {
  if (!file.endsWith(".xml")) return;
  const xml = await readFile(file, "utf8");
  const ids = [...new Set([...xml.matchAll(/@\+id\/([A-Za-z0-9_]+)/g)].map(m => m[1]))];
  layouts.push({ name: path.basename(file), ids });
});

const resourceStrings = [];
await walk(path.join(root, "res"), async file => {
  if (!/\/values[^/]*\/[^/]+\.xml$/.test(file)) return;
  const xml = await readFile(file, "utf8");
  for (const match of xml.matchAll(/<string\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)) {
    const value = match[2].replace(/<[^>]+>/g, "").trim();
    if (value) resourceStrings.push({ name: match[1], value: value.slice(0, 300) });
  }
});

await mkdir(out, { recursive: true });
const report = {
  source: "galaxy95.apk",
  package: appId,
  versionCode,
  versionName,
  smaliFilesScanned: smaliFiles.length,
  firstPartyClassesWithFeatureReferences: classes.length,
  featureReferenceCounts: featureCounts,
  firstPartyClasses: classes.sort((a,b) => a.className.localeCompare(b.className)),
  methodCandidates: methodCandidates.sort((a,b) => a.className.localeCompare(b.className)),
  networkEndpoints: [...endpoints].sort(),
  layouts: layouts.sort((a,b) => a.name.localeCompare(b.name)),
  resourceStrings: resourceStrings.sort((a,b) => a.name.localeCompare(b.name)),
  note: "Static APK decompilation inventory. A symbol/reference hit is not proof of a complete runtime feature or server behavior."
};
await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2));
const md = [
  "# Galaxy 9.5.42 APK source inventory",
  "",
  "- Package: " + (appId || "not found"),
  "- Version name: " + (versionName || "not found"),
  "- Version code: " + (versionCode || "not found"),
  "- Smali files scanned: " + smaliFiles.length,
  "- First-party classes with feature references: " + classes.length,
  "",
  "## Reference counts",
  ...Object.entries(featureCounts).map(([name,count]) => "- " + name + ": " + count),
  "",
  "## First-party classes",
  ...classes.map(item => "- " + item.className + " (" + item.hits.map(h => h.feature + ":" + h.count).join(", ") + ")"),
  "",
  "## Network endpoints",
  ...[...endpoints].sort().map(url => "- " + url),
  "",
  "## Layouts",
  ...layouts.map(item => "- " + item.name + ": " + item.ids.join(", ")),
  "",
  "> Static analysis only. Dynamic behavior, server-side features and missing remote WebView content require separate evidence."
].join("\n");
await writeFile(path.join(out, "report.md"), md);
await writeFile(path.join(out, "method-candidates.json"), JSON.stringify(methodCandidates, null, 2));
await cp(path.join(root, "res", "layout"), path.join(out, "layouts"), { recursive: true });
console.log(md);
