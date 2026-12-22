
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const protoPath = fileURLToPath(
    new URL("../../../../shared/proto/group.proto", import.meta.url)
);

let client;

function getRequiredEnv(name) {
    const value = process.env[name];

    if (!value?.trim()) {
        throw new Error(`${name} is required for gRPC communication`);
    }

    return value.trim();
}

function getClient() {
    if (client) {
        return client;
    }

    const packageDefinition = protoLoader.loadSync(protoPath, {
        keepCase: true,
        defaults: true,
        oneofs: true
    });

    const groupProto =
        grpc.loadPackageDefinition(packageDefinition).group;

    const address = getRequiredEnv("GROUP_GRPC_ADDRESS");

    const ca = fs.readFileSync(
        getRequiredEnv("GROUP_GRPC_CA_PATH")
    );

    const certificate = fs.readFileSync(
        getRequiredEnv("GROUP_GRPC_CLIENT_CERT_PATH")
    );

    const privateKey = fs.readFileSync(
        getRequiredEnv("GROUP_GRPC_CLIENT_KEY_PATH")
    );

    const credentials = grpc.credentials.createSsl(
        ca,
        privateKey,
        certificate
    );

    client = new groupProto.GroupService(address, credentials, {
        "grpc.ssl_target_name_override": "group-service",
        "grpc.default_authority": "group-service"
    });

    return client;
}

export async function validateGroupMembership(groupId, userId) {
    if (
        typeof groupId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(groupId) ||
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId)
    ) {
        const error = new Error("Invalid group ID or user ID");
        error.code = grpc.status.INVALID_ARGUMENT;
        throw error;
    }

    const timeout = Number(
        process.env.GROUP_GRPC_TIMEOUT_MS ?? 3000
    );

    if (!Number.isSafeInteger(timeout) || timeout <= 0) {
        throw new Error("Invalid GROUP_GRPC_TIMEOUT_MS");
    }

    const grpcClient = getClient();

    return new Promise((resolve, reject) => {
        grpcClient.ValidateGroupMembership(
            {
                group_id: groupId,
                user_id: userId
            },
            {
                deadline: new Date(Date.now() + timeout)
            },
            (error, response) => {
                if (error) {
                    return reject(error);
                }

                resolve(response);
            }
        );
    });
}

export function closeGroupClient() {
    if (client) {
        client.close();
        client = undefined;
    }
}
