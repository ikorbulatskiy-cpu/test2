"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { AnimationTimeline, WorldObject, WorldDefinition, CharacterVisualState, ViewScriptStore, WorldState, GalaxyCommandAdapter, SpriteAssetRegistry, decodeYw1GraphicRecord, decodeYw1GraphicBlock } = require("../public/world-engine.js");

test("yw1.f negates its first pl0 integer and preserves the other two", () => {
  const record = decodeYw1GraphicRecord("54", ["11", "22", "33"]);
  assert.equal(record.sourceMethod, "yw1.f");
  assert.equal(record.resourcePath, "hb/1_");
  assert.deepEqual(record.pl0, { path: "hb/1_", a: -11, b: 22, c: 33 });
});

test("rf.a preserves all three pl0 integers without yw1.f sign conversion", () => {
  const record = decodeYw1GraphicRecord("103", ["11", "22", "33"]);
  assert.equal(record.sourceMethod, "rf.a");
  assert.equal(record.resourcePath, "103");
  assert.deepEqual(record.pl0, { path: "103", a: 11, b: 22, c: 33 });
});

test("Galaxy appearance storage accepts only original yw1/xw1 fields", () => {
  const { normalizeGalaxyAppearance } = require("../src/galaxy-appearance");
  const source = {
    yw1: "header raw description",
    i: 1200,
    l: "1;descriptor",
    j: 2,
    k: "file:///android_asset/default_star",
    m: 1001,
    p: 80,
    n: false
  };
  assert.deepEqual(normalizeGalaxyAppearance(source), source);
  assert.deepEqual(normalizeGalaxyAppearance(undefined), {});
  assert.throws(() => normalizeGalaxyAppearance({ nickname: "invented" }), /Unknown Galaxy appearance field/);
  assert.throws(() => normalizeGalaxyAppearance({ i: "1200" }), /Invalid Galaxy appearance integer field/);
  assert.throws(() => normalizeGalaxyAppearance({ yw1: "x".repeat(65537) }), /Invalid Galaxy appearance string field/);
});

test("OBJ_ADD applies the researched coordinate transform and separates object collections", () => {
  const world = new WorldState();
  world.objectDefinitions.set("7", { id: "7" });
  const result = new GalaxyCommandAdapter(world).apply("OBJ_ADD", ["12", "7", "3", "30", "40"], "owner-extra");
  assert.equal(result.ok, true);
  assert.equal(world.primaryObjects.get("12").x, 60);
  assert.equal(world.primaryObjects.get("12").y, -80);
  assert.equal(world.primaryObjects.get("12").ownerId, 3);
  assert.equal(world.primaryObjects.get("12").extra, "owner-extra");
  assert.equal(world.auxiliaryObjects.size, 0);
});

test("invalid empty numeric packet fields are rejected", () => {
  const adapter = new GalaxyCommandAdapter(new WorldState());
  assert.equal(adapter.apply("OBJ_ADD", ["", "7", "0", "30", "40"]).ok, false);
  assert.equal(adapter.apply("OBJ_MOVE", ["2", "", "60", "0", "0"]).ok, false);
  assert.equal(adapter.apply("OBJ_POS_SET", ["", "60", "2"]).ok, false);
});

test("an object moves between primary and auxiliary collections without duplication", () => {
  const world = new WorldState();
  const adapter = new GalaxyCommandAdapter(world);
  adapter.apply("OBJ_ADD", ["5", "7", "0", "10", "20"]);
  assert.equal(world.auxiliaryObjects.has("5"), true);
  world.objectDefinitions.set("7", { id: "7" });
  adapter.apply("OBJ_ADD", ["5", "7", "0", "15", "25"]);
  assert.equal(world.primaryObjects.has("5"), true);
  assert.equal(world.auxiliaryObjects.has("5"), false);
  assert.equal(world.visibleObjects().filter(object => object.id === "5").length, 1);
});

test("sprite asset registry resolves only safe hb asset ids", () => {
  const assets = new SpriteAssetRegistry();
  assert.equal(assets.assetUrl("100408_"), "/assets/galaxy/hb/100408_.webp");
  assert.equal(assets.assetUrl("b101_"), "/assets/galaxy/hb/b101_.webp");
  assert.equal(assets.assetUrl("../server"), null);
  assert.equal(assets.assetUrl(""), null);
});

test("sprite layers default to the middle render pass", () => {
  const assets = new SpriteAssetRegistry();
  assert.equal(assets.matchesPhase({ assetId: "100408_" }, -1), false);
  assert.equal(assets.matchesPhase({ assetId: "100408_" }, 0), true);
  assert.equal(assets.matchesPhase({ assetId: "100408_", phase: 1 }, 1), true);
});

test("unknown commands are rejected rather than guessed", () => {
  const result = new GalaxyCommandAdapter(new WorldState()).apply("MAGIC_GIFT", []);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unsupported_or_unverified_command");
});

