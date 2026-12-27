import express from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { Server as SocketServer } from "socket.io";
import { createAuthStore } from "./src/auth-store.js";
import { attachGameSockets } from "./src/game.js";

const { Pool } = pg;
const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = http.createServer(app);
const io = new SocketServer(server, {
  cors: { origin: process.env.ALLOWED_ORIGIN?.split(",").map((value) => value.trim()).filter(Boolean) ?? false }
});
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000
});
const auth = createAuthStore(pool);

app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: "connected", realtime: true });
  } catch {
    res.status(503).json({ ok: false, database: "unavailable" });
  }
});

app.post("/api/accounts", async (req, res) => {
  try {
    const result = await auth.createAccount(req.body?.nickname);
    const session = await auth.createSession(result.recoveryCode);
    res.status(201).json({
      account: result.account,
      recoveryCode: result.recoveryCode,
      token: session.token,
      expiresAt: session.expiresAt,
      warning: "Save this recovery code now. It is shown only once."
    });
  } catch (error) {
    if (error.code === "INVALID_NICKNAME") return res.status(400).json({ error: error.code });
    if (error.code === "NICKNAME_TAKEN") return res.status(409).json({ error: error.code });
    res.status(503).json({ error: "ACCOUNT_CREATION_UNAVAILABLE" });
  }
});

app.post("/api/sessions", async (req, res) => {
  try {
    const session = await auth.createSession(req.body?.recoveryCode);
    if (!session) return res.status(401).json({ error: "INVALID_RECOVERY_CODE" });
    res.json(session);
  } catch {
    res.status(503).json({ error: "LOGIN_UNAVAILABLE" });
  }
});

app.get("/api/me", async (req, res) => {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;
  try {
    const account = await auth.authenticateToken(token);
    if (!account) return res.status(401).json({ error: "UNAUTHORIZED" });
    const { rows } = await pool.query(
      "SELECT display_name, appearance FROM world_characters WHERE account_id = $1",
      [account.id]
    );
    res.json({ account, character: rows[0] ?? null });
  } catch {
    res.status(503).json({ error: "PROFILE_UNAVAILABLE" });
  }
});

app.use(express.static(path.join(root, "public"), { extensions: ["html"] }));

attachGameSockets(io, pool, auth.authenticateToken);

const port = Number(process.env.PORT || 8080);
server.listen(port, "0.0.0.0", () => {
  console.log(`Independent social world listening on ${port}`);
});

async function shutdown() {
  io.close();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
