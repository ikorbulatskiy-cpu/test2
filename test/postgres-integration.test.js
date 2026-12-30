import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { createApp } from "../server.js";

const { Pool } = pg;

test("PostgreSQL end-to-end: create character, join room, move, chat and logout", {
  skip: !process.env.DATABASE_URL
}, async () => {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined
  });
  const app = createApp({ pool });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}/api/v1`;
  let cookie;
  let characterId;

  async function request(path, options = {}) {
    const response = await fetch(base + path, {
      ...options,
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(options.body ? { "content-type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });
    const data = response.status === 204 ? null : await response.json();
    return { response, data };
  }

  try {
    const health = await fetch(`http://127.0.0.1:${address.port}/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).databaseConfigured, true);

    const created = await request("/characters/quick-create", {
      method: "POST",
      body: JSON.stringify({
        nickname: "CI-" + Date.now().toString(36),
        gender: "female",
        preset_index: 1
      })
    });
    assert.equal(created.response.status, 201);
    assert.match(created.data.recovery_code, /^[A-Z0-9]{11}$/);
    characterId = created.data.character.id;
    assert.ok(characterId);

    cookie = created.response.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie, "registration must set an HTTP-only session cookie");

    const joined = await request("/rooms/main/join", {
      method: "POST",
      body: JSON.stringify({ character_id: characterId })
    });
    assert.equal(joined.response.status, 200);

    const moved = await request(`/rooms/main/move`, {
      method: "POST",
      body: JSON.stringify({ character_id: characterId, x: 125, y: 240 })
    });
    assert.equal(moved.response.status, 200);
    assert.equal(moved.data.player.x, 125);
    assert.equal(moved.data.player.y, 240);

    const sent = await request("/rooms/main/messages", {
      method: "POST",
      body: JSON.stringify({ character_id: characterId, body: "PostgreSQL integration test" })
    });
    assert.equal(sent.response.status, 201);

    const state = await request(`/rooms/main/state?character_id=${characterId}&after=0`);
    assert.equal(state.response.status, 200);
    assert.equal(state.data.players.length, 1);
    assert.equal(state.data.players[0].x, 125);
    assert.ok(state.data.messages.some((message) => message.body === "PostgreSQL integration test"));

    const loggedOut = await request("/sessions/current", { method: "DELETE" });
    assert.equal(loggedOut.response.status, 204);
    cookie = null;

    const rejected = await request(`/rooms/main/state?character_id=${characterId}`);
    assert.equal(rejected.response.status, 401);
  } finally {
    if (characterId) {
      await pool.query(
        "DELETE FROM accounts WHERE id = (SELECT account_id FROM characters WHERE id = $1)",
        [characterId]
      ).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});
