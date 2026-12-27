import mongoose from "mongoose";

const connectDB = async () => {
  try {
    const url = process.env.MONGODB_URI;
    await mongoose.connect(url);
    console.log("Successfully connected to MongoDB");
  } catch (err) {
    console.error("MongoDB connection failed", err);
    process.exit(1);
  }
};
export default connectDB;
