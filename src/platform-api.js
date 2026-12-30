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
        rooms: databaseReady ? "implemented" : "database_not_configured",
        presence: databaseReady ? "polling" : "database_not_configured",
        movement: databaseReady ? "implemented" : "database_not_configured",
        chat: databaseReady ? "implemented" : "database_not_configured"
      }
    });
  });

  return router;
}
