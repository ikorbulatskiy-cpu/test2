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
