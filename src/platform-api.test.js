import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { createPlatformApi } from "./platform-api.js";

test("independent platform status is served without a Mobstudio connection", async (t) => {
  const app = express();
  app.use("/api/v1", createPlatformApi());
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/status`);
  assert.equal(response.status, 200);

  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, "independent-platform-api");
  assert.equal(body.mode, "first-party");
  assert.equal(body.mobstudioConnection, false);
  assert.equal(body.capabilities.accounts, "database_not_configured");
  assert.equal(body.capabilities.persistence, "not_implemented");
});
