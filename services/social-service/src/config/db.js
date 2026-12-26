import mongoose from "mongoose";

export async function connectDB(uri = process.env.MONGODB_URI?.trim() || process.env.MONGODB_URL) {
  if (!uri?.trim()) {
    throw new Error("Set MONGODB_URI in the environment or in the Social Service .env file.");
  }

  try {
    await mongoose.connect(uri.trim(), { serverSelectionTimeoutMS: 5000 });
  } catch (cause) {
    // Driver errors can include the connection string.
    throw new Error("Could not connect to MongoDB. Check MONGODB_URI and the database server.", { cause });
  }
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export function disconnectDB() {
  return mongoose.disconnect();
}