test("definition kind changes replace the previous definition map entry", () => {
  const world = new WorldState();
  assert.equal(world.setDefinition("group", "9", { group: true }), true);
  assert.equal(world.groupDefinitions.has("9"), true);
  assert.equal(world.setDefinition("object", "9", { object: true }), true);
  assert.equal(world.groupDefinitions.has("9"), false);
  assert.equal(world.objectDefinitions.get("9").object, true);
});

test("definition model preserves graphic groups, menus, and opaque variants", () => {
  const definition = new WorldDefinition({
    id: 8, name: "room-object", graphicGroups: [{ id: 1 }],
    menus: [{ id: 2 }], userMenus: [{ id: 3 }], additional: ["opaque"],
    variants: { "open": { raw: true } }
  });
  assert.equal(definition.name, "room-object");
  assert.equal(definition.menus.length, 1);
  assert.equal(definition.userMenus.length, 1);
  assert.equal(definition.variants.get("open").raw, true);
});

test("view scripts attach opaque visual data to selected online characters", () => {
  const world = new WorldState();
  world.characters.set("1", new WorldObject({ id: "1" }));
  world.characters.set("2", new WorldObject({ id: "2" }));
  world.viewScripts.register({ id: "s1", graphicLayers: [{ raw: 1 }], instructions: ["aw..."], raw: { original: true } });
  assert.equal(world.viewScripts.applyToCharacters("s1", ["1", "missing", "2"], world), 2);
  assert.equal(world.characterVisuals.get("1").viewScript.id, "s1");
  assert.equal(world.characterVisuals.get("2").viewScript.raw.original, true);
});

test("character visual state keeps aura and animation channels separate", () => {
  const visual = new CharacterVisualState({ aura: "opaque-aura", emotion: "opaque-emotion", crownStar: "opaque-star", additionalAnimations: ["a"] });
  assert.equal(visual.aura, "opaque-aura");
  assert.equal(visual.emotion, "opaque-emotion");
  assert.equal(visual.crownStar, "opaque-star");
  assert.deepEqual(visual.additionalAnimations, ["a"]);
});

test("world snapshot hydration restores definitions and typed object collections", () => {
  const world = new WorldState();
  world.characters.set("online-player", new WorldObject({ id: "online-player", x: 2, y: 3 }));
  world.loadSnapshot({
    definitions: [
      { id: "group-1", definition_kind: "group", payload: { opaque: true } },
      { id: "object-1", definition_kind: "object", payload: { raw: [1, 2] } }
    ],
    objects: [
      { object_id: "a", collection_kind: "primary", type_id: "group-1", x: 10, y: 20, payload: {} },
      { object_id: "b", collection_kind: "auxiliary", type_id: "object-1", x: 30, y: 40, payload: {} },
      { object_id: "c", collection_kind: "interior", type_id: null, x: 0, y: 0, payload: {} }
    ],
    weather: 3
  });
  assert.equal(world.characters.has("online-player"), true);
  assert.equal(world.groupDefinitions.get("group-1").opaque, true);
  assert.equal(world.objectDefinitions.get("object-1").raw.length, 2);
  assert.equal(world.primaryObjects.has("a"), true);
  assert.equal(world.auxiliaryObjects.has("b"), true);
  assert.equal(world.interiorElements[0].id, "c");
  assert.equal(world.weather, 3);
});

test("characters participate in the world render order", () => {
  const world = new WorldState();
  world.characters.set("player-1", new WorldObject({ id: "player-1", y: 120 }));
  world.auxiliaryObjects.set("object-1", new WorldObject({ id: "object-1", y: 40 }));
  assert.deepEqual(world.visibleObjects().map(item => item.id), ["object-1", "player-1"]);
});

test("object states switch only when a state exists", () => {
  const object = new WorldObject({ id: 1, layers: ["base"], states: { open: ["door-open"] } });
  assert.equal(object.setState("missing"), false);
  assert.equal(object.setState("open"), true);
  assert.deepEqual(object.getActiveLayers(), ["door-open"]);
});

test("OBJ_OWNER_SET updates the primary object's original owner field", () => {
  const world = new WorldState();
  const adapter = new GalaxyCommandAdapter(world);
  world.setDefinition("object", "3", { id: "3" });
  adapter.apply("OBJ_ADD", ["2", "3", "1", "5", "6"]);
  assert.equal(adapter.apply("OBJ_OWNER_SET", ["2", "9"]).ok, true);
  assert.equal(world.primaryObjects.get("2").ownerId, 9);
  assert.equal(adapter.apply("OBJ_OWNER_SET", ["missing", "9"]).ok, false);
});

test("object movement and deletion update the world", () => {
  const world = new WorldState();
  const adapter = new GalaxyCommandAdapter(world);
  world.setDefinition("object", "3", { id: "3" });
  adapter.apply("OBJ_ADD", ["2", "3", "0", "5", "6"]);
  assert.equal(adapter.apply("OBJ_MOVE", ["2", "50", "60", "0", "0"]).ok, true);
  assert.equal(world.primaryObjects.get("2").x, 100);
  assert.equal(world.primaryObjects.get("2").y, -120);
  assert.equal(adapter.apply("OBJ_POS_SET", ["70", "80", "2"]).ok, true);
  assert.equal(world.primaryObjects.get("2").x, 140);
  assert.equal(world.primaryObjects.get("2").y, -160);
  assert.equal(adapter.apply("OBJ_DEL", ["2"]).ok, true);
  assert.equal(world.primaryObjects.size, 0);
});

