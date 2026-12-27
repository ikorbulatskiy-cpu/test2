import { Router } from "express";

export function createPlatformApi({ pool } = {}) {
  const router = Router();

  router.get("/status", (_req, res) => {
    const databaseReady = Boolean(pool);
    res.json({
      ok: true,
      service: "independent-platform-api",
      mode: "first-party",
      mobstudioConnection: false,
      databaseConfigured: databaseReady,
      capabilities: {
        accounts: databaseReady ? "implemented" : "database_not_configured",
        sessions: databaseReady ? "implemented" : "database_not_configured",
        characters: databaseReady ? "implemented" : "database_not_configured",
        persistence: databaseReady ? "configured" : "not_configured",
        planets: "not_implemented",
        rooms: "not_implemented",
        chat: "not_implemented"
      }
    });
  });

  return router;
}
