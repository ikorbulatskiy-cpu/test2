import { randomBytes } from "node:crypto";
import { Router } from "express";
import { createSessionToken, hashPassword, hashSessionToken, verifyPassword } from "./account-security.js";
import { createRateLimitMiddleware } from "./rate-limit.js";

const SESSION_COOKIE = "galaxy_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

function cookieValue(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return null;
}

function setSessionCookie(res, token, secure) {
  const flags = ["Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${SESSION_TTL_SECONDS}`];
  if (secure) flags.push("Secure");
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${flags.join("; ")}`);
}

function clearSessionCookie(res, secure) {
  const flags = ["Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) flags.push("Secure");
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; ${flags.join("; ")}`);
}

function validUsername(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_]{3,24}$/.test(value);
}

function validPassword(value) {
  return typeof value === "string" && value.length >= 8 && value.length <= 128;
}

function createRecoveryCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(11);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

function validCharacter(value) {
  return value && typeof value === "object" &&
    typeof value.first_name === "string" && value.first_name.trim().length > 0 && value.first_name.length <= 24 &&
    typeof value.last_name === "string" && value.last_name.trim().length > 0 && value.last_name.length <= 24 &&
    typeof value.gender === "string" && value.gender.trim().length > 0 && value.gender.length <= 24;
}

function publicCharacter(row) {
  return {
    id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    gender: row.gender,
    appearance: row.appearance,
    starting_clothing: row.starting_clothing,
    money: row.money,
    level: row.level,
    experience: row.experience,
    registered_at: row.created_at
  };
}

