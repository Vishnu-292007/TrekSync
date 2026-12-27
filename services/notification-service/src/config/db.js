import mongoose from "mongoose";

export async function connectDB(
  uri = process.env.MONGODB_URI?.trim()
) {
  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });

    console.log("MongoDB connected successfully");
  } catch (error) {
    throw new Error(
      "Could not connect to MongoDB. Check MONGODB_URI and the database server.",
      { cause: error }
    );
  }
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export function disconnectDB() {
  return mongoose.disconnect();
}