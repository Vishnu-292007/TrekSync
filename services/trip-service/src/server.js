
import dotenv from "dotenv";
import { startTripGrpcServer } from "./grpc/server.js";
import { closeGroupClient } from "./grpc/groupClient.js";
import mongoose from "mongoose";
import app from "./app.js";
import connectDB from "./config/dbConnection.js";
dotenv.config();
const PORT = process.env.PORT || 5003;
const startServer = async () => {
    try {
        await connectDB();
        const grpcServer = process.env.TRIP_GRPC_PORT ? await startTripGrpcServer() : null;
        const server = app.listen(PORT, () => {
            console.log(`Trip Service running on port ${PORT}`);
        });
        const shutdown = () => {
            grpcServer?.forceShutdown();
            server.close(async () => {
                closeGroupClient();
                await mongoose.disconnect();
            });
        };
        process.once("SIGTERM", shutdown);
        process.once("SIGINT", shutdown);
    } catch (error) {
        console.error("Failed to start Trip Service:", error.message);
        process.exit(1);
    }
};
startServer();