test("non-looping animation holds the configured final frame", () => {
  const timeline = new AnimationTimeline({ frames: ["a", "b"], durations: [100, 100], loop: false, finalFrame: "b" });
  assert.equal(timeline.currentFrame(), "a");
  timeline.advance(100);
  assert.equal(timeline.currentFrame(), "b");
  timeline.advance(100);
  assert.equal(timeline.currentFrame(), "b");
  assert.equal(timeline.finished, true);
});


test("Galaxy room composer and source-backed toolbar bindings match the screen markup", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
  const client = fs.readFileSync(path.join(__dirname, "../public/game.js"), "utf8");
  for (const id of ["ab_back_button", "ab_planet_name", "ab_user_number_online", "panel_chat", "panel_planet_parent", "bottom_line", "chatInput"]) {
    assert.match(html, new RegExp('id="' + id + '"'), "missing Galaxy view id: " + id);
  }
  assert.doesNotMatch(html, /id="ab_planet_menu"/, "unverified menu must stay out of the source-backed room");
  assert.match(client, /\$\("#bottom_line"\)\.addEventListener\("submit"/, "composer submit must bind to bottom_line");
  assert.doesNotMatch(client, /\$\("#chatForm"\)/, "stale invented chatForm selector must not return");
});

test("server presence counts characters, not duplicate browser sessions", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  assert.match(server, /function onlineCharacters\(\)/);
  assert.match(server, /new Map\(\).*player\.id/s);
  assert.match(server, /if \(!alreadyOnline\) socket\.to\(ROOM_ID\)\.emit\("player:joined"/);
  assert.match(server, /if \(finalPosition && !characterStillOnline\) socket\.to\(ROOM_ID\)\.emit\("player:left"/);
});

test("live chat events include the sender id for correct own-message rendering", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  assert.match(server, /character_id: character\.id, nickname: character\.nickname, message/);
});

test("chat history merges with live socket events without duplicate ids", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const client = fs.readFileSync(path.join(__dirname, "../public/game.js"), "utf8");
  assert.match(client, /const renderedChatIds = new Set\(\)/);
  assert.match(client, /if \(messageId && renderedChatIds\.has\(messageId\)\) return/);
  assert.match(client, /data\.messages\.forEach\(appendMessage\)/);
  assert.doesNotMatch(client, /replaceChildren\(\); data\.messages/);
});

test("expired socket authentication returns the player to recovery login", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const client = fs.readFileSync(path.join(__dirname, "../public/game.js"), "utf8");
  assert.match(client, /showAuth\(\);\s*authError\.textContent = "Сессия истекла/);
});


test("i41 asset manifest contains the researched 186 hb, five aura, and 133 smile paths", () => {
  const { GALAXY_ASSET_PATHS } = require("../public/world-engine.js");
  assert.equal(GALAXY_ASSET_PATHS.filter(path => path.startsWith("hb/")).length, 186);
  assert.equal(GALAXY_ASSET_PATHS.filter(path => path.startsWith("aura/")).length, 5);
  assert.equal(GALAXY_ASSET_PATHS.filter(path => path.startsWith("smiles/")).length, 133);
  assert.equal(GALAXY_ASSET_PATHS.filter(path => path.startsWith("rating/")).length, 20);
  assert.equal(GALAXY_ASSET_PATHS.length, 357);
  assert.equal(GALAXY_ASSET_PATHS.includes("default_crown.webp"), true);
  assert.equal(GALAXY_ASSET_PATHS.includes("default_star.webp"), true);
  assert.equal(GALAXY_ASSET_PATHS.includes("hb/100408_.webp"), true);
  assert.equal(GALAXY_ASSET_PATHS.includes("aura/0_5_.webp"), true);
  assert.equal(GALAXY_ASSET_PATHS.includes("smiles/smile_132.webp"), true);
  assert.equal(GALAXY_ASSET_PATHS.includes("rating/100.webp"), true);
  assert.equal(GALAXY_ASSET_PATHS.includes("rating/super3.webp"), true);
  for (const localPath of [
    "astral1@2x.png",
    "galaxy2@2x.png",
    "planet_stars.webp",
    "character-select/body1@2x.png",
    "character-select/female1@2x.png",
    "character-select/head1@2x.png",
    "character-select/male1@2x.png",
    "chat/send@2x.png",
    "chat/smile@2x.png",
    "chat/typing_bubble.webp",
    "chat/typing_dot.webp"
  ]) {
    assert.equal(GALAXY_ASSET_PATHS.includes(localPath), true, localPath);
  }
});

