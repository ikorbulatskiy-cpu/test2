import { createHmac } from "node:crypto";

function getRateLimitSecret() {
  const secret = process.env.RATE_LIMIT_SECRET || process.env.DATABASE_URL || "local-development-only";
  if (!secret) throw new Error("RATE_LIMIT_SECRET_or_DATABASE_URL_required");
  return secret;
}

function requestIdentity(req) {
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export function createRateLimitMiddleware({ pool, namespace, limit, windowSeconds }) {
  if (!pool || !namespace || !Number.isInteger(limit) || limit < 1 ||
      !Number.isInteger(windowSeconds) || windowSeconds < 1) {
    throw new TypeError("Invalid rate limiter configuration");
  }

  return async function rateLimit(req, res, next) {
    try {
      const identity = requestIdentity(req);
      const bucketKey = createHmac("sha256", getRateLimitSecret())
        .update(namespace + ":" + identity)
        .digest("hex");
      const result = await pool.query(
        `INSERT INTO api_rate_limits (bucket_key, window_started_at, request_count)
         VALUES ($1, NOW(), 1)
         ON CONFLICT (bucket_key) DO UPDATE SET
           window_started_at = CASE
             WHEN api_rate_limits.window_started_at <= NOW() - ($2 * INTERVAL '1 second')
             THEN NOW() ELSE api_rate_limits.window_started_at END,
           request_count = CASE
             WHEN api_rate_limits.window_started_at <= NOW() - ($2 * INTERVAL '1 second')
             THEN 1 ELSE api_rate_limits.request_count + 1 END
         RETURNING request_count,
           GREATEST(0, CEIL(EXTRACT(EPOCH FROM
             (window_started_at + ($2 * INTERVAL '1 second') - NOW()))))::integer AS retry_after`,
        [bucketKey, windowSeconds]
      );
      const row = result.rows[0];
      res.setHeader("RateLimit-Limit", String(limit));
      res.setHeader("RateLimit-Remaining", String(Math.max(0, limit - row.request_count)));
      if (row.request_count > limit) {
        res.setHeader("Retry-After", String(row.retry_after));
        return res.status(429).json({ error: "rate_limit_exceeded", retry_after: row.retry_after });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
