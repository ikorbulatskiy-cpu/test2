import test from "node:test";
import assert from "node:assert/strict";
import { normalizeChatMessage, normalizeNickname, normalizePosition } from "../src/validation.js";

test("nickname validation trims and normalizes safe names", () => {
  assert.equal(normalizeNickname("  Игрок  "), "Игрок");
  assert.equal(normalizeNickname("x"), null);
  assert.equal(normalizeNickname("<script>"), null);
});

test("chat validation rejects empty and oversized messages", () => {
  assert.equal(normalizeChatMessage("  привет  "), "привет");
  assert.equal(normalizeChatMessage("  "), null);
  assert.equal(normalizeChatMessage("x".repeat(501)), null);
});

test("movement is bounded by the room dimensions", () => {
  assert.deepEqual(
    normalizePosition({ x: -40, y: 1200 }, { width: 800, height: 600 }),
    { x: 0, y: 600 }
  );
  assert.equal(normalizePosition({ x: Number.NaN, y: 1 }, { width: 800, height: 600 }), null);
});
