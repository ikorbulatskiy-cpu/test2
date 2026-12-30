import test from "node:test";
import assert from "node:assert/strict";
import { validateRoomMessage, validateRoomPosition } from "../src/room-api.js";

test("room messages accept trimmed text up to 500 characters", () => {
  assert.equal(validateRoomMessage(" hello "), true);
  assert.equal(validateRoomMessage("x".repeat(500)), true);
  assert.equal(validateRoomMessage(""), false);
  assert.equal(validateRoomMessage("   "), false);
  assert.equal(validateRoomMessage("x".repeat(501)), false);
  assert.equal(validateRoomMessage(12), false);
});

test("room positions stay within the server-authoritative room bounds", () => {
  assert.equal(validateRoomPosition(0, 0), true);
  assert.equal(validateRoomPosition(1000, 600), true);
  assert.equal(validateRoomPosition(-1, 10), false);
  assert.equal(validateRoomPosition(10, 601), false);
  assert.equal(validateRoomPosition(1.5, 10), false);
});
