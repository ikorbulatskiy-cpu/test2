import { normalizeChatMessage, normalizePosition } from "./validation.js";

const ROOM_LIMIT = 80;
const MOVE_INTERVAL_MS = 60;
const CHAT_INTERVAL_MS = 700;

export function attachGameSockets(io, pool, authenticateToken) {
  const playersByRoom = new Map();
  const lastMoveAt = new Map();
  const lastChatAt = new Map();

  io.use(async (socket, next) => {
    try {
      const account = await authenticateToken(socket.handshake.auth?.token);
      if (!account) return next(new Error("UNAUTHORIZED"));
      socket.data.account = account;
      next();
    } catch {
      next(new Error("AUTH_UNAVAILABLE"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("room:join", async (requestedRoomId, callback = () => {}) => {
      try {
        const roomId = typeof requestedRoomId === "string" ? requestedRoomId : "central-square";
        const roomResult = await pool.query(
          "SELECT id, title, width, height FROM world_rooms WHERE id = $1",
          [roomId]
        );
        const room = roomResult.rows[0];
        if (!room) return callback({ ok: false, error: "ROOM_NOT_FOUND" });

        const members = playersByRoom.get(room.id) ?? new Map();
        if (!members.has(socket.id) && members.size >= ROOM_LIMIT) {
          return callback({ ok: false, error: "ROOM_FULL" });
        }

        for (const joinedRoom of socket.rooms) {
          if (joinedRoom !== socket.id) {
            socket.leave(joinedRoom);
            playersByRoom.get(joinedRoom)?.delete(socket.id);
          }
        }

        await socket.join(room.id);
        const player = {
          accountId: socket.data.account.id,
          nickname: socket.data.account.nickname,
          x: Math.round(room.width / 2),
          y: Math.round(room.height / 2)
        };
        members.set(socket.id, player);
        playersByRoom.set(room.id, members);

        const history = await pool.query(
          "SELECT id, nickname, body, created_at FROM world_chat_messages WHERE room_id = $1 ORDER BY created_at DESC LIMIT 50",
          [room.id]
        );
        callback({
          ok: true,
          room,
          players: [...members.entries()].map(([socketId, state]) => ({ socketId, ...state })),
          messages: history.rows.reverse()
        });
        socket.to(room.id).emit("player:joined", { socketId: socket.id, ...player });
      } catch {
        callback({ ok: false, error: "ROOM_JOIN_FAILED" });
      }
    });

    socket.on("player:move", (position) => {
      const roomId = [...socket.rooms].find((room) => room !== socket.id);
      if (!roomId) return;
      const now = Date.now();
      if (now - (lastMoveAt.get(socket.id) ?? 0) < MOVE_INTERVAL_MS) return;
      lastMoveAt.set(socket.id, now);

      const members = playersByRoom.get(roomId);
      const current = members?.get(socket.id);
      if (!current) return;

      pool.query("SELECT width, height FROM world_rooms WHERE id = $1", [roomId])
        .then(({ rows }) => {
          const bounds = rows[0];
          const next = normalizePosition(position, bounds);
          if (!next) return;
          const dx = next.x - current.x;
          const dy = next.y - current.y;
          if (Math.hypot(dx, dy) > 90) return;
          current.x = next.x;
          current.y = next.y;
          socket.to(roomId).emit("player:moved", { socketId: socket.id, ...next });
        })
        .catch(() => {});
    });

    socket.on("chat:send", async (rawMessage, callback = () => {}) => {
      try {
        const roomId = [...socket.rooms].find((room) => room !== socket.id);
        if (!roomId) return callback({ ok: false, error: "NOT_IN_ROOM" });
        const now = Date.now();
        if (now - (lastChatAt.get(socket.id) ?? 0) < CHAT_INTERVAL_MS) {
          return callback({ ok: false, error: "RATE_LIMITED" });
        }
        const body = normalizeChatMessage(rawMessage);
        if (!body) return callback({ ok: false, error: "INVALID_MESSAGE" });
        lastChatAt.set(socket.id, now);

        const { id, nickname } = socket.data.account;
        const result = await pool.query(
          "INSERT INTO world_chat_messages (room_id, account_id, nickname, body) VALUES ($1, $2, $3, $4) RETURNING id, nickname, body, created_at",
          [roomId, id, nickname, body]
        );
        const message = result.rows[0];
        io.to(roomId).emit("chat:message", message);
        callback({ ok: true, message });
      } catch {
        callback({ ok: false, error: "MESSAGE_FAILED" });
      }
    });

    socket.on("disconnect", () => {
      for (const [roomId, members] of playersByRoom) {
        if (members.delete(socket.id)) {
          socket.to(roomId).emit("player:left", { socketId: socket.id });
          if (members.size === 0) playersByRoom.delete(roomId);
          break;
        }
      }
      lastMoveAt.delete(socket.id);
      lastChatAt.delete(socket.id);
    });
  });
}