export function createAccountApi({ pool, secureCookies = process.env.NODE_ENV === "production" } = {}) {
  const router = Router();

  router.use((req, res, next) => {
    if (!pool) return res.status(503).json({ error: "database_unavailable" });
    next();
  });

  async function requireAccount(req, res, next) {
    try {
      const token = cookieValue(req, SESSION_COOKIE);
      if (!token) return res.status(401).json({ error: "authentication_required" });
      const result = await pool.query(
        `SELECT a.id, a.username
         FROM account_sessions s
         JOIN accounts a ON a.id = s.account_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
        [hashSessionToken(token)]
      );
      if (!result.rows[0]) return res.status(401).json({ error: "invalid_session" });
      req.account = result.rows[0];
      req.sessionTokenHash = hashSessionToken(token);
      next();
    } catch (error) {
      next(error);
    }
  }

  const skipInvalid = (limiter, isValid) => (req, res, next) =>
    isValid(req) ? limiter(req, res, next) : next();
  const noRateLimit = (_req, _res, next) => next();
  const limitRecovery = pool ? skipInvalid(createRateLimitMiddleware({ pool, namespace: "recovery-login", limit: 5, windowSeconds: 15 * 60 }),
    (req) => typeof req.body?.recovery_code === "string" && /^[A-Z0-9]{11}$/i.test(req.body.recovery_code.trim())) : noRateLimit;
  const limitCreation = pool ? skipInvalid(createRateLimitMiddleware({ pool, namespace: "quick-create", limit: 5, windowSeconds: 60 * 60 }),
    (req) => typeof req.body?.nickname === "string" && req.body.nickname.trim().length > 0) : noRateLimit;
  const limitAccountCreation = pool ? skipInvalid(createRateLimitMiddleware({ pool, namespace: "account-create", limit: 5, windowSeconds: 60 * 60 }),
    (req) => validUsername(req.body?.username) && validPassword(req.body?.password)) : noRateLimit;
  const limitLogin = pool ? skipInvalid(createRateLimitMiddleware({ pool, namespace: "password-login", limit: 10, windowSeconds: 15 * 60 }),
    (req) => typeof req.body?.username === "string" && typeof req.body?.password === "string") : noRateLimit;

  router.post("/characters/quick-create", limitCreation, async (req, res, next) => {
    const nickname = typeof req.body?.nickname === "string" ? req.body.nickname.trim() : "";
    const gender = req.body?.gender;
    const presetIndex = Number(req.body?.preset_index ?? 0);
    if (!nickname || nickname.length > 24 || Array.from(nickname).some((character) => { const code = character.charCodeAt(0); return code < 32 || code === 127; })) {
      return res.status(400).json({ error: "invalid_nickname" });
    }
    if (!["male", "female"].includes(gender)) {
      return res.status(400).json({ error: "invalid_gender" });
    }
    if (!Number.isInteger(presetIndex) || presetIndex < 0 || presetIndex > 2) {
      return res.status(400).json({ error: "invalid_appearance" });
    }
    const client = await pool.connect();
    try {
      const accountUsername = "char_" + randomBytes(10).toString("hex").slice(0, 19);
      const passwordHash = await hashPassword(randomBytes(32).toString("base64url"));
      const recoveryCode = createRecoveryCode();
      const sessionToken = createSessionToken();
      await client.query("BEGIN");
      const accountResult = await client.query(
        "INSERT INTO accounts (username, password_hash) VALUES ($1, $2) RETURNING id, username",
        [accountUsername, passwordHash]
      );
      const account = accountResult.rows[0];
      const characterResult = await client.query(
        `INSERT INTO characters (account_id, first_name, last_name, gender, appearance, starting_clothing, recovery_code_hash)
         VALUES ($1, $2, '', $3, $4::jsonb, '{}'::jsonb, $5)
         RETURNING id, first_name, last_name, gender, appearance, starting_clothing, money, level, experience, created_at`,
        [account.id, nickname, gender, JSON.stringify({ preset_index: presetIndex }), hashSessionToken(recoveryCode)]
      );
      await client.query(
        "INSERT INTO account_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')",
        [account.id, hashSessionToken(sessionToken)]
      );
      await client.query("COMMIT");
      setSessionCookie(res, sessionToken, secureCookies);
      return res.status(201).json({
        character: publicCharacter(characterResult.rows[0]),
        recovery_code: recoveryCode
      });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      return next(error);
    } finally {
      client.release();
    }
  });

  router.post("/accounts", limitAccountCreation, async (req, res, next) => {
    try {
      const { username, password } = req.body || {};
      if (!validUsername(username)) return res.status(400).json({ error: "invalid_username", requirements: "3-24 letters, digits or underscores" });
      if (!validPassword(password)) return res.status(400).json({ error: "invalid_password", requirements: "8-128 characters" });
      const passwordHash = await hashPassword(password);
      const result = await pool.query(
        "INSERT INTO accounts (username, password_hash) VALUES ($1, $2) RETURNING id, username, created_at",
        [username.toLowerCase(), passwordHash]
      );
      return res.status(201).json({ account: result.rows[0] });
    } catch (error) {
      if (error.code === "23505") return res.status(409).json({ error: "username_taken" });
      next(error);
    }
  });

  router.post("/sessions/recovery", limitRecovery, async (req, res, next) => {
    try {
      const code = typeof req.body?.recovery_code === "string" ? req.body.recovery_code.trim().toUpperCase() : "";
      if (!/^[A-Z0-9]{11}$/.test(code)) return res.status(400).json({ error: "invalid_recovery_code_format" });
      const result = await pool.query(
        "SELECT a.id, a.username, c.id AS character_id FROM characters c JOIN accounts a ON a.id = c.account_id WHERE c.recovery_code_hash = $1",
        [hashSessionToken(code)]
      );
      const account = result.rows[0];
      if (!account) return res.status(401).json({ error: "invalid_recovery_code" });
      const token = createSessionToken();
      await pool.query(
        "INSERT INTO account_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')",
        [account.id, hashSessionToken(token)]
      );
      setSessionCookie(res, token, secureCookies);
      return res.json({ account: { id: account.id, username: account.username }, character_id: account.character_id });
    } catch (error) {
      next(error);
    }
  });

  router.post("/sessions", limitLogin, async (req, res, next) => {
    try {
      const { username, password } = req.body || {};
      if (typeof username !== "string" || typeof password !== "string") {
        return res.status(400).json({ error: "username_and_password_required" });
      }
      const result = await pool.query(
        "SELECT id, username, password_hash FROM accounts WHERE username = $1",
        [username.toLowerCase()]
      );
      const account = result.rows[0];
      if (!account || !(await verifyPassword(password, account.password_hash))) {
        return res.status(401).json({ error: "invalid_credentials" });
      }
      const token = createSessionToken();
      await pool.query(
        "INSERT INTO account_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')",
        [account.id, hashSessionToken(token)]
      );
      setSessionCookie(res, token, secureCookies);
      return res.json({ account: { id: account.id, username: account.username } });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/sessions/current", requireAccount, async (req, res, next) => {
    try {
      await pool.query("DELETE FROM account_sessions WHERE token_hash = $1", [req.sessionTokenHash]);
      clearSessionCookie(res, secureCookies);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.get("/account", requireAccount, async (req, res) => {
    res.json({ account: req.account });
  });

  router.get("/characters", requireAccount, async (req, res, next) => {
    try {
      const result = await pool.query(
        "SELECT id, first_name, last_name, gender, appearance, starting_clothing, money, level, experience, created_at FROM characters WHERE account_id = $1 ORDER BY created_at, id",
        [req.account.id]
      );
      res.json({ characters: result.rows.map(publicCharacter) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/characters", requireAccount, async (req, res, next) => {
    try {
      const input = req.body || {};
      if (!validCharacter(input)) {
        return res.status(400).json({ error: "invalid_character", requirements: "first_name, last_name and gender are required; each name is limited to 24 characters" });
      }
      const appearance = input.appearance && typeof input.appearance === "object" && !Array.isArray(input.appearance) ? input.appearance : {};
      const startingClothing = input.starting_clothing && typeof input.starting_clothing === "object" && !Array.isArray(input.starting_clothing) ? input.starting_clothing : {};
      const recoveryCode = createRecoveryCode();
      const result = await pool.query(
        `INSERT INTO characters (account_id, first_name, last_name, gender, appearance, starting_clothing, recovery_code_hash)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
         RETURNING id, first_name, last_name, gender, appearance, starting_clothing, money, level, experience, created_at`,
        [req.account.id, input.first_name.trim(), input.last_name.trim(), input.gender.trim(), JSON.stringify(appearance), JSON.stringify(startingClothing), hashSessionToken(recoveryCode)]
      );
      res.status(201).json({ character: publicCharacter(result.rows[0]), recovery_code: recoveryCode });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
