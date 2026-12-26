const express = require("express");
const path = require("node:path");

const app = express();
const PORT = process.env.PORT || 3030;
const SOURCE = "https://galaxy.mobstudio.ru/web/";
const TARGET_OWNER = process.env.GITHUB_OWNER || "ikorbulatskiy-cpu";
const TARGET_REPO = process.env.GITHUB_REPO || "test2";
const TARGET_BRANCH = process.env.GITHUB_BRANCH || "gpt-game-foundation";
const TARGET_DIR = process.env.GITHUB_ASSET_DIR || "gpt/public/assets/galaxy";
const MAX_PAGES = Number(process.env.MAX_PAGES || 12);
const MAX_FILES = Number(process.env.MAX_FILES || 500);
const MAX_BYTES = Number(process.env.MAX_FILE_BYTES || 20 * 1024 * 1024);

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

function safeUrl(value, base) {
  try {
    const url = new URL(value, base);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (url.hostname !== "galaxy.mobstudio.ru") return null;
    if (url.username || url.password) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

function extractReferences(html, baseUrl) {
  const found = new Set();
  const patterns = [
    /(?:src|href|poster|data-src)\s*=\s*["']([^"'#]+)["']/gi,
    /url\(\s*["']?([^"'\)]+)["']?\s*\)/gi,
    /["']((?:https?:)?\/\/[^"'\s]+\.(?:png|jpe?g|gif|webp|svg|css|js|woff2?|ttf|otf|mp3|ogg|mp4)(?:\?[^"']*)?)["']/gi
  ];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(html))) {
      const url = safeUrl(match[1].trim(), baseUrl);
      if (url) found.add(url.href);
    }
  }
  return [...found];
}

function isPage(url) {
  return /\/$|\.html?(?:$|\?)/i.test(url.pathname) || !/\.[a-z0-9]{2,8}$/i.test(url.pathname);
}

async function fetchText(url) {
  const response = await fetch(url, { redirect: "follow", headers: { "User-Agent": "GalaxyResourceExtractor/1.0" } });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const finalUrl = safeUrl(response.url, SOURCE);
  if (!finalUrl) throw new Error("Redirected outside the allowed Galaxy host");
  return { text: await response.text(), finalUrl: finalUrl.href };
}

async function discover() {
  const queue = [SOURCE];
  const visitedPages = new Set();
  const assets = new Set();
  const errors = [];

  while (queue.length && visitedPages.size < MAX_PAGES && assets.size < MAX_FILES) {
    const current = queue.shift();
    if (visitedPages.has(current)) continue;
    visitedPages.add(current);
    try {
      const { text, finalUrl } = await fetchText(current);
      for (const reference of extractReferences(text, finalUrl)) {
        const url = safeUrl(reference, finalUrl);
        if (!url) continue;
        if ((isPage(url) || /\\.css(?:$|\\?)/i.test(url.href)) && !visitedPages.has(url.href) && queue.length + visitedPages.size < MAX_PAGES) {
          queue.push(url.href);
        } else if (!isPage(url)) {
          assets.add(url.href);
        }
      }
      if (/\.css(?:$|\?)/i.test(finalUrl)) {
        for (const reference of extractReferences(text, finalUrl)) assets.add(reference);
      }
    } catch (error) {
      errors.push({ url: current, error: error.message });
    }
  }

  return { pagesVisited: [...visitedPages], assets: [...assets].slice(0, MAX_FILES), errors };
}

async function downloadAsset(url) {
  const response = await fetch(url, { redirect: "follow", headers: { "User-Agent": "GalaxyResourceExtractor/1.0" } });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const finalUrl = safeUrl(response.url, SOURCE);
  if (!finalUrl) throw new Error("Redirected outside the allowed Galaxy host");
  const type = response.headers.get("content-type") || "application/octet-stream";
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_BYTES) throw new Error("File exceeds configured size limit");
  if (/text\/html/i.test(type)) throw new Error("HTML page is not treated as an asset");
  let pathname = new URL(finalUrl).pathname;
  if (pathname.startsWith("/web/")) pathname = pathname.slice(5);
  pathname = pathname.split("/").filter(Boolean).join("/");
  const name = pathname.split("/").map(part => part.replace(/[^a-zA-Z0-9._-]/g, "_")).filter(Boolean).join("/") || "resource.bin";
  return { url, name, type, buffer };
}

