import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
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

function addLocalUrl(found, raw, baseUrl) {
  if (!raw || raw.startsWith("data:") || raw.startsWith("#")) return;
  try {
    const url = new URL(raw, baseUrl);
    if (url.protocol === "https:" && url.host === allowedHost && url.pathname.startsWith("/web/")) {
      found.add(url.href);
    }
  } catch {}
}

function collectCssUrls(css, baseUrl) {
  const found = new Set();
  for (const match of css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) {
    addLocalUrl(found, match[2].trim(), baseUrl);
  }
  for (const match of css.matchAll(/@import\s+(?:url\()?\s*['"]([^'"]+)['"]/gi)) {
    addLocalUrl(found, match[1].trim(), baseUrl);
  }
  return [...found];
}

function collectJsUrls(js, baseUrl) {
  const found = new Set();
  for (const match of js.matchAll(/["'`]((?:\/web\/assets\/|\.\/assets\/|assets\/)[^"'`\s]+)["'`]/g)) {
    const raw = match[1];
    if (/%\d|\{\{|\}\}/.test(raw)) continue;
    addLocalUrl(found, raw, baseUrl);
  }
  // Include statically named same-origin web chunks and stylesheets, but not API routes.
  // Only collect explicit web-root or assets-path references. Generic ./name.js
  // strings also occur in webpack's internal locale-module maps and are not URLs.
  for (const match of js.matchAll(/["'`]((?:\/web\/|\.\/assets\/|assets\/)[^"'`\s]+\.(?:js|css)(?:\?[^"'`]*)?)["'`]/gi)) {
    const raw = match[1];
    if (/%\d|\{\{|\}\}/.test(raw)) continue;
    addLocalUrl(found, raw, baseUrl);
  }
  return [...found];
}

async function fetchOfficialAsset(url) {
  const response = await fetch(url, {
    headers: { "user-agent": userAgent },
    redirect: "follow",
    signal: AbortSignal.timeout(20000)
  });
  const record = {
    url,
    finalUrl: response.url,
    status: response.status,
    contentType: response.headers.get("content-type"),
    bytes: 0,
    savedAs: null
  };
  const finalUrl = new URL(response.url);
  if (finalUrl.host !== allowedHost || !finalUrl.pathname.startsWith("/web/")) {
    await response.body?.cancel();
    record.status = "rejected-redirect";
    console.warn("Official asset redirect rejected:", url, "=>", response.url);
    return record;
  }
  if (!response.ok) {
    await response.body?.cancel();
    console.warn("Official asset was not saved:", response.status, url);
    return record;
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  record.bytes = bytes.length;
  const destination = localPathFor(url);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  record.savedAs = path.relative(publicDir, destination);
  return record;
}

async function captureExternalFonts(originalHtml) {
  const links = [...originalHtml.matchAll(/href\s*=\s*["'](https:\/\/fonts\.googleapis\.com\/[^"']+)["']/gi)]
    .map((match) => match[1]);
  const fontDir = path.join(publicDir, "web", "external-fonts");
  const records = [];
  const replacements = new Map();
  await mkdir(path.join(fontDir, "fonts"), { recursive: true });

  for (const stylesheetUrl of [...new Set(links)]) {
    const parsedStylesheetUrl = new URL(stylesheetUrl);
    if (parsedStylesheetUrl.protocol !== "https:" || parsedStylesheetUrl.host !== "fonts.googleapis.com" ||
        !(parsedStylesheetUrl.pathname.startsWith("/css") || parsedStylesheetUrl.pathname.startsWith("/icon"))) {
      throw new Error("Unexpected external font stylesheet URL: " + stylesheetUrl);
    }

    const fileName = parsedStylesheetUrl.pathname.startsWith("/icon") ? "material-icons.css" : "roboto.css";
    const response = await fetch(stylesheetUrl, {
      headers: {
        "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "accept": "text/css,*/*;q=0.1"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(20000)
    });
    const finalUrl = new URL(response.url);
    if (!response.ok || finalUrl.protocol !== "https:" || finalUrl.host !== "fonts.googleapis.com" ||
        !(finalUrl.pathname.startsWith("/css") || finalUrl.pathname.startsWith("/icon"))) {
      await response.body?.cancel();
      throw new Error("Google Fonts stylesheet fetch failed or redirected unexpectedly: " + response.status + " " + response.url);
    }
    const originalCss = await response.text();
    const fontUrls = new Set();
    for (const match of originalCss.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) {
      const raw = match[2].trim();
      if (!raw || raw.startsWith("data:")) continue;
      const fontUrl = new URL(raw, response.url);
      if (fontUrl.protocol !== "https:" || fontUrl.host !== "fonts.gstatic.com" || !fontUrl.pathname.startsWith("/s/")) {
        throw new Error("Unexpected URL inside Google Fonts stylesheet: " + fontUrl.href);
      }
      fontUrls.add(fontUrl.href);
    }

    const fontUrlMap = new Map();
    for (const fontUrl of fontUrls) {
      const fontResponse = await fetch(fontUrl, {
        headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36" },
        redirect: "follow",
        signal: AbortSignal.timeout(20000)
      });
      const finalFontUrl = new URL(fontResponse.url);
      if (!fontResponse.ok || finalFontUrl.protocol !== "https:" || finalFontUrl.host !== "fonts.gstatic.com" ||
          !finalFontUrl.pathname.startsWith("/s/")) {
        await fontResponse.body?.cancel();
        throw new Error("Google font file fetch failed or redirected unexpectedly: " + fontResponse.status + " " + fontResponse.url);
      }
      const bytes = Buffer.from(await fontResponse.arrayBuffer());
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const extension = path.extname(finalFontUrl.pathname) || ".bin";
      const savedAs = path.posix.join("web", "external-fonts", "fonts", sha256 + extension);
      const destination = path.join(publicDir, savedAs);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, bytes);
      const localUrl = "./fonts/" + sha256 + extension;
      fontUrlMap.set(fontUrl, localUrl);
      fontUrlMap.set(finalFontUrl.href, localUrl);
      records.push({
        url: fontUrl,
        finalUrl: finalFontUrl.href,
        status: fontResponse.status,
        contentType: fontResponse.headers.get("content-type"),
        bytes: bytes.length,
        sha256,
        savedAs
      });
    }

    const localCss = originalCss.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (whole, quote, raw) => {
      if (raw.trim().startsWith("data:")) return whole;
      const resolved = new URL(raw.trim(), response.url).href;
      const localUrl = fontUrlMap.get(resolved);
      if (!localUrl) throw new Error("Google Fonts CSS contains an uncaptured font URL: " + resolved);
      return 'url("' + localUrl + '")';
    });
    const cssBytes = Buffer.from(localCss, "utf8");
    const cssPath = path.join(fontDir, fileName);
    await writeFile(cssPath, cssBytes);
    records.push({
      url: stylesheetUrl,
      finalUrl: response.url,
      status: response.status,
      contentType: response.headers.get("content-type"),
      bytes: cssBytes.length,
      sha256: createHash("sha256").update(cssBytes).digest("hex"),
      savedAs: path.relative(publicDir, cssPath).split(path.sep).join("/")
    });
    replacements.set(stylesheetUrl, "./web/external-fonts/" + fileName);
  }

  let html = originalHtml;
  for (const [sourceUrl, localUrl] of replacements) html = html.replaceAll(sourceUrl, localUrl);
  return { html, records };
}

try {
  const response = await fetch(pageUrl, {
    headers: { "user-agent": userAgent, "accept": "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(20000)
  });
  const finalPageUrl = new URL(response.url);
  if (finalPageUrl.host !== allowedHost || !finalPageUrl.pathname.startsWith("/web/")) {
    await response.body?.cancel();
    throw new Error("Official page redirected outside the allowed /web/ origin: " + response.url);
  }
  if (!response.ok) throw new Error("Official page returned HTTP " + response.status);
  const originalHtml = await response.text();

  await writeFile(path.join(sourceDir, "index.html"), originalHtml);
  await writeFile(path.join(sourceDir, "capture.json"), JSON.stringify({
    requestedUrl: pageUrl,
    finalUrl: response.url,
    status: response.status,
    contentType: response.headers.get("content-type"),
    capturedAt: new Date().toISOString()
  }, null, 2));
  console.log("Official page capture:", response.status, response.url, "bytes:", Buffer.byteLength(originalHtml));

  const externalFonts = await captureExternalFonts(originalHtml);
  await writeFile(path.join(sourceDir, "external-fonts.json"), JSON.stringify(externalFonts.records, null, 2));

  const discovered = new Set();
  for (const match of originalHtml.matchAll(/(?:src|href)\s*=\s*["']([^"'#]+)["']/gi)) {
    addLocalUrl(discovered, match[1], response.url);
  }

  const records = new Map();
  let pending = [...discovered];
  while (pending.length) {
    const batch = pending.filter((url) => !records.has(url));
    if (!batch.length) break;
    const fetched = await mapLimit(batch, 8, fetchOfficialAsset);
    for (let i = 0; i < batch.length; i++) records.set(batch[i], fetched[i]);

    const next = new Set();
    for (const item of fetched) {
      if (!item.savedAs || !/\.(?:css|js)(?:\?|$)/i.test(item.url)) continue;
      const file = path.join(publicDir, item.savedAs);
      const source = await readFile(file, "utf8");
      const refs = item.url.match(/\.css(?:\?|$)/i)
        ? collectCssUrls(source, item.url)
        : collectJsUrls(source, item.url);
      for (const url of refs) if (!records.has(url)) next.add(url);
    }
    pending = [...next];
  }

  const manifest = [...records.values()];
  const cssRecord = manifest.find((item) => item.url.match(/\.css(?:\?|$)/i) && item.savedAs);
  const jsRecord = manifest.find((item) => item.url.match(/\.js(?:\?|$)/i) && item.savedAs);
  if (!cssRecord || !jsRecord) throw new Error("The official HTML did not provide both its CSS and JavaScript bundles.");

  const rawOfficialBundleDir = path.join(publicDir, "web", "original-source", "official-web");
  const rawOfficialBundlePath = path.join(rawOfficialBundleDir, path.basename(jsRecord.savedAs));
  await mkdir(rawOfficialBundleDir, { recursive: true });
  await copyFile(path.join(publicDir, jsRecord.savedAs), rawOfficialBundlePath);

  // Keep the captured bundles and assets under /web, matching the source URL layout.
  // Relative asset paths make the copied files resolve under the GitHub Pages project path.
  for (const item of manifest) {
    if (!item.savedAs || !/\.(?:css|js)(?:\?|$)/i.test(item.url)) continue;
    const file = path.join(publicDir, item.savedAs);
    let source = await readFile(file, "utf8");
    source = source.replaceAll("/web/assets/", "./assets/");
    source = source.replaceAll("http://galaxy.mobstudio.ru/", "https://galaxy.mobstudio.ru/");
    await writeFile(file, source);
  }

  let publishedHtml = externalFonts.html;
  publishedHtml = publishedHtml.replace(/(href|src)=(["'])\/web\//g, "$1=$2./web/");
  publishedHtml = publishedHtml.replace(/(href|src)=(["'])([^"']+\.(?:css|js))\2/g, (all, attr, quote, file) => {
    if (/^(?:https?:|\/|\.\/)/.test(file)) return all;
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
    discovery: "Recursive traversal of same-origin CSS url()/@import and static JavaScript asset/chunk references.",
    externalFontFilesSaved: externalFonts.records.filter((item) => item.savedAs && item.savedAs.endsWith(".woff2")).length,
    transportUpgrade: "http://galaxy.mobstudio.ru/ to https://galaxy.mobstudio.ru/",
    note: "Original Mobstudio HTML/CSS/JavaScript, statically discoverable same-origin resources, and the Google Fonts stylesheets/font files explicitly linked by the captured HTML are published. Dynamic API responses, runtime-selected URLs, server-side behavior and browser CORS behavior are not mirrored."
  }, null, 2));
  console.log("Published captured official entry page. Assets saved:", manifest.filter((item) => item.savedAs).length, "of", manifest.length);
} catch (error) {
  console.error("Official public page capture failed:", error.message);
  process.exitCode = 1;
}
