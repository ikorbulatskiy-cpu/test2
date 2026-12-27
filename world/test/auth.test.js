import test from "node:test";
import assert from "node:assert/strict";
import { createRecoveryCode, createSessionToken, hashRecoveryCode, sha256, verifyRecoveryCode } from "../src/auth.js";

test("recovery codes are generated in a readable grouped format", () => {
  const code = createRecoveryCode();
  assert.match(code, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}(?:-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}){3}$/);
});

test("recovery code hashes verify only the matching code", async () => {
  const code = createRecoveryCode();
  const hash = await hashRecoveryCode(code);
  assert.equal(await verifyRecoveryCode(code, hash), true);
  assert.equal(await verifyRecoveryCode(createRecoveryCode(), hash), false);
});

test("session tokens are high-entropy opaque values", () => {
  const first = createSessionToken();
  const second = createSessionToken();
  assert.ok(first.length >= 40);
  assert.notEqual(first, second);
  assert.equal(sha256(first).length, 64);
});