test("i41 resolves DEX-generated hb/bN_ and hb/N_ paths through the server proxy", () => {
  const { galaxyAssetPathForResource, SpriteAssetRegistry } = require("../public/world-engine.js");
  assert.equal(galaxyAssetPathForResource("hb/b1_"), "hb/b1_.webp");
  assert.equal(galaxyAssetPathForResource("hb/1_"), "hb/1_.webp");
  assert.equal(galaxyAssetPathForResource("hb/b50_"), "hb/b50_.webp");
  assert.equal(galaxyAssetPathForResource("hb/49_"), "hb/49_.webp");
  assert.equal(galaxyAssetPathForResource("../hb/b1_"), null);
  const assets = new SpriteAssetRegistry();
  assert.equal(assets.isKnownPath("hb/b1_.webp"), true);
  assert.equal(assets.urlForPath("hb/b1_.webp", true), "/api/assets/galaxy/hb/b1_.png");
  assert.equal(assets.urlForPath("hb/1_.webp", true), "/api/assets/galaxy/hb/1_.png");
});

test("i41 asset loader resolves only paths from the researched APK manifest", () => {
  const assets = new SpriteAssetRegistry();
  assert.equal(assets.assetPath("100408_"), "hb/100408_.webp");
  assert.equal(assets.assetUrl("100408_"), "/assets/galaxy/hb/100408_.webp");
  assert.equal(assets.urlForPath("hb/100408_.webp", true), "/api/assets/galaxy/hb/100408_.png");
  assert.equal(assets.urlForPath("hb/default_body.webp", true), "/api/assets/galaxy/hb/default_body.png");
  assert.equal(assets.urlForPath("aura/0_1_.webp", true), "/api/assets/galaxy/aura/0_1_.png");
  assert.equal(assets.urlForPath("aura/not-in-apk.webp", true), null);
  assert.equal(assets.urlForPath("rating/100.webp", true), "/api/assets/galaxy/rating/100.png");
  assert.equal(assets.urlForPath("rating/not-in-apk.webp", true), null);
  assert.equal(assets.urlForPath("aura/not-in-apk.webp", true), null);
  assert.equal(assets.urlForPath("rating/super3.webp", true), "/api/assets/galaxy/rating/super3.png");
  assert.equal(assets.urlForPath("smiles/smile_01.webp", true), null);
  assert.equal(assets.smilePathForCode(1000), "smiles/smile_00.webp");
  assert.equal(assets.smilePathForCode(1001), "smiles/smile_01.webp");
  assert.equal(assets.smilePathForCode(1132), "smiles/smile_132.webp");
  assert.equal(assets.smilePathForCode(1133), null);
  assert.equal(assets.loadSmile(1001) instanceof Promise, true);
  assert.equal(assets.urlForPath("hb/not-in-apk.webp", true), null);
  assert.equal(assets.urlForPath("../server.webp", true), null);
});

test("Galaxy aura thresholds match the inspected xw1 rating mapping", () => {
  const { auraPathForRating } = require("../public/world-engine.js");
  assert.equal(auraPathForRating(-1), null);
  assert.equal(auraPathForRating(0), null);
  assert.equal(auraPathForRating(99), null);
  assert.equal(auraPathForRating(-100), null);
  assert.equal(auraPathForRating(-101), null);
  assert.equal(auraPathForRating(100), "aura/0_1_.webp");
  assert.equal(auraPathForRating(500), "aura/0_2_.webp");
  assert.equal(auraPathForRating(1000), "aura/0_3_.webp");
  assert.equal(auraPathForRating(5000), "aura/0_4_.webp");
  assert.equal(auraPathForRating(10000), "aura/0_5_.webp");
});


test("browser client keeps project-owned object layers separate from original Galaxy character graphics", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const client = fs.readFileSync(path.join(__dirname, "../public/game.js"), "utf8");
  assert.doesNotMatch(client, /object\.appearance\?\.renderLayers/);
  assert.match(client, /spriteAssets\.drawLayers\(context, layers, object, phase\)/);
  assert.match(client, /spriteAssets\.drawGalaxyVisual/);
  assert.match(client, /object\.galaxyVisual/);
  assert.match(client, /original\.yw1/);
  assert.match(client, /original\.i/);
  assert.match(client, /original\.l/);
  assert.match(client, /original/);
});


test("recovery input follows the inspected Galaxy login XML constraints", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
  assert.match(html, /id="recoveryCode" type="password" minlength="8" maxlength="10"/);
  assert.doesNotMatch(html, /id="recoveryCode"[^>]*maxlength="11"/);
});


