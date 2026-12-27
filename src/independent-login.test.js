import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../public/independent/", import.meta.url);

test("independent login has local registration and recovery screens", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const js = await readFile(new URL("app.js", root), "utf8");
  assert.match(html, /id="registration-form"/);
  assert.match(html, /name="nickname"/);
  assert.match(html, /name="gender"/);
  assert.match(html, /id="recovery-form"/);
  assert.doesNotMatch(js, /galaxy\.mobstudio\.ru|window\.location\.assign/);
  assert.match(js, /api\("\/characters\/register"/);
  assert.match(js, /api\("\/sessions\/recovery"/);
});

test("login stylesheet contains real line breaks and sized APK image rules", async () => {
  const css = await readFile(new URL("style.css", root), "utf8");
  assert.equal(css.includes("\\n"), false);
  assert.doesNotMatch(css, /#[0-9a-fA-F]{8}\b/);
  assert.match(css, /background:\s*#58ba56/);
  assert.match(css, /color:\s*#545454/);
  assert.match(css, /\.logo-slot img\s*\{/);
  assert.match(css, /\.default-userpic-slot img\s*\{/);
  assert.match(css, /\.character-picture-slot img\s*\{/);
});


test("Galaxy 9.5.42 appearance resources are extracted with source provenance", async () => {
  const assetsRoot = new URL("../public/independent/assets/", import.meta.url);
  const manifest = JSON.parse(await readFile(new URL("source-manifest.json", assetsRoot), "utf8"));
  const references = JSON.parse(await readFile(new URL("appearance-code-references.json", assetsRoot), "utf8"));
  const gallery = await readFile(new URL("appearance/index.html", assetsRoot), "utf8");
  assert.match(gallery, /Galaxy 9\.5\.42 assets\/hb: 142 files/);
  assert.doesNotMatch(gallery, /\\n<figure>/);
  assert.equal(manifest.login.length, 2);
  assert.equal(manifest.appearance.length, 142);
  assert.equal(manifest.appearanceOrder.entries.length, 141);
  assert.equal(manifest.appearanceOrder.entries[0].assetKey, "hb/7_");
  assert.equal(manifest.appearanceOrder.entries[84].assetKey, "hb/b52_");
  assert.ok(manifest.appearanceOrder.entries.every((entry) =>
    manifest.appearance.some((asset) => asset.sourceEntry === entry.sourceEntry && asset.sha256 === entry.sha256)
  ));
  assert.equal(manifest.appearanceOrder.defaultBody.assetKey, "hb/default_body.png");
  assert.match(gallery, /Original resource table #141/);
  assert.match(gallery, /Separate default body/);
  assert.ok(manifest.appearance.every((item) => item.sourceEntry.startsWith("assets/hb/") && /^[a-f0-9]{64}$/.test(item.sha256) && item.width > 0 && item.height > 0 && item.colorType === 6));
  assert.equal(references.version, "9.5.42");
  assert.ok(references.scannedSmaliFiles > 0);
  assert.ok(Array.isArray(references.references));
  assert.equal(references.orderedAppearanceResourceTable.entries.length, 141);
  assert.equal(references.defaultBodyAsset.assetKey, "hb/default_body.png");
  assert.equal(references.assetLoaderReferences.length, 4);
  assert.ok(references.assetLoaderReferences.every((item) => Array.isArray(item.sourceContext) && item.sourceContext.length > 0));
  assert.ok(references.appearanceImplementationTrace.some((item) => item.sourceFile === "zd/l.smali" && item.method.includes(" c(I)V") && item.source.includes("Lzd/b;-><init>")));
  assert.ok(references.appearanceImplementationTrace.some((item) => item.sourceFile === "zd/a.smali"));
  assert.ok(references.appearanceImplementationTrace.some((item) => item.sourceFile === "zd/b.smali"));
  assert.ok(references.appearanceImplementationTrace.some((item) => item.sourceFile === "r1/a.smali"));
});
