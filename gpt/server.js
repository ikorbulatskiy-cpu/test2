"use strict";

const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");
const http = require("node:http");
const { Pool } = require("pg");
const { Server } = require("socket.io");

const PORT = Number(process.env.PORT || 3000);
const DATABASE_URL = process.env.DATABASE_URL;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!DATABASE_URL) throw new Error("DATABASE_URL is required. Configure PostgreSQL before starting GPT.");
if (!SESSION_SECRET || SESSION_SECRET.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false },
  max: 10
});
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CORS_ORIGIN?.split(",") || false } });

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

const SCHEMA = "gpt_game";
const ROOM_ID = "starter";
const WORLD = { width: 1800, height: 1100 };
const online = new Map();

function randomRecoveryCode() {
  const alphabet = "23456789abcdefghjkmnpqrstuvwxyz";
  const bytes = crypto.randomBytes(11);
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
}
function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  return body + "." + sig;
}
function verify(token) {
  if (typeof token !== "string") return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest();
  let actual;
  try { actual = Buffer.from(signature, "base64url"); } catch { return null; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return data.exp > Date.now() ? data : null;
  } catch { return null; }
}
function publicCharacter(row) {
  return {
    id: row.id,
    nickname: row.nickname,
    gender: row.gender,
    appearance: row.appearance,
    x: row.x,
    y: row.y,
    planet: row.planet
  };
}
function cleanNickname(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 20) : "";
}
function validAppearance(value) {
  const a = value && typeof value === "object" ? value : {};
  const colors = ["#f1c7a5", "#d99b73", "#a96845", "#75452f"];
  const hair = ["short", "long", "bob"];
  return {
    skin: colors.includes(a.skin) ? a.skin : colors[0],
    hair: hair.includes(a.hair) ? a.hair : "short",
    hairColor: /^#[0-9a-fA-F]{6}$/.test(a.hairColor || "") ? a.hairColor : "#392b35",
    outfit: /^#[0-9a-fA-F]{6}$/.test(a.outfit || "") ? a.outfit : "#547bd8"
  };
}
async function migrate() {
  await pool.query(`CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.characters (
      id BIGSERIAL PRIMARY KEY,
      nickname VARCHAR(20) NOT NULL,
      nickname_key VARCHAR(20) NOT NULL UNIQUE,
      gender VARCHAR(10) NOT NULL CHECK (gender IN ('male','female')),
      appearance JSONB NOT NULL DEFAULT '{}'::jsonb,
      recovery_hash CHAR(64) NOT NULL UNIQUE,
      x INTEGER NOT NULL DEFAULT 900,
      y INTEGER NOT NULL DEFAULT 550,
      planet VARCHAR(40) NOT NULL DEFAULT 'starter',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.chat_messages (
      id BIGSERIAL PRIMARY KEY,
      character_id BIGINT NOT NULL REFERENCES ${SCHEMA}.characters(id) ON DELETE CASCADE,
      nickname VARCHAR(20) NOT NULL,
      planet VARCHAR(40) NOT NULL,
      message VARCHAR(300) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS gpt_chat_planet_created_idx ON ${SCHEMA}.chat_messages (planet, created_at DESC)`);

  // Additive world storage. Payloads retain fields whose original semantics
  // are not yet decoded; no guessed columns are assigned to opaque data.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.world_definitions (
      id TEXT PRIMARY KEY,
      definition_kind VARCHAR(16) NOT NULL CHECK (definition_kind IN ('group','object')),
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.world_objects (
      planet_id VARCHAR(40) NOT NULL,
      object_id TEXT NOT NULL,
      collection_kind VARCHAR(16) NOT NULL CHECK (collection_kind IN ('primary','auxiliary','interior')),
      type_id TEXT,
      x DOUBLE PRECISION NOT NULL DEFAULT 0,
      y DOUBLE PRECISION NOT NULL DEFAULT 0,
      status JSONB,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (planet_id, object_id)
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS gpt_world_objects_planet_depth_idx ON ${SCHEMA}.world_objects (planet_id, y)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS gpt_world_objects_type_idx ON ${SCHEMA}.world_objects (type_id)`);
}
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, app: "GPT", database: "connected", version: "0.1.0" });
  } catch {
    res.status(503).json({ ok: false, app: "GPT", database: "disconnected" });
  }
});
app.post("/api/characters", async (req, res) => {
  const nickname = cleanNickname(req.body?.nickname);
  const gender = req.body?.gender;
  if (nickname.length < 2 || !["male", "female"].includes(gender)) {
    return res.status(400).json({ error: "Укажите имя от 2 до 20 символов и выберите персонажа." });
  }
  const recoveryCode = randomRecoveryCode();
  try {
    const result = await pool.query(
      `INSERT INTO ${SCHEMA}.characters (nickname,nickname_key,gender,appearance,recovery_hash)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [nickname, nickname.toLocaleLowerCase("ru"), gender, validAppearance(req.body.appearance), hash(recoveryCode)]
    );
    const character = publicCharacter(result.rows[0]);
    const token = sign({ id: character.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 });
    res.status(201).json({ character, recoveryCode, token });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Это имя уже занято." });
    console.error("character_create_failed", error.message);
    res.status(500).json({ error: "Не удалось создать персонажа." });
  }
});
app.post("/api/characters/recover", async (req, res) => {
  const code = typeof req.body?.recoveryCode === "string" ? req.body.recoveryCode.trim().toLowerCase() : "";
  if (!/^[23456789abcdefghjkmnpqrstuvwxyz]{11}$/.test(code)) {
    return res.status(400).json({ error: "Проверьте код восстановления." });
  }
  try {
    const result = await pool.query(`SELECT * FROM ${SCHEMA}.characters WHERE recovery_hash=$1`, [hash(code)]);
    if (!result.rowCount) return res.status(404).json({ error: "Персонаж с таким кодом не найден." });
    const character = publicCharacter(result.rows[0]);
    const token = sign({ id: character.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 });
    res.json({ character, token });
  } catch (error) {
    console.error("character_recovery_failed", error.message);
    res.status(500).json({ error: "Не удалось восстановить персонажа." });
  }
});
app.get("/api/world/:planet", async (req, res) => {
  const planet = req.params.planet;
  if (planet !== ROOM_ID) return res.status(404).json({ error: "Планета не найдена." });
  try {
    const [definitions, objects] = await Promise.all([
      pool.query(`SELECT id,definition_kind,payload FROM ${SCHEMA}.world_definitions ORDER BY id`),
      pool.query(`SELECT object_id,collection_kind,type_id,x,y,status,payload FROM ${SCHEMA}.world_objects WHERE planet_id=$1 ORDER BY y,object_id`, [planet])
    ]);
    res.json({
      planet,
      definitions: definitions.rows,
      objects: objects.rows,
      characters: "loaded_by_socket_presence"
    });
  } catch (error) {
    console.error("world_load_failed", error.message);
    res.status(500).json({ error: "Не удалось загрузить игровой мир." });
  }
});
app.get("/api/chat/:planet", async (req, res) => {
  const planet = req.params.planet;
  if (planet !== ROOM_ID) return res.status(404).json({ error: "Планета не найдена." });
  try {
    const result = await pool.query(
      `SELECT id,nickname,message,created_at FROM ${SCHEMA}.chat_messages WHERE planet=$1 ORDER BY id DESC LIMIT 50`,
      [planet]
    );
    res.json({ messages: result.rows.reverse() });
  } catch {
    res.status(500).json({ error: "Не удалось загрузить чат." });
  }
});

