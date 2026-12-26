"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");
const http = require("node:http");
const { Pool } = require("pg");
const { Server } = require("socket.io");
const { normalizeGalaxyAppearance } = require("./src/galaxy-appearance");
const { WorldState, WorldObject, GalaxyCommandAdapter, GALAXY_ASSET_PATHS } = require("./public/world-engine");

const PORT = Number(process.env.PORT || 3000);
const DATABASE_URL = process.env.DATABASE_URL;
const SESSION_SECRET = process.env.SESSION_SECRET;
const WORLD_ADMIN_TOKEN = process.env.WORLD_ADMIN_TOKEN || "";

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

// Serve the extracted Galaxy 10.0.13 source resources to the browser client.
// These are the original APK assets, not generated substitutes.
const GALAXY_SOURCE_ROOT = path.join(__dirname, "research", "galaxy-2-unpacked", "apk-contents", "Galaxy-10.0.13");
// Keep the app's established /assets/galaxy/* URLs, but resolve missing files
// from the original Galaxy APK asset tree instead of fabricated placeholders.
app.use("/assets/galaxy", express.static(path.join(GALAXY_SOURCE_ROOT, "assets"), {
  immutable: true,
  maxAge: "1y"
}));
app.use("/assets/galaxy-source", express.static(path.join(GALAXY_SOURCE_ROOT, "assets"), {
  immutable: true,
  maxAge: "1y"
}));
app.use("/assets/galaxy-res", express.static(path.join(GALAXY_SOURCE_ROOT, "res"), {
  immutable: true,
  maxAge: "1y"
}));

const GALAXY_HB_ASSETS = new Set(GALAXY_ASSET_PATHS.filter(assetPath => assetPath.startsWith("hb/")));
const galaxyAssetCache = new Map();

app.get("/api/assets/galaxy/status", (_req, res) => {
  const root = path.join(__dirname, "public", "assets", "galaxy");
  const sourceRoot = path.join(__dirname, "research", "galaxy-2-unpacked", "apk-contents", "Galaxy-10.0.13", "assets");
  const groups = {};
  const missing = [];
  let localFiles = 0;
  let sourceFiles = 0;
  for (const assetPath of GALAXY_ASSET_PATHS) {
    const group = assetPath.includes("/") ? assetPath.slice(0, assetPath.indexOf("/")) : "root";
    groups[group] = groups[group] || { registered: 0, local: 0, source: 0, missing: 0 };
    groups[group].registered += 1;
    const relative = path.join(...assetPath.split("/"));
    const fullPath = path.join(root, relative);
    const sourcePath = path.join(sourceRoot, relative);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      groups[group].local += 1;
      localFiles += 1;
    } else if (fs.existsSync(sourcePath) && fs.statSync(sourcePath).isFile()) {
      groups[group].source += 1;
      sourceFiles += 1;
    } else {
      groups[group].missing += 1;
      missing.push(assetPath);
    }
  }
  res.json({
    manifestAssets: 344,
    registeredPaths: GALAXY_ASSET_PATHS.length,
    localFiles,
    sourceFiles,
    missingFiles: missing.length,
    remoteProxyCategories: ["hb", "aura", "rating"],
    localOnlyCategories: ["smiles"],
    groups,
    missing
  });
});


app.get("/api/assets/galaxy/hb/:filename", async (req, res) => {
  const filename = req.params.filename;
  const stem = filename.replace(/\.(?:png|webp)$/i, "");
  const localAssetPath = "hb/" + stem + ".webp";
  const dexDerivedPath = /^(?:b\d+|\d+)_$/.test(stem);
  if (!GALAXY_HB_ASSETS.has(localAssetPath) && !dexDerivedPath) return res.sendStatus(404);
  const upstreamFilename = stem + ".png";

  if (galaxyAssetCache.has(localAssetPath)) {
    const cached = galaxyAssetCache.get(localAssetPath);
    res.type(cached.contentType).set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800").send(cached.body);
    return;
  }

  try {
    const upstreamUrl = "https://galaxy.mobstudio.ru/server_pics/hb/" + encodeURIComponent(upstreamFilename);
    const upstream = await fetch(upstreamUrl, { signal: AbortSignal.timeout(12000) });
    if (!upstream.ok) return res.sendStatus(upstream.status);
    const contentType = upstream.headers.get("content-type") || "image/png";
    if (!contentType.startsWith("image/")) return res.sendStatus(502);
    const body = Buffer.from(await upstream.arrayBuffer());
    if (!body.length) return res.sendStatus(502);
    galaxyAssetCache.set(localAssetPath, { contentType, body });
    res.type(contentType).set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800").send(body);
  } catch (error) {
    console.error("galaxy_asset_proxy_failed", localAssetPath, error.message);
    res.sendStatus(502);
  }
});