test("Galaxy hb production proxy accepts manifest and DEX-derived paths only", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  assert.ok(server.includes('const GALAXY_HB_ASSETS = new Set(GALAXY_ASSET_PATHS.filter(assetPath => assetPath.startsWith("hb/")))'));
  assert.ok(server.includes('app.get("/api/assets/galaxy/hb/:filename"'));
  assert.ok(server.includes('const dexDerivedPath = /^(?:b\\d+|\\d+)_$/.test(stem)'));
  assert.ok(server.includes('if (!GALAXY_HB_ASSETS.has(localAssetPath) && !dexDerivedPath) return res.sendStatus(404)'));
  assert.ok(server.includes('https://galaxy.mobstudio.ru/server_pics/hb/'));
  const { SpriteAssetRegistry } = require("../public/world-engine.js");
  const registry = new SpriteAssetRegistry();
  assert.equal(registry.isKnownPath("hb/b123_.webp"), true);
  assert.equal(registry.isKnownPath("hb/123_.webp"), true);
  assert.equal(registry.isKnownPath("hb/../../secret.webp"), false);
  assert.ok(server.includes('filename.endsWith(".png") ? filename.slice(0, -4) + ".webp" : filename'));
  assert.ok(server.includes('const GALAXY_AURA_ASSETS = new Set(GALAXY_ASSET_PATHS.filter(assetPath => assetPath.startsWith("aura/")))'));
  assert.ok(server.includes('app.get("/api/assets/galaxy/aura/:filename"'));
  assert.ok(server.includes('https://galaxy.mobstudio.ru/server_pics/aura/'));
  assert.ok(server.includes('const GALAXY_RATING_ASSETS = new Set(GALAXY_ASSET_PATHS.filter(assetPath => assetPath.startsWith("rating/")))'));
  assert.ok(server.includes('app.get("/api/assets/galaxy/rating/:filename"'));
  assert.ok(server.includes('https://galaxy.mobstudio.ru/server_pics/rating/'));
});


test("yw1.g graphic block follows signed count and five-token stride from DEX", () => {
  const decoded = decodeYw1GraphicBlock([
    "header", "nickname", "17", "9", "-3",
    "+2", "10", "20", "30", "reserved-1",
    "54", "4", "5", "6", "reserved-2",
    "53", "7", "8", "9", "reserved-3",
    "tail"
  ]);
  assert.deepEqual(decoded.header, {
    h: "header", constructorString: "nickname", characterId: 17,
    validatedInteger: 9, signedRecordCount: -3
  });
  assert.equal(decoded.records[0].sourceMethod, "yw1.d");
  assert.equal(decoded.records[0].resourcePath, "hb/b0_");
  assert.deepEqual(decoded.records[0].pl0, { path: "hb/b0_", a: 10, b: 20, c: 30 });
  assert.equal(decoded.records[0].plusPrefix, true);
  assert.equal(decoded.records[0].extraToken, "reserved-1");
  assert.equal(decoded.records[1].sourceMethod, "yw1.f");
  assert.equal(decoded.records[1].resourcePath, "hb/1_");
  assert.deepEqual(decoded.records[1].pl0, { path: "hb/1_", a: -4, b: 5, c: 6 });
  assert.equal(decoded.records[2].sourceMethod, "unresolved");
  assert.equal(decoded.records[2].opaque, true);
  assert.equal(decodeYw1GraphicRecord("@", ["opaque-a", "opaque-b", "opaque-c"]).opaque, true);
  assert.deepEqual(decoded.tailTokens, ["tail"]);
  assert.equal(decoded.complete, false);
});

test("yw1.g positive record count skips the graphic block as in the original branch", () => {
  const decoded = decodeYw1GraphicBlock("header nickname 17 9 3 trailing tokens");
  assert.equal(decoded.records.length, 0);
  assert.deepEqual(decoded.tailTokens, ["trailing", "tokens"]);
});

test("yw1 graphic decoder rejects truncated blocks and invalid pl0 integers", () => {
  assert.throws(() => decodeYw1GraphicBlock("h n 1 0 -1 2 3"), /truncated/);
  assert.throws(() => decodeYw1GraphicRecord(2, ["1", "bad", "3"]), /Invalid Galaxy integer/);
});


test("xw1 descriptor parser rejects incomplete original descriptor records", () => {
  const { parseGalaxyVisualDescriptor } = require("../public/world-engine.js");
  assert.deepEqual(parseGalaxyVisualDescriptor(99, "1"), { kind: "none", rating: 99, images: [] });
  assert.equal(parseGalaxyVisualDescriptor(100, "1").images.length, 0);
  assert.throws(() => parseGalaxyVisualDescriptor(100, "1;hb"), /Incomplete xw1 image descriptor/);
  assert.throws(() => parseGalaxyVisualDescriptor(100, "2;1;0"), /Incomplete xw1 animation descriptor/);
});

test("xw1 descriptor parser applies the DEX negative-rating clamp", () => {
  const { parseGalaxyVisualDescriptor } = require("../public/world-engine.js");
  assert.deepEqual(parseGalaxyVisualDescriptor(-99, ""), {
    kind: "none", rating: -99, images: []
  });
  assert.deepEqual(parseGalaxyVisualDescriptor(-100, ""), {
    kind: "none", rating: -100, images: []
  });
  assert.deepEqual(parseGalaxyVisualDescriptor(-101, ""), { kind: "none", rating: -101, images: [] });
});

test("i41 destination rectangle follows original anchor bits and inverted Y", () => {
  const { calculateI41DestinationRect } = require("../public/world-engine.js");
  assert.deepEqual(calculateI41DestinationRect(100, 80, 20, 30, 0), {
    x: 20, y: -30, width: 100, height: 80, right: 120, bottom: 50
  });
  assert.deepEqual(calculateI41DestinationRect(100, 80, 20, 30, 33), {
    x: -30, y: -110, width: 100, height: 80, right: 70, bottom: -30
  });
  assert.deepEqual(calculateI41DestinationRect(100, 80, 20, 30, 10, 2), {
    x: -160, y: -140, width: 200, height: 160, right: 40, bottom: 20
  });
  assert.equal(calculateI41DestinationRect(0, 80, 20, 30, 0), null);
});

