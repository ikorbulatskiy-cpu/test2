import test from "node:test";
import assert from "node:assert/strict";
import { createAuthStore } from "../src/auth-store.js";

test("account creation atomically stores a character and an authenticated session", async () => {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql.includes("INSERT INTO world_accounts")) {
        return { rows: [{ id: "account-1", nickname: "Tester" }] };
      }
      return { rows: [] };
    },
    release() {}
  };
  const pool = { async connect() { return client; } };
  const result = await createAuthStore(pool).createAccount("Tester");

  assert.equal(result.account.id, "account-1");
  assert.match(result.recoveryCode, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}(-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}){3}$/);
  assert.equal(typeof result.token, "string");
  assert.ok(result.token.length >= 40);
  assert.ok(result.expiresAt instanceof Date);
  assert.ok(calls.some(({ sql }) => sql.includes("INSERT INTO world_characters")));
  assert.ok(calls.some(({ sql }) => sql.includes("INSERT INTO world_sessions")));
  assert.equal(calls.at(-1).sql, "COMMIT");
});

test("invalid nickname is rejected before opening a database connection", async () => {
  let connected = false;
  const pool = { async connect() { connected = true; throw new Error("should not connect"); } };
  await assert.rejects(createAuthStore(pool).createAccount("x"), { code: "INVALID_NICKNAME" });
  assert.equal(connected, false);
});