const GALAXY_AURA_ASSETS = new Set(GALAXY_ASSET_PATHS.filter(assetPath => assetPath.startsWith("aura/")));

app.get("/api/assets/galaxy/aura/:filename", async (req, res) => {
  const filename = req.params.filename;
  const localAssetPath = "aura/" + (filename.endsWith(".png") ? filename.slice(0, -4) + ".webp" : filename);
  if (!GALAXY_AURA_ASSETS.has(localAssetPath)) return res.sendStatus(404);

  if (galaxyAssetCache.has(localAssetPath)) {
    const cached = galaxyAssetCache.get(localAssetPath);
    res.type(cached.contentType).set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800").send(cached.body);
    return;
  }

  try {
    const upstreamUrl = "https://galaxy.mobstudio.ru/server_pics/aura/" + encodeURIComponent(filename);
    const upstream = await fetch(upstreamUrl, { signal: AbortSignal.timeout(12000) });
    if (!upstream.ok) return res.sendStatus(upstream.status);
    const contentType = upstream.headers.get("content-type") || "image/png";
    if (!contentType.startsWith("image/")) return res.sendStatus(502);
    const body = Buffer.from(await upstream.arrayBuffer());
    if (!body.length) return res.sendStatus(502);
    galaxyAssetCache.set(localAssetPath, { contentType, body });
    res.type(contentType).set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800").send(body);
  } catch (error) {
    console.error("galaxy_aura_proxy_failed", localAssetPath, error.message);
    res.sendStatus(502);
  }
});

const GALAXY_RATING_ASSETS = new Set(GALAXY_ASSET_PATHS.filter(assetPath => assetPath.startsWith("rating/")));

app.get("/api/assets/galaxy/rating/:filename", async (req, res) => {
  const filename = req.params.filename;
  const localAssetPath = "rating/" + (filename.endsWith(".png") ? filename.slice(0, -4) + ".webp" : filename);
  if (!GALAXY_RATING_ASSETS.has(localAssetPath)) return res.sendStatus(404);

  if (galaxyAssetCache.has(localAssetPath)) {
    const cached = galaxyAssetCache.get(localAssetPath);
    res.type(cached.contentType).set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800").send(cached.body);
    return;
  }

  try {
    const upstreamUrl = "https://galaxy.mobstudio.ru/server_pics/rating/" + encodeURIComponent(filename);
    const upstream = await fetch(upstreamUrl, { signal: AbortSignal.timeout(12000) });
    if (!upstream.ok) return res.sendStatus(upstream.status);
    const contentType = upstream.headers.get("content-type") || "image/png";
    if (!contentType.startsWith("image/")) return res.sendStatus(502);
    const body = Buffer.from(await upstream.arrayBuffer());
    if (!body.length) return res.sendStatus(502);
    galaxyAssetCache.set(localAssetPath, { contentType, body });
    res.type(contentType).set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800").send(body);
  } catch (error) {
    console.error("galaxy_rating_proxy_failed", localAssetPath, error.message);
    res.sendStatus(502);
  }
});

const SCHEMA = "gpt_game";
const ROOM_ID = "starter";
const WORLD = { width: 1800, height: 1100 };
const online = new Map();
const gameWorld = new WorldState();
const galaxyCommands = new GalaxyCommandAdapter(gameWorld);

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
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${SCHEMA}.world_planet_state (
      planet_id VARCHAR(40) PRIMARY KEY,
      weather JSONB,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}
