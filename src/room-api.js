import { Router } from "express";
import { hashSessionToken } from "./account-security.js";
import { createRateLimitMiddleware } from "./rate-limit.js";

const SESSION_COOKIE = "galaxy_session";
const ROOM_ID_PATTERN = /^[a-z0-9_-]{1,32}$/;
const PRESENCE_SECONDS = 45;

function readCookie(req, name) {
  for (const part of (req.headers.cookie || "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return null;
}

export function validateRoomMessage(value) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 500;
}

export function validateRoomPosition(x, y) {
  return Number.isInteger(x) && Number.isInteger(y) &&
    x >= 0 && x <= 1000 && y >= 0 && y <= 600;
}

export function createRoomApi({ pool } = {}) {
  const router = Router();

  router.use(async (req, res, next) => {
    if (!pool) return res.status(503).json({ error: "database_unavailable" });
    try {
      const token = readCookie(req, SESSION_COOKIE);
      if (!token) return res.status(401).json({ error: "authentication_required" });
      const result = await pool.query(
        `SELECT a.id AS account_id
         FROM account_sessions s
         JOIN accounts a ON a.id = s.account_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
        [hashSessionToken(token)]
      );
      if (!result.rows[0]) return res.status(401).json({ error: "invalid_session" });
      req.accountId = result.rows[0].account_id;
      next();
    } catch (error) {
      next(error);
    }
  });

  const noRateLimit = (_req, _res, next) => next();
  const limitState = pool ? createRateLimitMiddleware({ pool, namespace: "room-state", limit: 45, windowSeconds: 60 }) : noRateLimit;
  const limitMove = pool ? createRateLimitMiddleware({ pool, namespace: "room-move", limit: 30, windowSeconds: 60 }) : noRateLimit;

  async function requireRoomId(req, res, next) {
    if (!ROOM_ID_PATTERN.test(req.params.roomId)) {
      return res.status(400).json({ error: "invalid_room_id" });
    }
    const result = await pool.query("SELECT id, name FROM game_rooms WHERE id = $1", [req.params.roomId]);
    if (!result.rows[0]) return res.status(404).json({ error: "room_not_found" });
    req.room = result.rows[0];
    next();
  }

  router.get("/rooms", async (_req, res, next) => {
    try {
      const result = await pool.query(
        "SELECT id, name FROM game_rooms ORDER BY created_at, id"
      );
      res.json({ rooms: result.rows });
    } catch (error) {
      next(error);
    }
  });

  router.post("/rooms/:roomId/join", requireRoomId, async (req, res, next) => {
    try {
      const characterId = Number(req.body?.character_id);
      if (!Number.isSafeInteger(characterId) || characterId <= 0) {
        return res.status(400).json({ error: "invalid_character_id" });
      }
      const owned = await pool.query(
        "SELECT id, first_name, last_name FROM characters WHERE id = $1 AND account_id = $2",
        [characterId, req.accountId]
      );
      if (!owned.rows[0]) return res.status(404).json({ error: "character_not_found" });
      await pool.query(
        `INSERT INTO game_room_members (room_id, character_id, account_id, last_seen_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (room_id, character_id)
         DO UPDATE SET account_id = EXCLUDED.account_id, last_seen_at = NOW()`,
        [req.room.id, characterId, req.accountId]
      );
      res.json({ room: req.room, character: owned.rows[0] });
    } catch (error) {
      next(error);
    }
  });

  router.get("/rooms/:roomId/state", requireRoomId, limitState, async (req, res, next) => {
    try {
      const characterId = Number(req.query.character_id);
      if (!Number.isSafeInteger(characterId) || characterId <= 0) {
        return res.status(400).json({ error: "invalid_character_id" });
      }
      const member = await pool.query(
        "SELECT 1 FROM game_room_members WHERE room_id = $1 AND character_id = $2 AND account_id = $3",
        [req.room.id, characterId, req.accountId]
      );
      if (!member.rowCount) return res.status(403).json({ error: "room_membership_required" });
      await pool.query(
        "UPDATE game_room_members SET last_seen_at = NOW() WHERE room_id = $1 AND character_id = $2",
        [req.room.id, characterId]
      );
      const [players, messages] = await Promise.all([
        pool.query(
          `SELECT m.character_id, c.first_name, c.last_name, m.x, m.y
           FROM game_room_members m
           JOIN characters c ON c.id = m.character_id
           WHERE m.room_id = $1 AND m.last_seen_at > NOW() - ($2 * INTERVAL '1 second')
           ORDER BY m.joined_at, m.character_id`,
          [req.room.id, PRESENCE_SECONDS]
        ),
        pool.query(
          `SELECT gm.id, gm.character_id, c.first_name, c.last_name, gm.body, gm.created_at
           FROM game_room_messages gm
           JOIN characters c ON c.id = gm.character_id
           WHERE gm.room_id = $1 AND gm.id > $2
           ORDER BY gm.id ASC LIMIT 100`,
          [req.room.id, Math.max(0, Number(req.query.after) || 0)]
        )
      ]);
      res.json({ room: req.room, players: players.rows, messages: messages.rows, presence_ttl_seconds: PRESENCE_SECONDS });
    } catch (error) {
      next(error);
    }
  });

  router.post("/rooms/:roomId/move", requireRoomId, limitMove, async (req, res, next) => {
    try {
      const { character_id: characterId, x, y } = req.body || {};
      if (!Number.isSafeInteger(Number(characterId)) || !validateRoomPosition(x, y)) {
        return res.status(400).json({ error: "invalid_position" });
      }
      const result = await pool.query(
        `UPDATE game_room_members
         SET x = $1, y = $2, last_seen_at = NOW()
         WHERE room_id = $3 AND character_id = $4 AND account_id = $5
         RETURNING character_id, x, y`,
        [x, y, req.room.id, Number(characterId), req.accountId]
      );
      if (!result.rowCount) return res.status(403).json({ error: "room_membership_required" });
      res.json({ player: result.rows[0] });
    } catch (error) {
      next(error);
    }
  });

  router.post("/rooms/:roomId/messages", requireRoomId, async (req, res, next) => {
    try {
      const characterId = Number(req.body?.character_id);
      const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
      if (!Number.isSafeInteger(characterId) || characterId <= 0 || !validateRoomMessage(body)) {
        return res.status(400).json({ error: "invalid_message" });
      }
      const member = await pool.query(
        "SELECT 1 FROM game_room_members WHERE room_id = $1 AND character_id = $2 AND account_id = $3",
        [req.room.id, characterId, req.accountId]
      );
      if (!member.rowCount) return res.status(403).json({ error: "room_membership_required" });
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
          [req.room.id, String(characterId)]
        );
        const recent = await client.query(
          "SELECT 1 FROM game_room_messages WHERE room_id = $1 AND character_id = $2 AND created_at > NOW() - INTERVAL '1 second' LIMIT 1",
          [req.room.id, characterId]
        );
        if (recent.rowCount) {
          await client.query("ROLLBACK");
          return res.status(429).json({ error: "message_rate_limited" });
        }
        const inserted = await client.query(
          `INSERT INTO game_room_messages (room_id, character_id, body)
           VALUES ($1, $2, $3)
           RETURNING id, character_id, body, created_at`,
          [req.room.id, characterId, body]
        );
        await client.query("COMMIT");
        res.status(201).json({ message: inserted.rows[0] });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      next(error);
    }
  });

  router.post("/rooms/:roomId/leave", requireRoomId, async (req, res, next) => {
    try {
      const characterId = Number(req.body?.character_id);
      if (!Number.isSafeInteger(characterId) || characterId <= 0) {
        return res.status(400).json({ error: "invalid_character_id" });
      }
      await pool.query(
        "DELETE FROM game_room_members WHERE room_id = $1 AND character_id = $2 AND account_id = $3",
        [req.room.id, characterId, req.accountId]
      );
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