test("e6 timeline uses e6.o durations and e6.p frame order", () => {
  const { GalaxyE6Timeline } = require("../public/world-engine.js");
  const looping = new GalaxyE6Timeline({ e6R: 2, e6O: [100, 100, 100], e6P: [0, 1, 2] });
  assert.equal(looping.start(0), 0);
  assert.equal(looping.advance(100), 0);
  assert.equal(looping.advance(101), 1);
  assert.equal(looping.advance(202), 2);
  assert.equal(looping.advance(303), 0);

  const oneShot = new GalaxyE6Timeline({ e6R: 1, e6O: [100, 100, 100], e6P: [0, 1, 2] });
  assert.equal(oneShot.start(0), 0);
  assert.equal(oneShot.advance(101), 1);
  assert.equal(oneShot.advance(202), 2);
  assert.equal(oneShot.advance(303), -1);
  assert.equal(oneShot.s, 2);
});

test("xw1 animation descriptor maps e6.o durations and e6.p frame order", () => {
  const { parseGalaxyVisualDescriptor } = require("../public/world-engine.js");
  const parsed = parseGalaxyVisualDescriptor(100, "2;7;1;hb/100408;1;2;33;100;opaque-a;opaque-b;opaque-c;0");
  assert.equal(parsed.kind, "animation");
  assert.equal(parsed.e6R, 7);
  assert.equal(parsed.frameCount, 1);
  assert.deepEqual(parsed.frames[0], {
    resourcePath: "hb/100408_",
    assetPath: "hb/100408_.webp",
    auxiliary: false,
    x: 2,
    y: 4,
    flags: 33
  });
  assert.deepEqual(parsed.e6O, [100]);
  assert.deepEqual(parsed.e6P, [0]);
  assert.deepEqual(parsed.opaqueAnimationMetadata, ["opaque-a", "opaque-b", "opaque-c"]);
  assert.deepEqual(parsed.durations, [100]);
  assert.deepEqual(parsed.frameOrder, [0]);

  const withAuxiliary = parseGalaxyVisualDescriptor(100, "2;7;1;-hb/100408;1;2;33;100;opaque-a;opaque-b;opaque-c;0");
  assert.equal(withAuxiliary.frames.length, 0);
  assert.equal(withAuxiliary.auxiliaryImages[0].auxiliary, true);
  assert.equal(withAuxiliary.auxiliaryImages[0].assetPath, "hb/100408_.webp");
});

test("xw1 descriptor parser resolves only inspected aura paths", () => {
  const { parseGalaxyVisualDescriptor } = require("../public/world-engine.js");
  assert.deepEqual(parseGalaxyVisualDescriptor(100, ""), {
    kind: "aura", rating: 100,
    image: { assetPath: "aura/0_1_.webp", x: 0, y: 0, flags: 33 }
  });
  assert.deepEqual(parseGalaxyVisualDescriptor(10000, "3"), {
    kind: "aura", rating: 10000,
    image: { assetPath: "aura/0_5_.webp", x: 0, y: 0, flags: 33 }
  });
});


test("generic rf.a record helper preserves pl0 values without guessing SparseArray arguments", () => {
  const record = decodeYw1GraphicRecord("103", ["10", "20", "30"], true);
  assert.equal(record.sourceMethod, "rf.a");
  assert.equal(record.resourcePath, "103");
  assert.equal(record.assembly, "unresolved");
  assert.equal(Object.hasOwn(record, "rfAGroupArguments"), false);
  assert.deepEqual(record.pl0, { path: "103", a: 10, b: 20, c: 30 });
});

test("yw1.j special state builds the exact s/t arrays", () => {
  const { decodeYw1SpecialState } = require("../public/world-engine.js");
  assert.deepEqual(decodeYw1SpecialState(10, 20, 30), {
    sourceMethod: "yw1.j",
    s: [20, 10, 10, 20],
    t: [2, 0, 2, 0],
    v: 30
  });
  assert.deepEqual(decodeYw1SpecialState(-1, -1, -1), {
    sourceMethod: "yw1.j",
    s: [6447871, 16777215, 16777215, 6447871],
    t: [2, 0, 2, 0],
    v: 0
  });
  assert.deepEqual(decodeYw1SpecialState(-1, -1, -1, true), {
    sourceMethod: "yw1.j",
    s: [16711680, 16777215, 16777215, 16711680],
    t: [2, 0, 2, 0],
    v: 0
  });
});

