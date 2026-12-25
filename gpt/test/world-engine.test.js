"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { AnimationTimeline, WorldObject, WorldState, GalaxyCommandAdapter } = require("../public/world-engine.js");

test("OBJ_ADD applies the researched coordinate transform and separates object collections", () => {
  const world = new WorldState();
  world.groupDefinitions.set("7", { id: "7" });
  const result = new GalaxyCommandAdapter(world).apply("OBJ_ADD", ["12", "7", "0", "30", "40"]);
  assert.equal(result.ok, true);
  assert.equal(world.primaryObjects.get("12").x, 60);
  assert.equal(world.primaryObjects.get("12").y, -80);
  assert.equal(world.auxiliaryObjects.size, 0);
});

test("unknown commands are rejected rather than guessed", () => {
  const result = new GalaxyCommandAdapter(new WorldState()).apply("MAGIC_GIFT", []);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unsupported_or_unverified_command");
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

test("unverified object status and delete-by-type packet layouts are rejected", () => {
  const adapter = new GalaxyCommandAdapter(new WorldState());
  assert.equal(adapter.apply("OBJ_STATUS_SET", ["2", "open"]).reason, "unsupported_or_unverified_command");
  assert.equal(adapter.apply("OBJ_DEL_BY_TYPE", ["3"]).reason, "unsupported_or_unverified_command");
});

test("object movement and deletion update the world", () => {
  const world = new WorldState();
  const adapter = new GalaxyCommandAdapter(world);
  adapter.apply("OBJ_ADD", ["2", "3", "0", "5", "6"]);
  assert.equal(adapter.apply("OBJ_MOVE", ["2", "50", "60", "0", "0"]).ok, true);
  assert.equal(world.auxiliaryObjects.get("2").x, 50);
  assert.equal(adapter.apply("OBJ_DEL", ["2"]).ok, true);
  assert.equal(world.auxiliaryObjects.size, 0);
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
