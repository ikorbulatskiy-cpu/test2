import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { createPlatformApi } from "./src/platform-api.js";
import { createAccountApi } from "./src/account-api.js";
import { createRoomApi } from "./src/room-api.js";

const { Pool } = pg;
const root = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ pool } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "32kb" }));
  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      app: "Galaxy Web",
      stage: "independent-account-api",
      databaseConfigured: Boolean(pool)
    });
  });
  app.use("/api/v1", createPlatformApi({ pool }));
  app.use("/api/v1", createAccountApi({ pool }));
  app.use("/api/v1", createRoomApi({ pool }));
  app.use((error, _req, res, _next) => {
    console.error("Request failed:", error.message);
    res.status(500).json({ error: "internal_server_error" });
  });
  app.get("/", (_req, res) => {
    res.sendFile(path.join(root, "public", "independent", "index.html"));
  });
  app.use(express.static(path.join(root, "public"), {
    extensions: ["html"],
    index: "index.html"
  }));
  return app;
}

if (process.env.NODE_ENV !== "test") {
  const pool = process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined
      })
    : null;
  const app = createApp({ pool });
  const port = Number(process.env.PORT || 8080);
  const server = app.listen(port, "0.0.0.0", () => {
    console.log("Galaxy Web listening on " + port);
  });
  async function shutdown() {
    server.close();
    if (pool) await pool.end();
  }
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