test("yw1.g negative record count skips c/e extras and decodes the -2 k tail", () => {
  const decoded = decodeYw1GraphicBlock("header nickname 17 9 -1 54 4 5 6 reserved 0 -2 end");
  assert.deepEqual(decoded.extraGraphics, []);
  assert.equal(decoded.gz1Groups.length, 1);
  assert.equal(decoded.gz1Groups[0].key, 1);
  assert.equal(decoded.baseFloat, 0);
  assert.equal(decoded.tailParsed, true);
  assert.equal(decoded.complete, true);
  assert.equal(decoded.assemblyError, null);
  assert.deepEqual(decoded.tail, { sourceMethod: "yw1.k", s: [], t: [], v: 0, u: "end_", rawU: "end" });
});


test("yw1.g records assemble into SparseArray-ordered gz1 groups", () => {
  const decoded = decodeYw1GraphicBlock([
    "header", "nickname", "17", "9", "-3",
    "+2", "10", "20", "30", "reserved-1",
    "54", "4", "5", "6", "reserved-2",
    "53", "7", "8", "9", "reserved-3",
    "tail"
  ]);
  assert.deepEqual(decoded.gz1Groups.map(group => group.key), [0, 1]);
  assert.equal(decoded.gz1Groups[0].c, 1);
  assert.deepEqual(decoded.gz1Groups[0].a.map(item => item.path), ["hb/b0_"]);
  assert.deepEqual(decoded.gz1Groups[1].a.map(item => item.path), ["hb/1_"]);
  assert.equal(decoded.unresolvedRecords.length, 1);
  assert.equal(decoded.complete, false);
});

test("xw1 builder accepts a complete negative-count yw1.g block", () => {
  const { buildGalaxyCharacterVisual } = require("../public/world-engine.js");
  const description = "header nickname 17 9 -1 54 4 5 6 reserved 0 -2 end";
  const visual = buildGalaxyCharacterVisual(description, 0, "");
  assert.equal(visual.kind, "character");
  assert.equal(visual.groups.length, 1);
  assert.equal(visual.groups[0].groupId, 0);
  assert.throws(() => buildGalaxyCharacterVisual("header nickname 17 9 -1 @ a b c extra tail", 0, ""), /Incomplete original yw1.g data/);
});


test("xw1 builder adds star and smile overlays only when original p/j/m flags request them", () => {
  const { buildGalaxyCharacterVisual } = require("../public/world-engine.js");
  const description = "header nickname 17 9 -1 54 4 5 6 reserved 0 -2 end";
  const visual = buildGalaxyCharacterVisual(description, 0, "", 1, { p: 80, j: 2, m: 1001 });
  assert.equal(visual.constructorString, "nickname");
  assert.deepEqual(visual.overlays.map(item => item.kind), ["role", "emotion"]);
  assert.equal(visual.overlays[0].image.resourcePath, "file:///android_asset/default_star");
  assert.equal(visual.overlays[0].image.flags, 33);
  assert.equal(visual.overlays[1].image.resourcePath, "file:///android_asset/smiles/smile_01");
  assert.equal(visual.overlays[1].image.assetPath, "smiles/smile_01.webp");
  assert.equal(visual.overlays[1].image.width, 24);
  assert.equal(visual.overlays[1].image.height, 24);
});


test("xw1 uses the yw1 constructor marker unless le0.d1 overrides it", () => {
  const { buildGalaxyCharacterVisual } = require("../public/world-engine.js");
  const star = buildGalaxyCharacterVisual("header +nickname 17 9 -1 54 4 5 6 reserved 0 -2 end", 0, "", 1, { p: 16 });
  const crown = buildGalaxyCharacterVisual("header @nickname 18 9 -1 54 4 5 6 reserved 0 -2 end", 0, "", 1, { p: 16 });
  const override = buildGalaxyCharacterVisual("header +nickname 17 9 -1 54 4 5 6 reserved 0 -2 end", 0, "", 1, { p: 16, j: 1 });
  assert.equal(star.name, "nickname");
  assert.equal(star.nameMarker, 2);
  assert.equal(star.overlays[0].image.resourcePath, "file:///android_asset/default_star");
  assert.equal(crown.name, "nickname");
  assert.equal(crown.nameMarker, 1);
  assert.equal(crown.overlays[0].image.resourcePath, "file:///android_asset/default_crown");
  assert.equal(override.overlays[0].image.resourcePath, "file:///android_asset/default_crown");
});

test("OBJ_STATUS_SET updates either collection and OBJ_DEL_BY_TYPE removes only finalized primary objects", () => {
  const world = new WorldState();
  const adapter = new GalaxyCommandAdapter(world);
  adapter.apply("OBJ_ADD", ["1", "7", "0", "10", "20"]);
  assert.equal(adapter.apply("OBJ_STATUS_SET", ["1", "2", "open", "status"]).ok, true);
  assert.equal(world.auxiliaryObjects.get("1").status, "open status");

  world.setDefinition("object", "8", { id: "8" });
  adapter.apply("OBJ_ADD", ["2", "8", "0", "30", "40"]);
  assert.equal(world.primaryObjects.has("2"), true);
  const removed = adapter.apply("OBJ_DEL_BY_TYPE", ["8"]);
  assert.deepEqual(removed, { ok: true, removed: 1 });
  assert.equal(world.primaryObjects.has("2"), false);
  assert.equal(world.objectDefinitions.has("8"), false);
  assert.equal(world.auxiliaryObjects.has("1"), true);
  assert.equal(adapter.apply("OBJ_DEL", ["1"]).ok, false);
});