async function loadWorldState() {
  const [definitions, objects, planetState] = await Promise.all([
    pool.query(`SELECT id,definition_kind,payload FROM ${SCHEMA}.world_definitions ORDER BY id`),
    pool.query(`SELECT object_id,collection_kind,type_id,x,y,status,payload FROM ${SCHEMA}.world_objects WHERE planet_id=$1 ORDER BY y,object_id`, [ROOM_ID]),
    pool.query(`SELECT weather FROM ${SCHEMA}.world_planet_state WHERE planet_id=$1`, [ROOM_ID])
  ]);
  gameWorld.loadSnapshot({ definitions: definitions.rows, objects: objects.rows });
  gameWorld.weather = planetState.rows[0]?.weather ?? null;
}
function onlineCharacters() {
  const unique = new Map();
  for (const player of online.values()) unique.set(String(player.id), player);
  return [...unique.values()];
}
function tokenMatches(candidate, expected) {
  if (!candidate || !expected) return false;
  const left = Buffer.from(candidate);
  const right = Buffer.from(expected);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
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
  let appearance;
  try {
    appearance = normalizeGalaxyAppearance(req.body?.appearance);
  } catch (error) {
    return res.status(400).json({ error: "Некорректные данные внешности Galaxy." });
  }
  const recoveryCode = randomRecoveryCode();
  try {
    const result = await pool.query(
      `INSERT INTO ${SCHEMA}.characters (nickname,nickname_key,gender,appearance,recovery_hash)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [nickname, nickname.toLocaleLowerCase("ru"), gender, appearance, hash(recoveryCode)]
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
      weather: gameWorld.weather,
      characters: "loaded_by_socket_presence"
    });
  } catch (error) {
    console.error("world_load_failed", error.message);
    res.status(500).json({ error: "Не удалось загрузить игровой мир." });
  }
});
app.post("/api/internal/world-definition", async (req, res) => {
  if (!WORLD_ADMIN_TOKEN) return res.sendStatus(404);
  const authorization = req.get("authorization") || "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!tokenMatches(supplied, WORLD_ADMIN_TOKEN)) return res.sendStatus(401);
  const id = req.body?.id;
  const definitionKind = req.body?.definitionKind;
  const payload = req.body?.payload;
  if ((typeof id !== "string" && typeof id !== "number") || String(id).trim() === "" ||
      !["group", "object"].includes(definitionKind) || !payload || typeof payload !== "object" || Array.isArray(payload)) {
    return res.status(400).json({ error: "Некорректное определение объекта." });
  }
  try {
    await pool.query(
      `INSERT INTO ${SCHEMA}.world_definitions (id,definition_kind,payload)
       VALUES ($1,$2,$3::jsonb)
       ON CONFLICT (id) DO UPDATE SET definition_kind=EXCLUDED.definition_kind,payload=EXCLUDED.payload,updated_at=NOW()`,
      [String(id),definitionKind,JSON.stringify(payload)]
    );
    gameWorld.setDefinition(definitionKind, String(id), payload);
    io.to(ROOM_ID).emit("world:definition", { id:String(id), definition_kind:definitionKind, payload });
    res.json({ ok: true, id:String(id), definitionKind });
  } catch (error) {
    console.error("world_definition_persist_failed", error.message);
    res.status(500).json({ error: "Не удалось сохранить определение объекта." });
  }
});
app.post("/api/internal/world-command", async (req, res) => {
  if (!WORLD_ADMIN_TOKEN) return res.sendStatus(404);
  const authorization = req.get("authorization") || "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!tokenMatches(supplied, WORLD_ADMIN_TOKEN)) return res.sendStatus(401);
  const command = typeof req.body?.command === "string" ? req.body.command : "";
  const fields = Array.isArray(req.body?.fields) ? req.body.fields.map(String) : [];
  const allowed = new Set(["OBJ_ADD", "OBJ_DEL", "OBJ_MOVE", "OBJ_POS_SET", "WEATHER"]);
  if (!allowed.has(command)) return res.status(400).json({ error: "Команда не поддерживается или её формат ещё не подтверждён." });
  const result = galaxyCommands.apply(command, fields);
  if (!result.ok) return res.status(400).json({ error: result.reason || "Команда не применена." });
  try {
    if (command === "OBJ_ADD") {
      const object = result.object;
      const collection = gameWorld.primaryObjects.has(object.id) ? "primary" : "auxiliary";
      await pool.query(
        `INSERT INTO ${SCHEMA}.world_objects (planet_id,object_id,collection_kind,type_id,x,y,payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)
         ON CONFLICT (planet_id,object_id) DO UPDATE SET collection_kind=EXCLUDED.collection_kind,type_id=EXCLUDED.type_id,x=EXCLUDED.x,y=EXCLUDED.y,payload=EXCLUDED.payload,updated_at=NOW()`,
        [ROOM_ID,object.id,collection,object.typeId,object.x,object.y,JSON.stringify(object.raw || {})]
      );
    } else if (command === "OBJ_DEL") {
      await pool.query(`DELETE FROM ${SCHEMA}.world_objects WHERE planet_id=$1 AND object_id=$2`, [ROOM_ID,fields[0]]);
    } else if (command === "OBJ_MOVE" || command === "OBJ_POS_SET") {
      const id = command === "OBJ_MOVE" ? fields[0] : fields[2];
      const x = command === "OBJ_MOVE" ? Number(fields[1]) : Number(fields[0]);
      const y = command === "OBJ_MOVE" ? Number(fields[2]) : Number(fields[1]);
      if (gameWorld.characters.has(String(id))) {
        await pool.query(`UPDATE ${SCHEMA}.characters SET x=$1,y=$2,updated_at=NOW() WHERE id=$3`, [x,y,id]);
        for (const player of online.values()) {
          if (String(player.id) === String(id)) { player.x=x; player.y=y; }
        }
      } else {
        const motion = command === "OBJ_MOVE" ? { jumpHeight:Number(fields[3]) || 0, jumpTime:Number(fields[4]) || 0 } : null;
        await pool.query(
          `UPDATE ${SCHEMA}.world_objects SET x=$1,y=$2,payload=payload || $3::jsonb,updated_at=NOW() WHERE planet_id=$4 AND object_id=$5`,
          [x,y,JSON.stringify(motion ? { motion } : {}),ROOM_ID,id]
        );
      }
    } else if (command === "WEATHER") {
      await pool.query(
        `INSERT INTO ${SCHEMA}.world_planet_state (planet_id,weather) VALUES ($1,$2::jsonb)
         ON CONFLICT (planet_id) DO UPDATE SET weather=EXCLUDED.weather,updated_at=NOW()`,
        [ROOM_ID,JSON.stringify(Number(fields[0]))]
      );
    }
    io.to(ROOM_ID).emit("world:command", { command, fields });
    res.json({ ok: true, revision: gameWorld.revision });
  } catch (error) {
    console.error("world_command_persist_failed", error.message);
    await loadWorldState().catch(reloadError => console.error("world_state_reload_failed", reloadError.message));
    res.status(500).json({ error: "Не удалось сохранить изменение мира." });
  }
});
app.get("/api/chat/:planet", async (req, res) => {
  const planet = req.params.planet;
  if (planet !== ROOM_ID) return res.status(404).json({ error: "Планета не найдена." });
  try {
    const result = await pool.query(
      `SELECT m.id,m.character_id,m.nickname,m.message,m.created_at,c.gender,c.appearance FROM ${SCHEMA}.chat_messages m JOIN ${SCHEMA}.characters c ON c.id=m.character_id WHERE m.planet=$1 ORDER BY m.id DESC LIMIT 50`,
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
    const alreadyOnline = onlineCharacters().some(player => String(player.id) === String(character.id));
    online.set(socket.id, { ...character, socketId: socket.id });
    gameWorld.characters.set(String(character.id), new WorldObject({ id: character.id, x: character.x, y: character.y, raw: { nickname: character.nickname } }));
    socket.emit("world:init", { world: WORLD, planet: ROOM_ID, players: onlineCharacters() });
    if (!alreadyOnline) socket.to(ROOM_ID).emit("player:joined", character);
    io.to(ROOM_ID).emit("world:online", onlineCharacters().length);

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
      const worldCharacter = gameWorld.characters.get(String(current.id));
      if (worldCharacter) { worldCharacter.x = current.x; worldCharacter.y = current.y; }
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
          id: saved.rows[0].id, character_id: character.id, nickname: character.nickname, gender: character.gender, message, appearance: character.appearance,
          createdAt: saved.rows[0].created_at
        });
      } catch (error) { socket.emit("chat:error", { message: "Сообщение не отправлено." }); }
    });
    socket.on("disconnect", () => {
      const finalPosition = online.get(socket.id);
      online.delete(socket.id);
      const characterStillOnline = finalPosition && [...online.values()].some(player => String(player.id) === String(finalPosition.id));
      if (finalPosition && !characterStillOnline) {
        gameWorld.characters.delete(String(finalPosition.id));
      }
      if (finalPosition) {
        pool.query(`UPDATE ${SCHEMA}.characters SET x=$1,y=$2,updated_at=NOW() WHERE id=$3`, [finalPosition.x,finalPosition.y,finalPosition.id]).catch(() => {});
      }
      if (finalPosition && !characterStillOnline) socket.to(ROOM_ID).emit("player:left", { id: character.id });
      io.to(ROOM_ID).emit("world:online", onlineCharacters().length);
    });
  } catch (error) {
    console.error("socket_init_failed", error.message);
    socket.disconnect(true);
  }
});

migrate().then(loadWorldState).then(() => {
  server.listen(PORT, "0.0.0.0", () => console.log(`GPT game server listening on ${PORT}`));
}).catch(error => {
  console.error("Database migration failed:", error);
  process.exit(1);
});

process.on("SIGTERM", async () => {
  server.close();
  await pool.end();
});
