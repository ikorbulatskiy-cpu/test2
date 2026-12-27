import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceGalaxyViewAnimation,
  startGalaxyViewAnimation
} from "../src/galaxy-aura-animation.js";

test("type 1 aura animation stops on its final frame", () => {
  const animation = {
    type: 1,
    images: [{ url: "a.webp" }, { url: "b.webp" }],
    sequences: [0, 1],
    times: [100, 200]
  };
  let state = startGalaxyViewAnimation(animation);
  assert.deepEqual(state, {
    frame: 0,
    running: true,
    finished: false,
    firstLoopFinished: false,
    nextDelayMs: 100
  });

  state = advanceGalaxyViewAnimation(animation, state);
  assert.equal(state.frame, 1);
  assert.equal(state.nextDelayMs, 200);

  state = advanceGalaxyViewAnimation(animation, state);
  assert.equal(state.frame, -1);
  assert.equal(state.running, false);
  assert.equal(state.finished, true);
  assert.equal(state.firstLoopFinished, true);
  assert.equal(state.nextDelayMs, null);
});

test("type 2 aura animation loops to frame zero", () => {
  const animation = {
    type: 2,
    images: [{ url: "a.webp" }, { url: "b.webp" }],
    sequences: [0, 1],
    times: [80, 120]
  };
  let state = startGalaxyViewAnimation(animation);
  state = advanceGalaxyViewAnimation(animation, state);
  state = advanceGalaxyViewAnimation(animation, state);

  assert.equal(state.frame, 0);
  assert.equal(state.running, true);
  assert.equal(state.finished, false);
  assert.equal(state.firstLoopFinished, true);
  assert.equal(state.nextDelayMs, 80);
});

test("type 3 aura animation stops on the last sequence frame", () => {
  const animation = {
    type: 3,
    images: [{ url: "a.webp" }, { url: "b.webp" }],
    sequences: [0, 1],
    times: [100, 150]
  };
  let state = startGalaxyViewAnimation(animation);
  state = advanceGalaxyViewAnimation(animation, state);
  state = advanceGalaxyViewAnimation(animation, state);

  assert.equal(state.frame, 1);
  assert.equal(state.running, false);
  assert.equal(state.finished, true);
  assert.equal(state.nextDelayMs, null);
});

test("animation skips null static-frame slots in the sequence", () => {
  const animation = {
    type: 1,
    images: [{ url: "a.webp" }, null, { url: "c.webp" }],
    sequences: [0, 1, 2],
    times: [100, 100, 100]
  };
  let state = startGalaxyViewAnimation(animation);
  state = advanceGalaxyViewAnimation(animation, state);
  assert.equal(state.frame, 2);
});

test("animation requires sequence, frame and timing arrays", () => {
  assert.throws(() => startGalaxyViewAnimation({ type: 1 }), TypeError);
});
