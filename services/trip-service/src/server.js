
import dotenv from "dotenv";
import express from "express";
import app from "./app.js";
import connectDB from "./config/dbConnection.js";
dotenv.config();
const PORT = process.env.PORT || 5003;
const startServer = async () => {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log(`Trip Service running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Failed to start Trip Service:", error.message);
        process.exit(1);
    }
};
startServer();
