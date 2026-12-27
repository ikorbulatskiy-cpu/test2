import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable("x-powered-by");
app.get("/health", (_req, res) => {
  res.json({ ok: true, app: "Galaxy official web source", stage: "static-client" });
});
app.use(express.static(path.join(root, "public"), {
  extensions: ["html"],
  index: "index.html"
}));

const port = Number(process.env.PORT || 8080);
app.listen(port, "0.0.0.0", () => {
  console.log("Galaxy official web source listening on " + port);
});
