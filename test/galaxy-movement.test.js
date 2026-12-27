import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceJump,
  createJump,
  decodeObjectMove,
  decodeObjectPositionSet,
  decodeObjectSpeedSet
} from "../src/galaxy-movement.js";

test("obj_pos_set doubles the original x and y coordinates", () => {
  assert.deepEqual(decodeObjectPositionSet(["17", "24", "31"]), {
    id: 17,
    coordX: 48,
    coordY: 62
  });
});

test("obj_speed_set decodes doubled coordinates and uses straight interpolation", () => {
  const jump = decodeObjectSpeedSet(["8", "10.5", "20", "30", "40.5", "500"]);
  assert.equal(jump.id, 8);
  assert.equal(jump.offsetX, -39);
  assert.equal(jump.offsetY, -41);
  assert.equal(jump.parabola, false);
  assert.equal(jump.totalTime, 500);
});

test("obj_move uses the original default duration and derives maxY when it is -1", () => {
  const jump = decodeObjectMove(["9", "130", "80", "-1", "-1"], {
    coordX: 100,
    coordY: 120
  });
  assert.equal(jump.id, 9);
  assert.equal(jump.offsetX, -160);
  assert.equal(jump.offsetY, -40);
  assert.equal(jump.maxOffsetY, 15);
  assert.equal(jump.totalTime, 600);
  assert.equal(jump.parabola, true);
});

test("straight movement reduces x and y offsets to zero over the supplied duration", () => {
  let jump = createJump({
    id: 1,
    oldX: 0,
    oldY: 0,
    x: 100,
    y: 40,
    maxY: 0,
    durationMs: 1000,
    parabola: false,
    now: 0
  });

  jump = advanceJump(jump, 500);
  assert.equal(jump.offsetX, -50);
  assert.equal(jump.offsetY, -20);
  assert.equal(jump.done, false);

  jump = advanceJump(jump, 1000);
  assert.equal(jump.offsetX, 0);
  assert.equal(jump.offsetY, 0);
  assert.equal(jump.done, true);
});

test("parabolic movement rises to maxY at half duration and returns to baseline", () => {
  let jump = createJump({
    id: 2,
    oldX: 0,
    oldY: 0,
    x: 100,
    y: 0,
    maxY: 20,
    durationMs: 1000,
    parabola: true,
    now: 0
  });

  jump = advanceJump(jump, 500);
  assert.equal(jump.offsetY, -20);

  jump = advanceJump(jump, 1000);
  assert.equal(jump.offsetY, 0);
  assert.equal(jump.offsetX, 0);
  assert.equal(jump.done, true);
});

test("zero horizontal displacement is immediately complete, matching the original tick loop", () => {
  const jump = createJump({
    id: 3,
    oldX: 10,
    oldY: 10,
    x: 10,
    y: 40,
    maxY: 20,
    durationMs: 500,
    parabola: true
  });
  assert.equal(jump.done, true);
  assert.equal(jump.offsetY, 0);
});

test("movement duration must be positive", () => {
  assert.throws(() => createJump({
    oldX: 0,
    x: 10,
    durationMs: 0
  }), RangeError);
});
