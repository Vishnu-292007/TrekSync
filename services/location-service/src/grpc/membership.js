import fs from "node:fs";
import { fileURLToPath } from "node:url";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import { fail, id } from "../validators/location.js";

function service(name) {
  const path = fileURLToPath(new URL("../../../../shared/proto/" + name + ".proto", import.meta.url));
  return grpc.loadPackageDefinition(protoLoader.loadSync(path, { keepCase: true }))[name];
}

export function createMembershipClient(env = process.env, credentials) {
  const ssl = credentials ?? grpc.credentials.createSsl(
    fs.readFileSync(env.GRPC_CA_PATH), fs.readFileSync(env.GRPC_CLIENT_KEY_PATH),
    fs.readFileSync(env.GRPC_CLIENT_CERT_PATH)
  );
  const trip = new (service("trip").TripService)(env.TRIP_GRPC_ADDRESS, ssl);
  const group = new (service("group").GroupService)(env.GROUP_GRPC_ADDRESS, ssl);
  return {
    close() { trip.close(); group.close(); },
    check(tripId, userId) {
      const deadline = Date.now() + 2500;
      return checkMembership(tripId, userId, (method, args) =>
        new Promise((resolve, reject) => {
          const client = method === "ValidateTripMembership" ? trip : group;
          client[method](args, { deadline }, (err, reply) => err ? reject(err) : resolve(reply));
        })
      );
    }
  };
}

export async function checkMembership(tripId, userId, rpc) {
  const trip_id = id(tripId);
  const user_id = id(userId);
  try {
    const trip = await rpc("ValidateTripMembership", { trip_id, user_id });
    if (trip.trip_exists === false) return { allowed: false, deleted: true };
    if (trip.trip_exists !== true || typeof trip.is_participant !== "boolean" || !trip.trip_status) {
      throw new Error("Invalid trip reply");
    }
    const groupId = id(trip.group_id);
    if (["completed", "cancelled"].includes(trip.trip_status)) return { allowed: false, closed: true };
    if (!["planned", "ongoing", "active"].includes(trip.trip_status) || !trip.is_participant) {
      return { allowed: false };
    }
    const group = await rpc("ValidateGroupMembership", { group_id: groupId, user_id });
    if (typeof group.group_exists !== "boolean" || typeof group.is_member !== "boolean") {
      throw new Error("Invalid group reply");
    }
    return {
      allowed: group.group_exists && group.is_member,
      tripId: trip_id, groupId, manager: trip.can_manage_locations === true
    };
  } catch {
    fail(503, "MEMBERSHIP_UNAVAILABLE", "Trip access cannot be verified");
  }
}

export async function authorize(client, tripId, userId, manager = false) {
  const result = await client.check(tripId, userId);
  if (!result.allowed || (manager && !result.manager)) fail(403, "TRIP_ACCESS_DENIED", "Trip access denied");
  return result;
}
