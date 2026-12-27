import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDir = path.join(root, "public", "web", "official-source", "auxiliary-pages");
await mkdir(outputDir, { recursive: true });

const endpoints = [
  {
    id: "registration-page",
    url: "https://galaxy.mobstudio.ru/services/?a=user_reg",
    file: "registration-page.html"
  },
  {
    id: "main-menu-help",
    url: "https://galaxy.mobstudio.ru/services/?a=mainmenu_help",
    file: "main-menu-help.html"
  }
];

const results = [];
for (const endpoint of endpoints) {
  try {
    const response = await fetch(endpoint.url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; GalaxySourceCapture/1.0)",
        "accept": "text/html,application/json,*/*"
      },
      signal: AbortSignal.timeout(20000)
    });
    const body = Buffer.from(await response.arrayBuffer());
    const contentType = response.headers.get("content-type") || "";
    const finalUrl = response.url;
    const finalHost = new URL(finalUrl).hostname;
    const saved = response.ok && finalHost === "galaxy.mobstudio.ru" &&
      (contentType.includes("text/html") || contentType.includes("application/json"));

    if (saved) await writeFile(path.join(outputDir, endpoint.file), body);
    results.push({
      id: endpoint.id,
      requestedUrl: endpoint.url,
      finalUrl,
      status: response.status,
      contentType,
      bytes: body.length,
      sha256: createHash("sha256").update(body).digest("hex"),
      saved,
      file: saved ? endpoint.file : null
    });
  } catch (error) {
    results.push({
      id: endpoint.id,
      requestedUrl: endpoint.url,
      saved: false,
      error: String(error?.message || error)
    });
  }
}

await writeFile(
  path.join(outputDir, "capture-manifest.json"),
  JSON.stringify({
    method: "GET",
    cookiesSent: false,
    formsSubmitted: false,
    results,
    note: "Optional public page capture only. No registration, login or other form was submitted."
  }, null, 2)
);
console.log("Captured optional public Galaxy pages:", results.map(({ id, status, saved }) => ({ id, status, saved })));
