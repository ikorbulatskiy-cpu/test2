"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const styles = fs.readFileSync(path.join(__dirname, "../public/styles.css"), "utf8");
const client = fs.readFileSync(path.join(__dirname, "../public/game.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");

test("room uses the requested 64/36 chat-to-world split without a conflicting desktop override", () => {
  assert.match(styles, /\.chat-panel\{flex:0 0 64%;min-height:0;max-height:none/);
  assert.match(styles, /\.world-wrap\{position:relative;flex:1 1 36%;min-height:0/);
  assert.doesNotMatch(styles, /@media\(min-width:760px\)\{\.chat-panel\{flex-basis:/);
});

test("chat avatar uses the APK-mapped 52dp frame and 40dp image", () => {
  assert.match(styles, /\.chat-avatar-frame\{width:52px;height:52px;flex:0 0 52px/);
  assert.match(styles, /\.chat-avatar\{display:block;width:40px;height:40px/);
  assert.equal((styles.match(/\.chat-avatar\{/g) || []).length, 1, "later CSS must not override the source-mapped avatar style");
  assert.doesNotMatch(styles, /\.chat-avatar\{[^}]*border-radius:50%/);
  assert.match(client, /avatarFrame\.append\(avatar\)/);
  assert.match(client, /row\.append\(avatarFrame,content\)/);
});

test("room theme colors match Galaxy 10.0.13 Default Theme darkColors", () => {
  for (const [token, value] of [
    ["--galaxy-body", "#303645"],
    ["--galaxy-main", "#1d2331"],
    ["--galaxy-other", "#3c4455"],
    ["--galaxy-mine", "#379c41"],
    ["--galaxy-appeal", "#215569"],
    ["--galaxy-title", "#aab5cb"],
    ["--galaxy-accent", "#ddee73"],
    ["--galaxy-send", "#58ba56"]
  ]) assert.match(styles, new RegExp(token + ":" + value, "i"));
});

test("incoming and outgoing chat rows keep their source layout identities", () => {
  assert.match(client, /row\.dataset\.layout = mine \? "chat_mymessageview" : "chat_messageview"/);
  assert.match(html, /id="panel_chat"[^>]*data-layout="fr_chat_list"/);
  assert.match(html, /id="panel_planet_parent"[^>]*data-view="PlanetView"/);
});

test("planet renderer draws stored object layers as well as reconstructed character sprites", () => {
  assert.match(client, /spriteAssets\.drawLayers\(context, layers, object, phase\)/);
  assert.match(client, /spriteAssets\.drawGalaxyVisual\(context, object, galaxyVisual, phase\)/);
  assert.ok(
    client.indexOf("spriteAssets.drawLayers(context, layers, object, phase)") <
    client.indexOf("spriteAssets.drawGalaxyVisual(context, object, galaxyVisual, phase)"),
    "world object layers must be drawn before the character-specific visual pass"
  );
});
