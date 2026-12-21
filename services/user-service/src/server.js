
import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/database.js";
import startGrpcServer from "./grpc/server.js";

const PORT = process.env.PORT || 3001;

async function startServer() {
  await connectDB();

  // Start existing HTTP server
  app.listen(PORT, () => {
    console.log(`User Service is running on port ${PORT}...`);
  });

  // Start gRPC server with mandatory mTLS
  startGrpcServer();
}

startServer();
