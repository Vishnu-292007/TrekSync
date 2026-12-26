import mongoose from "mongoose";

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