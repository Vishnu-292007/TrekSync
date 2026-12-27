import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import User from "../models/user.model.js";
import fs from "node:fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Shared protobuf contract
const PROTO_PATH = path.resolve(
  __dirname,
  "../../../../shared/proto/user.proto",
);

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const proto = grpc.loadPackageDefinition(packageDefinition);

// IMPORTANT: shared user.proto declares package user
const userProto = proto.user;

// Check whether a user exists
const checkUserExists = async (call, callback) => {
  try {
    const userId = call.request.user_id;

    if (
      !mongoose.Types.ObjectId.isValid(userId) ||
      !/^[0-9a-fA-F]{24}$/.test(userId)
    ) {
      return callback({
        code: grpc.status.INVALID_ARGUMENT,
        message: "Invalid user ID",
      });
    }

    const user = await User.exists({ _id: userId });

    return callback(null, {
      exists: Boolean(user),
    });
  } catch (error) {
    console.error("gRPC CheckUserExists error:", error.message);

    return callback({
      code: grpc.status.UNAVAILABLE,
      message: "User database is temporarily unavailable",
    });
  }
};

// Start gRPC server with mandatory mTLS
const startGrpcServer = () => {
  const server = new grpc.Server();

  server.addService(userProto.UserService.service, {
    CheckUserExists: checkUserExists,
  });

  const credentials = grpc.ServerCredentials.createSsl(
    fs.readFileSync(
      process.env.GRPC_CA_PATH || "/app/certs/ca.crt",
    ),
    [
      {
        cert_chain: fs.readFileSync(
          process.env.GRPC_SERVER_CERT_PATH ||
            "/app/certs/user-service/server.crt",
        ),
        private_key: fs.readFileSync(
          process.env.GRPC_SERVER_KEY_PATH ||
            "/app/certs/user-service/server.key",
        ),
      },
    ],
    true, // Require and verify client certificates
  );

  const address = process.env.GRPC_HOST || "0.0.0.0";
  const port = process.env.GRPC_PORT || "50051";

  server.bindAsync(
    `${address}:${port}`,
    credentials,
    (error, boundPort) => {
      if (error) {
        console.error("gRPC server failed to start:", error);
        process.exit(1);
      }

      console.log(
        `User Service gRPC server listening on ${address}:${boundPort}`,
      );
    },
  );

  return server;
};

export default startGrpcServer;
