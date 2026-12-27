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
  assert.doesNotMatch(css, /#[0-9a-fA-F]{8}\\b/);
  assert.match(css, /background:\\s*#58ba56/);
  assert.match(css, /color:\\s*#545454/);
  assert.match(css, /\.logo-slot img\s*\{/);
  assert.match(css, /\.default-userpic-slot img\s*\{/);
  assert.match(css, /\.character-picture-slot img\s*\{/);
});
