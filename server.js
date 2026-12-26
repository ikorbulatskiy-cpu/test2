import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

app.disable("x-powered-by");
app.use(express.static(path.join(root, "public")));

app.get("/health", (_req, res) => {
  res.json({ ok: true, app: "Galaxy Web", stage: "asset-foundation" });
});

io.on("connection", (socket) => {
  socket.emit("system:status", {
    connected: true,
    message: "Соединение с веб-сервером установлено."
  });
});

const port = Number(process.env.PORT || 3000);
httpServer.listen(port, "0.0.0.0", () => {
  console.log(`Galaxy Web listening on ${port}`);
});
