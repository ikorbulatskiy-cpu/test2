import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const sourceDir = path.join(publicDir, "web", "official-source");
const pageUrl = "https://galaxy.mobstudio.ru/web/?lang=ru";
const allowedHost = new URL(pageUrl).host;
const userAgent = "Mozilla/5.0 (compatible; GalaxyWebSourceResearch/1.0)";

await mkdir(sourceDir, { recursive: true });

async function mapLimit(values, limit, worker) {
  const results = new Array(values.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, async () => {
    while (cursor < values.length) {
      const index = cursor++;
      results[index] = await worker(values[index]);
    }
  }));
  return results;
}

function localPathFor(url) {
  const parsed = new URL(url);
  if (parsed.host !== allowedHost || !parsed.pathname.startsWith("/web/")) {
    throw new Error("Refusing to store an unexpected official asset URL: " + url);
  }
  return path.join(publicDir, parsed.pathname.slice(1));
}

function collectCssUrls(css, baseUrl) {
  const found = new Set();
  for (const match of css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) {
    const raw = match[2].trim();
    if (!raw || raw.startsWith("data:") || raw.startsWith("#")) continue;
    try {
      const url = new URL(raw, baseUrl);
      if (url.protocol === "https:" && url.host === allowedHost && url.pathname.startsWith("/web/")) found.add(url.href);
    } catch {}
  }
  return [...found];
}

function collectJsAssetUrls(js, baseUrl) {
  const found = new Set();
  for (const match of js.matchAll(/["'](\/web\/assets\/[^"'\s]+)["']/g)) {
    const raw = match[1];
    if (raw.includes("%1") || raw.includes("%2") || raw.includes("{{") || raw.includes("}}")) continue;
    try {
      const url = new URL(raw, baseUrl);
      if (url.host === allowedHost) found.add(url.href);
    } catch {}
  }
  return [...found];
}

async function fetchOfficialAsset(url) {
  const response = await fetch(url, { headers: { "user-agent": userAgent }, signal: AbortSignal.timeout(20000) });
  const bytes = Buffer.from(await response.arrayBuffer());
  const record = {
    url,
    status: response.status,
    contentType: response.headers.get("content-type"),
    bytes: bytes.length,
    savedAs: null
  };
  if (!response.ok) {
    console.warn("Official asset was not saved:", response.status, url);
    return record;
  }
  const destination = localPathFor(url);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  record.savedAs = path.relative(publicDir, destination);
  return record;
}

try {
  const response = await fetch(pageUrl, {
    headers: { "user-agent": userAgent, "accept": "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(20000)
  });
  const originalHtml = await response.text();
  if (!response.ok) throw new Error("Official page returned HTTP " + response.status);

  await writeFile(path.join(sourceDir, "index.html"), originalHtml);
  await writeFile(path.join(sourceDir, "capture.json"), JSON.stringify({
    requestedUrl: pageUrl,
    finalUrl: response.url,
    status: response.status,
    contentType: response.headers.get("content-type"),
    capturedAt: new Date().toISOString()
  }, null, 2));
  console.log("Official page capture:", response.status, response.url, "bytes:", Buffer.byteLength(originalHtml));

  const htmlAssetUrls = new Set();
  for (const match of originalHtml.matchAll(/(?:src|href)\s*=\s*["']([^"'#]+)["']/gi)) {
    try {
      const url = new URL(match[1], response.url);
      if (url.protocol === "https:" && url.host === allowedHost && url.pathname.startsWith("/web/")) htmlAssetUrls.add(url.href);
    } catch {}
  }

  const manifest = [];
  manifest.push(...await mapLimit([...htmlAssetUrls], 8, fetchOfficialAsset));

  const cssRecord = manifest.find((item) => item.url.endsWith(".css") && item.savedAs);
  const jsRecord = manifest.find((item) => item.url.endsWith(".js") && item.savedAs);
  if (!cssRecord || !jsRecord) throw new Error("The official HTML did not provide both its CSS and JavaScript bundles.");

  const cssPath = path.join(publicDir, cssRecord.savedAs);
  const jsPath = path.join(publicDir, jsRecord.savedAs);
  let css = await readFile(cssPath, "utf8");
  let js = await readFile(jsPath, "utf8");

  const nestedUrls = new Set([
    ...collectCssUrls(css, cssRecord.url),
    ...collectJsAssetUrls(js, jsRecord.url)
  ]);
  const remainingUrls = [...nestedUrls].filter((url) => !manifest.some((item) => item.url === url));
  manifest.push(...await mapLimit(remainingUrls, 8, fetchOfficialAsset));

  // Keep the official bundles and their assets under /web, matching the source URL layout.
  // Only transport URLs are upgraded to HTTPS; API paths and application code are otherwise preserved.
  css = css.replaceAll("/web/assets/", "./assets/");
  js = js.replaceAll("/web/assets/", "./assets/");
  js = js.replaceAll("http://galaxy.mobstudio.ru/", "https://galaxy.mobstudio.ru/");
  await writeFile(cssPath, css);
  await writeFile(jsPath, js);

  // Publish the captured official entry page at the Pages root, without the former handmade UI.
  let publishedHtml = originalHtml;
  publishedHtml = publishedHtml.replace(/(href|src)=(["'])\/web\//g, "$1=$2./web/");
  publishedHtml = publishedHtml.replace(/(href|src)=(["'])(app\.[^"']+\.(?:css|js))\2/g, (_all, attr, quote, file) => {
    const isCss = file.endsWith(".css");
    return attr + "=" + quote + "./web/" + file + quote;
  });
  publishedHtml = publishedHtml.replace(/(href|src)=(["'])\/web\/assets\//g, "$1=$2./web/assets/");
  await writeFile(path.join(publicDir, "index.html"), publishedHtml);

  await writeFile(path.join(sourceDir, "assets.json"), JSON.stringify(manifest, null, 2));
  await writeFile(path.join(sourceDir, "publication.json"), JSON.stringify({
    source: pageUrl,
    entryPage: "/index.html",
    css: "/" + cssRecord.savedAs,
    javascript: "/" + jsRecord.savedAs,
    sameOriginAssetsFound: manifest.length,
    sameOriginAssetsSaved: manifest.filter((item) => item.savedAs).length,
    transportUpgrade: "http://galaxy.mobstudio.ru/ to https://galaxy.mobstudio.ru/",
    note: "Original Mobstudio HTML/CSS/JavaScript are published. Server-side API availability and browser CORS behavior are not simulated."
  }, null, 2));
  console.log("Published captured official entry page. Assets saved:", manifest.filter((item) => item.savedAs).length, "of", manifest.length);
} catch (error) {
  console.error("Official public page capture failed:", error.message);
  process.exitCode = 1;
}
