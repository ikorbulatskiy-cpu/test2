import test from "node:test";
import assert from "node:assert/strict";
import { createSessionToken, hashPassword, hashSessionToken, verifyPassword } from "./account-security.js";

test("passwords are salted and verify only against the correct password", async () => {
  const first = await hashPassword("correct-horse-battery");
  const second = await hashPassword("correct-horse-battery");
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("correct-horse-battery", first), true);
  assert.equal(await verifyPassword("incorrect-password", first), false);
});

test("session tokens are random and stored as one-way hashes", () => {
  const first = createSessionToken();
  const second = createSessionToken();
  assert.notEqual(first, second);
  assert.notEqual(first, hashSessionToken(first));
  assert.equal(hashSessionToken(first).length, 64);
});
