import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { fileURLToPath } from "node:url";

const app = express();
const server = createServer(app);
const io = new Server(server);

app.get("/", (req, res) => {
    res.sendFile(fileURLToPath(new URL("./index.html", import.meta.url)));
});

io.on("connection", (socket) => {
    console.log("user connected:", socket.id);

    socket.on("sendMessage", (message) => {
        if (typeof message !== "string" || !message.trim()) {
            return;
        }

        console.log("Message received", message);
        io.emit("receiveMessage", {
            senderId: socket.id,
            content: message.trim()
        });
    })
    socket.on("send", (data) => {
        console.log(socket.id + " " + data.id);
        io.to(data.id).emit("post", {
            id: data.id,
            ip: data.ip
        });
    });

    socket.on("disconnect", () => {
        console.log("Disconnected");
    });
})

server.listen(3000, "127.0.0.1", () => {
    console.log("server is running")
});