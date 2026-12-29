import { Server } from "socket.io";
import { authorize } from "../grpc/membership.js";
import { forEachLimited } from "../services/location.service.js";
import { id } from "../validators/location.js";

const roomName = ({ groupId, tripId }) => "location:" + groupId + ":" + tripId;

export function locationSockets(server, { authenticate, access, origin }) {
  const io = new Server(server, {
    path: "/location/socket.io", maxHttpBufferSize: 8192,
    cors: { origin }, allowRequest: (req, done) => done(null, !req.headers.origin || req.headers.origin === origin)
  });
  const channel = io.of("/location");
  channel.use((socket, next) => {
    try {
      socket.data = authenticate(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  function leave(socket) {
    if (socket.data.scope) socket.leave(roomName(socket.data.scope));
    socket.data.scope = null;
    socket.data.attempt = null;
  }

  channel.on("connection", socket => {
    let timer;
    function expire() {
      const remaining = socket.data.expiresAt - Date.now();
      if (remaining <= 0) return socket.disconnect(true);
      timer = setTimeout(expire, Math.min(remaining, 2147483647));
    }
    expire();
    socket.on("disconnect", () => clearTimeout(timer));
    socket.on("location:unsubscribe", () => leave(socket));
    socket.on("location:subscribe", async (data, callback) => {
      const ack = typeof callback === "function" ? callback : () => {};
      if (socket.data.attempt) return ack({ success: false });
      leave(socket);
      const attempt = Symbol();
      socket.data.attempt = attempt;
      try {
        const scope = await authorize(access, id(data?.tripId), socket.data.userId);
        if (!socket.connected || socket.data.attempt !== attempt || socket.data.expiresAt <= Date.now()) return;
        socket.data.scope = scope;
        await socket.join(roomName(scope));
        ack({ success: true });
      } catch {
        ack({ success: false });
      } finally {
        if (socket.data.attempt === attempt) socket.data.attempt = null;
      }
    });
  });

  async function refresh(scope) {
    const room = scope && roomName(scope);
    const sockets = room
      ? Array.from(channel.adapter.rooms.get(room) ?? [], key => channel.sockets.get(key)).filter(Boolean)
      : Array.from(channel.sockets.values());
    await forEachLimited(sockets, async socket => {
      const current = socket.data.scope;
      if (!current) return;
      let decision;
      try {
        decision = await access.check(current.tripId, socket.data.userId);
      } catch {
        // Drop access on a failed membership check as well as on removal.
      }
      if (!socket.connected || socket.data.scope !== current) return;
      if (!decision?.allowed || decision.groupId !== current.groupId || socket.data.expiresAt <= Date.now()) {
        leave(socket);
        socket.emit("location:access-lost");
      } else if (room && room === roomName(current)) {
        socket.emit("location:changed");
      }
    });
  }

  return { io, refresh };
}
