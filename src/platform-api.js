import { Router } from "express";

export function createPlatformApi() {
  const router = Router();

  router.get("/status", (_req, res) => {
    res.json({
      ok: true,
      service: "independent-platform-api",
      mode: "first-party",
      mobstudioConnection: false,
      capabilities: {
        accounts: "not_implemented",
        characters: "not_implemented",
        planets: "not_implemented",
        rooms: "not_implemented",
        chat: "not_implemented",
        persistence: "not_implemented"
      }
    });
  });

  return router;
}
