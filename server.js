import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPlatformApi } from "./src/platform-api.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable("x-powered-by");
app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    app: "Galaxy Web",
    stage: "static-client-with-independent-api"
  });
});
app.use("/api/v1", createPlatformApi());
app.use(express.static(path.join(root, "public"), {
  extensions: ["html"],
  index: "index.html"
}));

const port = Number(process.env.PORT || 8080);
app.listen(port, "0.0.0.0", () => {
  console.log("Galaxy Web listening on " + port);
});
