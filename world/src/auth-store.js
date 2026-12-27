import { createRecoveryCode, createSessionToken, hashRecoveryCode, sha256, verifyRecoveryCode } from "./auth.js";
import { normalizeNickname } from "./validation.js";

const SESSION_DAYS = 30;

export function createAuthStore(pool) {
  async function createAccount(rawNickname) {
    const nickname = normalizeNickname(rawNickname);
    if (!nickname) {
      const error = new Error("INVALID_NICKNAME");
      error.code = "INVALID_NICKNAME";
      throw error;
    }

    const recoveryCode = createRecoveryCode();
    const normalizedCode = recoveryCode.replaceAll("-", "").toUpperCase();
    const recoveryHash = await hashRecoveryCode(recoveryCode);
    const recoveryLookup = sha256(normalizedCode);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const accountResult = await client.query(
        "INSERT INTO world_accounts (nickname, recovery_hash, recovery_lookup) VALUES ($1, $2, $3) RETURNING id, nickname",
        [nickname, recoveryHash, recoveryLookup]
      );
      const account = accountResult.rows[0];
      await client.query(
        "INSERT INTO world_characters (account_id, display_name) VALUES ($1, $2)",
        [account.id, nickname]
      );
      const token = createSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
      await client.query(
        "INSERT INTO world_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, $3)",
        [account.id, sha256(token), expiresAt]
      );
      await client.query("COMMIT");
      return { account, recoveryCode, token, expiresAt };
    } catch (error) {
      await client.query("ROLLBACK");
      if (error.code === "23505") {
        const conflict = new Error("NICKNAME_TAKEN");
        conflict.code = "NICKNAME_TAKEN";
        throw conflict;
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async function createSession(rawCode) {
    if (typeof rawCode !== "string") return null;
    const candidate = rawCode.trim().replaceAll("-", "").toUpperCase();
    if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{20}$/.test(candidate)) return null;

    const { rows } = await pool.query(
      "SELECT id, nickname, recovery_hash FROM world_accounts WHERE recovery_lookup = $1",
      [sha256(candidate)]
    );
    const account = rows[0];
    if (!account || !(await verifyRecoveryCode(candidate, account.recovery_hash))) return null;

    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await pool.query(
      "INSERT INTO world_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, $3)",
      [account.id, sha256(token), expiresAt]
    );
    return { token, account: { id: account.id, nickname: account.nickname }, expiresAt };
  }

  async function authenticateToken(token) {
    if (typeof token !== "string" || token.length < 32) return null;
    const { rows } = await pool.query(
      "SELECT a.id, a.nickname FROM world_sessions s JOIN world_accounts a ON a.id = s.account_id WHERE s.token_hash = $1 AND s.expires_at > NOW()",
      [sha256(token)]
    );
    return rows[0] ?? null;
  }

  return { createAccount, createSession, authenticateToken };
}
