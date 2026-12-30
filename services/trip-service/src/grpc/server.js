import fs from "node:fs";
import { fileURLToPath } from "node:url";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import Trip from "../models/trip.model.js";

const proto = fileURLToPath(new URL("../../../../shared/proto/trip.proto", import.meta.url));
const definition = protoLoader.loadSync(proto, { keepCase: true });
const { TripService } = grpc.loadPackageDefinition(definition).trip;

export async function validateTripMembership(call, done) {
  const { trip_id, user_id } = call.request;
  if (![trip_id, user_id].every(value => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value))) {
    return done({ code: grpc.status.INVALID_ARGUMENT, message: "Invalid ID" });
  }
  try {
    const trip = await Trip.findById(trip_id).select("groupId createdBy status +participantIds").lean();
    if (!trip) return done(null, { trip_exists: false });
    const userId = user_id.toLowerCase();
    const owner = trip.createdBy.toLowerCase() === userId;
    done(null, {
      trip_exists: true,
      group_id: trip.groupId.toLowerCase(),
      is_participant: owner || !!trip.participantIds?.includes(userId),
      can_manage_locations: owner,
      trip_status: trip.status
    });
  } catch {
    done({ code: grpc.status.INTERNAL, message: "Trip membership unavailable" });
  }
}

export async function startTripGrpcServer() {
  const port = Number(process.env.TRIP_GRPC_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid TRIP_GRPC_PORT");
  const credentials = grpc.ServerCredentials.createSsl(
    fs.readFileSync(process.env.TRIP_GRPC_CA_PATH),
    [{
      private_key: fs.readFileSync(process.env.TRIP_GRPC_SERVER_KEY_PATH),
      cert_chain: fs.readFileSync(process.env.TRIP_GRPC_SERVER_CERT_PATH)
    }], true
  );
  const server = new grpc.Server();
  server.addService(TripService.service, { ValidateTripMembership: validateTripMembership });
  await new Promise((resolve, reject) => {
    server.bindAsync("0.0.0.0:" + port, credentials, error => error ? reject(error) : resolve());
  });
  return server;
}
