import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimitMiddleware } from "../src/rate-limit.js";

test("database-backed limiter allows requests until the configured limit", async () => {
  process.env.RATE_LIMIT_SECRET = "test-only-rate-limit-secret";
  let count = 0;
  const pool = {
    async query(_sql, values) {
      assert.equal(typeof values[0], "string");
      assert.equal(values[0].length, 64);
      count += 1;
      return { rows: [{ request_count: count, retry_after: 12 }] };
    }
  };
  const middleware = createRateLimitMiddleware({
    pool, namespace: "test", limit: 2, windowSeconds: 60
  });
  const makeResponse = () => ({
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  });
  const request = { ip: "203.0.113.10", socket: { remoteAddress: "127.0.0.1" } };

  let nextCalls = 0;
  const first = makeResponse();
  await middleware(request, first, () => { nextCalls += 1; });
  const second = makeResponse();
  await middleware(request, second, () => { nextCalls += 1; });
  const third = makeResponse();
  await middleware(request, third, () => { nextCalls += 1; });

  assert.equal(nextCalls, 2);
  assert.equal(first.headers["RateLimit-Remaining"], "1");
  assert.equal(second.headers["RateLimit-Remaining"], "0");
  assert.equal(third.statusCode, 429);
  assert.equal(third.headers["Retry-After"], "12");
  assert.equal(third.body.error, "rate_limit_exceeded");
});

test("rate-limit keys are separated by namespace and client identity", async () => {
  process.env.RATE_LIMIT_SECRET = "test-only-rate-limit-secret";
  const keys = [];
  const pool = {
    async query(_sql, values) {
      keys.push(values[0]);
      return { rows: [{ request_count: 1, retry_after: 60 }] };
    }
  };
  const a = createRateLimitMiddleware({ pool, namespace: "login", limit: 5, windowSeconds: 60 });
  const b = createRateLimitMiddleware({ pool, namespace: "signup", limit: 5, windowSeconds: 60 });
  const res = { setHeader() { return this; }, status() { return this; }, json() { return this; } };
  await a({ ip: "203.0.113.10" }, res, () => {});
  await b({ ip: "203.0.113.10" }, res, () => {});
  await a({ ip: "203.0.113.11" }, res, () => {});
  assert.equal(new Set(keys).size, 3);
});
