import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "public", "web", "official-source");
const pageUrl = "https://galaxy.mobstudio.ru/web/?lang=ru";
const allowedHost = new URL(pageUrl).host;

await mkdir(output, { recursive: true });

function assetUrls(html, base) {
  const found = new Set();
  const pattern = /(?:src|href)\\s*=\\s*["']([^"'#]+)["']/gi;
  for (const match of html.matchAll(pattern)) {
    try {
      const url = new URL(match[1], base);
      if (url.protocol === "https:" && url.host === allowedHost) found.add(url.href);
    } catch {}
  }
  return [...found];
}

try {
  const response = await fetch(pageUrl, {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; GalaxyWebSourceResearch/1.0)",
      "accept": "text/html,application/xhtml+xml"
    },
    redirect: "follow"
  });
  const html = await response.text();
  await writeFile(path.join(output, "index.html"), html);
  await writeFile(path.join(output, "capture.json"), JSON.stringify({
    requestedUrl: pageUrl,
    finalUrl: response.url,
    status: response.status,
    contentType: response.headers.get("content-type"),
    capturedAt: new Date().toISOString()
  }, null, 2));
  console.log("Official page capture:", response.status, response.url, "bytes:", Buffer.byteLength(html));
  if (!response.ok) throw new Error("Official page returned HTTP " + response.status);

  const assetsDir = path.join(output, "assets");
  await mkdir(assetsDir, { recursive: true });
  const urls = assetUrls(html, response.url);
  const manifest = [];
  for (const url of urls) {
    const asset = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; GalaxyWebSourceResearch/1.0)" } });
    const data = Buffer.from(await asset.arrayBuffer());
    const parsed = new URL(url);
    const safeName = (parsed.pathname.split("/").filter(Boolean).join("__") || "index") + (parsed.search ? "__" + Buffer.from(parsed.search).toString("base64url") : "");
    const destination = path.join(assetsDir, safeName);
    if (asset.ok) await writeFile(destination, data);
    manifest.push({ url, status: asset.status, contentType: asset.headers.get("content-type"), bytes: data.length, savedAs: asset.ok ? path.relative(output, destination) : null });
    console.log("Official asset:", asset.status, url, "bytes:", data.length);
  }
  await writeFile(path.join(output, "assets.json"), JSON.stringify(manifest, null, 2));
  console.log("Captured official same-origin assets:", manifest.filter((item) => item.savedAs).length, "of", manifest.length);
} catch (error) {
  console.error("Official public page capture failed:", error.message);
  process.exitCode = 1;
}
