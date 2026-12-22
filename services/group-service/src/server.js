import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";
import { startGroupGrpcServer } from "./grpc/server.js";
import { closeUserClient } from "./grpc/userClient.js";

const PORT = Number(process.env.PORT || 3002);

let httpServer;
let grpcServer;

const startServer = async () => {
    try {
        // Validate HTTP port
        if (
            !Number.isInteger(PORT) ||
            PORT < 1 ||
            PORT > 65535
        ) {
            throw new Error("Invalid HTTP server port");
        }

        // Step 1: Connect to MongoDB
        await connectDB();
        console.log("MongoDB connection ready");

        // Step 2: Start secure Group Service gRPC server
        grpcServer = await startGroupGrpcServer();

        // Step 3: Start existing Group Service HTTP server
        httpServer = await new Promise((resolve, reject) => {
            const server = app.listen(PORT);

            server.once("listening", () => {
                resolve(server);
            });

            server.once("error", reject);
        });

        console.log(
            `Group Service HTTP server running on port ${PORT}`
        );

    } catch (error) {
        console.error(
            "Error starting Group Service:",
            error.name,
            error.message
        );

        if (grpcServer) {
            grpcServer.forceShutdown();
        }

        closeUserClient();

        process.exit(1);
    }
};

// Graceful shutdown
const shutdown = () => {
    console.log("Shutting down Group Service...");

    closeUserClient();

    if (grpcServer) {
        grpcServer.tryShutdown((error) => {
            if (error) {
                console.error(
                    "gRPC shutdown error:",
                    error.message
                );
                grpcServer.forceShutdown();
            }
        });
    }

    if (httpServer) {
        httpServer.close();
    }
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

startServer();
