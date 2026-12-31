import mongoose from "mongoose";

export async function transactionReady(connection = mongoose.connection) {
    if (connection.readyState !== 1) return false;
    try {
        const hello = await connection.db.admin().command(
            { hello: 1 }, { timeoutMS: 2500 }
        );
        return hello.isWritablePrimary === true &&
            Boolean(hello.setName || hello.msg === "isdbgrid") &&
            hello.logicalSessionTimeoutMinutes != null;
    } catch {
        return false;
    }
}

const connectDB = async () => {

    const mongoURI = process.env.MONGO_URI;
    if (typeof mongoURI !== "string" || mongoURI.trim() === "") {
        throw new Error("MONGO_URI is missing");
    }

    if (
        !mongoURI.startsWith("mongodb://") &&
        !mongoURI.startsWith("mongodb+srv://")
    ) {
        throw new Error("Invalid MongoDB URI protocol");
    }

    try {
        const connection = await mongoose.connect(mongoURI, {
            serverSelectionTimeoutMS: 10000
        });

        if (!await transactionReady(connection.connection)) {
            console.error("Group Service requires a writable MongoDB replica set or sharded cluster with sessions.");
            throw new Error("MongoDB transactions unavailable");
        }
        console.log("MongoDB connected successfully");

        return connection;

    }
    catch (error) {

        console.error(
            "MongoDB connection failed:",
            error.name
        );

        throw error;
    }
};
export default connectDB;
