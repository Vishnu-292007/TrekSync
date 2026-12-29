import { Server } from "socket.io";
import socketAuth from "../middleware/socketAuth.js";
import { registerGroupHandlers } from "./group.socket.js";
import { registerMessageHandlers } from "./message.socket.js";

export function initializeSocket(httpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: process.env.CLIENT_URL || "http://localhost:5173",
            methods: ["GET", "POST"]
        }
    });

    io.use(socketAuth);

    io.on("connection", (socket) => {
        console.log("Socket connected:", socket.id);

        registerGroupHandlers(socket);
        registerMessageHandlers(io, socket);

        let expiryTimer;

        function scheduleExpiry() {
            const remainingTime = socket.data.expiresAt - Date.now();

            if (remainingTime <= 0) {
                socket.disconnect(true);
                return;
            }
            expiryTimer = setTimeout(
                scheduleExpiry,
                Math.min(remainingTime, 2147483647));
        }
        socket.on("disconnect", (reason) => {
            clearTimeout(expiryTimer);
            console.log("Socket disconnected:", socket.id, reason);
        });
        scheduleExpiry();
    });

    return io;
}