async function githubRequest(endpoint, token, body, method) {
  const response = await fetch("https://api.github.com" + endpoint, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "GalaxyResourceExtractor"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("GitHub API " + response.status + ": " + (data.message || "request failed"));
  return data;
}

async function uploadBatch(files, report) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("На сервере не задан GITHUB_TOKEN.");
  const base = `/repos/${TARGET_OWNER}/${TARGET_REPO}`;
  const ref = await githubRequest(`${base}/git/ref/heads/${encodeURIComponent(TARGET_BRANCH)}`, token);
  const parentSha = ref.object.sha;
  const parent = await githubRequest(`${base}/git/commits/${parentSha}`, token);
  const entries = [];

  for (const file of files) {
    const blob = await githubRequest(`${base}/git/blobs`, token, {
      content: file.buffer.toString("base64"),
      encoding: "base64"
    });
    entries.push({
      path: `${TARGET_DIR}/${file.name}`,
      mode: "100644",
      type: "blob",
      sha: blob.sha
    });
  }

  const reportBlob = await githubRequest(`${base}/git/blobs`, token, {
    content: JSON.stringify(report, null, 2),
    encoding: "utf-8"
  });
  entries.push({ path: `${TARGET_DIR}/download-report.json`, mode: "100644", type: "blob", sha: reportBlob.sha });

  const tree = await githubRequest(`${base}/git/trees`, token, { base_tree: parent.tree.sha, tree: entries });
  const commit = await githubRequest(`${base}/git/commits`, token, {
    message: "Download public Galaxy resources",
    tree: tree.sha,
    parents: [parentSha]
  });
  await githubRequest(`${base}/git/refs/heads/${encodeURIComponent(TARGET_BRANCH)}`, token, { sha: commit.sha, force: false }, "PATCH");
  return { commit: commit.sha, url: `https://github.com/${TARGET_OWNER}/${TARGET_REPO}/tree/${TARGET_BRANCH}/${TARGET_DIR}` };
}

app.get("/api/status", (req, res) => {
  res.json({
    source: SOURCE,
    githubTarget: `${TARGET_OWNER}/${TARGET_REPO}`,
    branch: TARGET_BRANCH,
    destination: TARGET_DIR,
    githubConfigured: Boolean(process.env.GITHUB_TOKEN)
  });
});

app.post("/api/download", async (req, res) => {
  const startedAt = new Date().toISOString();
  const discovered = await discover();
  const downloaded = [];
  const failed = [...discovered.errors];

  for (const url of discovered.assets) {
    try {
      downloaded.push(await downloadAsset(url));
    } catch (error) {
      failed.push({ url, error: error.message });
    }
  }

  const report = {
    startedAt,
    source: SOURCE,
    pagesVisited: discovered.pagesVisited,
    discovered: discovered.assets.length,
    downloaded: downloaded.length,
    failed,
    note: "Only publicly reachable resources on galaxy.mobstudio.ru are included. No SHA-256 verification is performed."
  };

  try {
    const uploaded = await uploadBatch(downloaded, report);
    res.json({
      status: "uploaded",
      pagesVisited: discovered.pagesVisited.length,
      discovered: discovered.assets.length,
      downloaded: downloaded.length,
      failed: failed.length,
      commit: uploaded.commit,
      githubUrl: uploaded.url,
      errors: failed
    });
  } catch (error) {
    res.status(500).json({
      status: "downloaded_not_uploaded",
      pagesVisited: discovered.pagesVisited.length,
      discovered: discovered.assets.length,
      downloaded: downloaded.length,
      failed: failed.length,
      error: error.message,
      errors: failed
    });
  }
});

app.get("/health", (req, res) => res.json({ status: "ok" }));
app.listen(PORT, "0.0.0.0", () => console.log(`Galaxy Resource Extractor listening on ${PORT}`));