test("yw1.d and yw1.f groups use the helper's type-derived SparseArray keys", () => {
  const decoded = decodeYw1GraphicBlock([
    "header", "nickname", "17", "9", "-2",
    "7", "10", "20", "30", "reserved-a",
    "60", "4", "5", "6", "reserved-b",
    "tail"
  ]);
  assert.deepEqual(decoded.gz1Groups.map(group => group.key), [5, 7]);
  assert.deepEqual(decoded.gz1Groups.map(group => group.a[0].path), ["hb/b5_", "hb/7_"]);
});

test("yw1 type 53 and generic record branches remain opaque until their DEX branches are resolved", () => {
  const decoded = decodeYw1GraphicBlock([
    "header", "nickname", "17", "9", "-2",
    "53", "7", "8", "9", "reserved-53",
    "103", "1", "2", "3", "reserved-generic",
    "tail"
  ]);
  assert.equal(decoded.records[0].sourceMethod, "unresolved");
  assert.equal(decoded.records[0].opaque, true);
  assert.equal(decoded.records[1].sourceMethod, "unresolved");
  assert.equal(decoded.records[1].opaque, true);
  assert.equal(decoded.gz1Groups.length, 0);
  assert.equal(decoded.complete, false);
});

test("all 344 original APK asset paths are registered exactly from the checked-in manifest", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/assets/galaxy-10.0.13-manifest.json"), "utf8"));
  const assets = new SpriteAssetRegistry();
  assert.equal(manifest.total, 344);
  assert.deepEqual(manifest.groups, { hb: 186, aura: 5, rating: 20, smiles: 133 });
  assert.equal(manifest.assets.length, 344);
  for (const item of manifest.assets) {
    assert.equal(assets.isKnownPath(item.file), true, "unregistered original path: " + item.file);
  }
});

test("original smile protocol codes map to the exact local APK filenames", () => {
  const assets = new SpriteAssetRegistry();
  assert.equal(assets.smilePathForCode(1000), "smiles/smile_00.webp");
  assert.equal(assets.smilePathForCode(1010), "smiles/smile_10.webp");
  assert.equal(assets.smilePathForCode(1100), "smiles/smile_100.webp");
  assert.equal(assets.smilePathForCode(1132), "smiles/smile_132.webp");
  assert.equal(assets.smilePathForCode(999), null);
  assert.equal(assets.smilePathForCode(1133), null);
  assert.equal(assets.urlForPath("smiles/smile_00.webp"), "/assets/galaxy/smiles/smile_00.webp");
  assert.equal(assets.urlForPath("smiles/smile_00.webp", true), null);
});

test("server exposes an exact local Galaxy asset inventory without claiming missing binaries", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  assert.match(server, /app\.get\("\/api\/assets\/galaxy\/status"/);
  assert.match(server, /registeredPaths: GALAXY_ASSET_PATHS\.length/);
  assert.match(server, /remoteProxyCategories: \["hb", "aura", "rating"\]/);
  assert.match(server, /localOnlyCategories: \["smiles"\]/);
  assert.match(server, /missingFiles: missing\.length/);
});


test("chat rows preserve source appearance data without inventing profile actions", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const game = fs.readFileSync(path.join(__dirname, "../public/game.js"), "utf8");
  const server = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  assert.match(game, /drawCharacterAvatar\(avatar, message\.appearance\)/);
  assert.doesNotMatch(game, /openCharacterProfile\(/, "unverified profile action must stay out");
  assert.doesNotMatch(game, /profileLogout/, "unverified profile/logout action must stay out");
  assert.match(server, /c\.gender,c\.appearance FROM \$\{SCHEMA\}\.chat_messages/);
  assert.match(server, /character_id: character\.id, nickname: character\.nickname, message, gender: character\.gender, appearance: character\.appearance/);
});

test("stored world render layers draw from the original Galaxy asset registry", () => {
  const assets = new SpriteAssetRegistry();
  const image = { naturalWidth: 32, naturalHeight: 48 };
  assets.cache.set("hb/10_.webp", { image, loaded: true, failed: false });
  const calls = [];
  const context = {
    save() { calls.push(["save"]); },
    restore() { calls.push(["restore"]); },
    drawImage(...args) { calls.push(["drawImage", ...args]); },
    translate(...args) { calls.push(["translate", ...args]); },
    rotate(...args) { calls.push(["rotate", ...args]); },
    set globalAlpha(value) { calls.push(["alpha", value]); }
  };
  assets.drawLayers(context, [{ assetId: "10_", x: 12, y: 18, phase: 0 }], { x: 100, y: 200 }, 0);
  const draw = calls.find(call => call[0] === "drawImage");
  assert.ok(draw, "known stored asset layer should be drawn");
  assert.equal(draw[1], image);
  assert.deepEqual(draw.slice(2), [112, 218, 32, 48]);
  assert.equal(calls.filter(call => call[0] === "drawImage").length, 1);
});