io.use((socket, next) => {
  const session = verify(socket.handshake.auth?.token);
  if (!session) return next(new Error("Требуется авторизация."));
  socket.data.characterId = session.id;
  next();
});
io.on("connection", async socket => {
  try {
    const result = await pool.query(`SELECT * FROM ${SCHEMA}.characters WHERE id=$1`, [socket.data.characterId]);
    if (!result.rowCount) return socket.disconnect(true);
    const character = publicCharacter(result.rows[0]);
    socket.data.character = character;
    socket.join(ROOM_ID);
    online.set(socket.id, { ...character, socketId: socket.id });
    socket.emit("world:init", { world: WORLD, planet: ROOM_ID, players: [...online.values()] });
    socket.to(ROOM_ID).emit("player:joined", character);
    io.to(ROOM_ID).emit("world:online", online.size);

    socket.on("player:move", async payload => {
      const current = online.get(socket.id);
      if (!current || !payload) return;
      const x = Number(payload.x), y = Number(payload.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const now = Date.now();
      const elapsed = Math.min(1000, now - (current.lastMoveAt || now));
      const maxDistance = Math.max(12, elapsed * 0.32 + 8);
      const dx = x - current.x, dy = y - current.y;
      const distance = Math.hypot(dx, dy);
      if (distance > maxDistance) return;
      current.x = Math.round(Math.max(24, Math.min(WORLD.width - 24, x)));
      current.y = Math.round(Math.max(80, Math.min(WORLD.height - 24, y)));
      current.lastMoveAt = now;
      socket.to(ROOM_ID).volatile.emit("player:moved", { id: current.id, x: current.x, y: current.y });
      if (!current.lastPersistAt || now - current.lastPersistAt >= 500) {
        current.lastPersistAt = now;
        pool.query(`UPDATE ${SCHEMA}.characters SET x=$1,y=$2,updated_at=NOW() WHERE id=$3`, [current.x,current.y,current.id]).catch(() => {});
      }
    });
    socket.on("chat:send", async payload => {
      const message = typeof payload?.message === "string" ? payload.message.trim().slice(0,300) : "";
      if (!message) return;
      try {
        const saved = await pool.query(
          `INSERT INTO ${SCHEMA}.chat_messages (character_id,nickname,planet,message) VALUES ($1,$2,$3,$4) RETURNING id,created_at`,
          [character.id, character.nickname, ROOM_ID, message]
        );
        io.to(ROOM_ID).emit("chat:message", {
          id: saved.rows[0].id, nickname: character.nickname, message,
          createdAt: saved.rows[0].created_at
        });
      } catch (error) { socket.emit("chat:error", { message: "Сообщение не отправлено." }); }
    });
    socket.on("disconnect", () => {
      const finalPosition = online.get(socket.id);
      online.delete(socket.id);
      if (finalPosition) {
        pool.query(`UPDATE ${SCHEMA}.characters SET x=$1,y=$2,updated_at=NOW() WHERE id=$3`, [finalPosition.x,finalPosition.y,finalPosition.id]).catch(() => {});
      }
      socket.to(ROOM_ID).emit("player:left", { id: character.id });
      io.to(ROOM_ID).emit("world:online", online.size);
    });
  } catch (error) {
    console.error("socket_init_failed", error.message);
    socket.disconnect(true);
  }
});

migrate().then(() => {
  server.listen(PORT, "0.0.0.0", () => console.log(`GPT game server listening on ${PORT}`));
}).catch(error => {
  console.error("Database migration failed:", error);
  process.exit(1);
});

process.on("SIGTERM", async () => {
  server.close();
  await pool.end();
});
