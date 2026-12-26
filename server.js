import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(root, "data");
const dataFile = path.join(dataDir, "characters.json");
await mkdir(dataDir, { recursive: true });
let characters = [];
try { characters = JSON.parse(await readFile(dataFile, "utf8")); } catch { await writeFile(dataFile, "[]"); }
let saveQueue = Promise.resolve();
function persist() { saveQueue = saveQueue.then(() => writeFile(dataFile, JSON.stringify(characters, null, 2))); return saveQueue; }
const app = express();
const httpServer = createServer(app);
const allowedOrigins = ["https://ikorbulatskiy-cpu.github.io", "https://galaxy-web-production-c1446ff2.up.railway.app"];
const io = new Server(httpServer, { cors: { origin: allowedOrigins, methods: ["GET", "POST"] } });
app.disable("x-powered-by");
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(root, "public")));
app.get("/health", (_req, res) => res.json({ ok: true, app: "Galaxy Web", stage: "standalone-client" }));

function hashCode(code, salt) { return scryptSync(code, salt, 64).toString("hex"); }
function validCode(candidate, stored) {
  const actual = Buffer.from(hashCode(candidate, stored.salt), "hex");
  const expected = Buffer.from(stored.hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function publicCharacter(c) { return { id:c.id, nickname:c.nickname, gender:c.gender, look:c.look }; }
app.post("/api/characters", async (req, res) => {
  const nickname = String(req.body?.nickname || "").trim().replace(/\s+/g," ");
  const gender = req.body?.gender === "female" ? "female" : "male";
  const look = Math.max(1, Math.min(3, Number(req.body?.look) || 1));
  if (nickname.length < 2 || nickname.length > 20) return res.status(400).json({ error:"Никнейм должен содержать от 2 до 20 символов." });
  if (characters.some(c => c.nickname.toLocaleLowerCase("ru") === nickname.toLocaleLowerCase("ru"))) return res.status(409).json({ error:"Такой никнейм уже занят." });
  let recoveryCode;
  do { recoveryCode = randomBytes(8).toString("base64url").replace(/[-_]/g,"").slice(0,10).toUpperCase(); } while(characters.some(c => validCode(recoveryCode,c.credential)));
  const salt = randomBytes(16).toString("hex");
  const character = { id:randomBytes(12).toString("hex"), nickname, gender, look, credential:{salt,hash:hashCode(recoveryCode,salt)}, createdAt:new Date().toISOString() };
  characters.push(character);
  await persist();
  res.status(201).json({ character:publicCharacter(character), recoveryCode });
});
app.post("/api/login", (req,res) => {
  const code = String(req.body?.recoveryCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(code)) return res.status(400).json({error:"Код должен содержать 10 букв или цифр."});
  const character = characters.find(c => validCode(code,c.credential));
  if (!character) return res.status(401).json({error:"Персонаж с таким кодом не найден."});
  const sessionToken = randomBytes(32).toString("hex"); sessions.set(sessionToken, character.id);\n  res.json({character:publicCharacter(character), sessionToken});
});

const online = new Map();
const history = [];\nconst sessions = new Map();
io.on("connection", socket => {
  let playerId = null;
  socket.on("player:join", data => {
    const character = characters.find(c => c.id === data?.id);
    if (!character) return socket.disconnect(true);
    playerId = character.id;
    const player = {id:character.id,nickname:character.nickname,gender:character.gender,x:50,y:58};
    online.set(playerId,{...player,socketId:socket.id});
    socket.join("main-room");
    socket.emit("room:state",{players:[...online.values()].map(({socketId,...p})=>p),history});
    socket.to("main-room").emit("player:joined",player);
  });
  socket.on("player:move", point => {
    if (!playerId || !online.has(playerId)) return;
    const player=online.get(playerId);
    player.x=Math.max(5,Math.min(95,Number(point?.x)||50));
    player.y=Math.max(18,Math.min(88,Number(point?.y)||58));
    io.to("main-room").emit("player:moved",{id:player.id,nickname:player.nickname,gender:player.gender,x:player.x,y:player.y});
  });
  socket.on("chat:send", text => {
    if (!playerId || !online.has(playerId) || typeof text!=="string") return;
    const clean=text.trim().slice(0,300);
    if (!clean) return;
    const player=online.get(playerId);
    const message={nickname:player.nickname,text:clean,at:new Date().toISOString()};
    history.push(message); if(history.length>60) history.shift();
    io.to("main-room").emit("chat:message",message);
  });
  socket.on("disconnect",()=>{
    if(playerId && online.get(playerId)?.socketId===socket.id){online.delete(playerId);io.to("main-room").emit("player:left",playerId);}
  });
});

const port=Number(process.env.PORT||3000);
httpServer.listen(port,"0.0.0.0",()=>console.log(`Galaxy Web listening on ${port}`));
