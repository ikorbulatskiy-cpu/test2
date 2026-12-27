import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { createAccountApi } from "./account-api.js";

async function withServer(app, run) {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("account routes fail closed when PostgreSQL is not configured", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAccountApi({ pool: null }));
  await withServer(app, async (base) => {
    const response = await fetch(base + "/api/v1/accounts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "player_1", password: "password123" })
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: "database_unavailable" });
  });
});

test("account registration validates credentials before querying the database", async () => {
  const pool = { query: async () => { throw new Error("database should not be queried"); } };
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAccountApi({ pool }));
  await withServer(app, async (base) => {
    const response = await fetch(base + "/api/v1/accounts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "x", password: "short" })
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "invalid_username");
  });
});


test("recovery-code login accepts ten characters and creates an HttpOnly session", async () => {
  const calls = [];
  const pool = {
    query: async (sql, values) => {
      calls.push({ sql, values });
      if (sql.startsWith("SELECT a.id")) {
        return { rows: [{ id: 7, username: "player_7", character_id: 19 }] };
      }
      return { rows: [], rowCount: 1 };
    }
  };
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAccountApi({ pool, secureCookies: false }));
  await withServer(app, async (base) => {
    const response = await fetch(base + "/api/v1/sessions/recovery", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recovery_code: "ABC234DEFG" })
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).character_id, 19);
    assert.match(response.headers.get("set-cookie"), /HttpOnly/);
    assert.match(response.headers.get("set-cookie"), /SameSite=Lax/);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].values[0].length, 64);
  });
});

test("recovery-code login rejects invalid code lengths before database access", async () => {
  const pool = { query: async () => { throw new Error("database should not be queried"); } };
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAccountApi({ pool }));
  await withServer(app, async (base) => {
    const response = await fetch(base + "/api/v1/sessions/recovery", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recovery_code: "TOO-SHORT" })
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "invalid_recovery_code_format");
  });
});


test("nickname registration creates a character, recovery code and session", async () => {
  const statements = [];
  const client = {
    query: async (sql, values) => {
      statements.push({ sql, values });
      if (sql.includes("INSERT INTO accounts")) return { rows: [{ id: 41, username: "guest_internal" }] };
      if (sql.includes("INSERT INTO characters")) {
        return { rows: [{
          id: 52, first_name: values[1], last_name: "", gender: "unspecified",
          appearance: {}, starting_clothing: {}, money: 0, level: 1, experience: 0,
          created_at: "2026-12-27T00:00:00.000Z"
        }] };
      }
      return { rows: [], rowCount: 1 };
    },
    release: () => {}
  };
  const pool = { connect: async () => client };
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAccountApi({ pool, secureCookies: false }));
  await withServer(app, async (base) => {
    const response = await fetch(base + "/api/v1/characters/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nickname: "Тестовый герой" })
    });
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.character.first_name, "Тестовый герой");
    assert.match(body.recovery_code, /^[A-Z0-9]{10}$/);
    assert.match(response.headers.get("set-cookie"), /HttpOnly/);
    assert.equal(statements[0].sql, "BEGIN");
    assert.match(statements[1].sql, /INSERT INTO accounts/);
    assert.match(statements[2].sql, /INSERT INTO characters/);
    assert.match(statements[3].sql, /INSERT INTO account_sessions/);
    assert.equal(statements[4].sql, "COMMIT");
  });
});

test("nickname registration rejects names longer than 24 characters", async () => {
  const pool = { connect: async () => { throw new Error("database should not be queried"); } };
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAccountApi({ pool }));
  await withServer(app, async (base) => {
    const response = await fetch(base + "/api/v1/characters/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nickname: "x".repeat(25) })
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "invalid_nickname");
  });
});
