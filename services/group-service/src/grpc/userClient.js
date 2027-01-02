import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const protoPath = fileURLToPath(
    new URL("../../../../shared/proto/user.proto", import.meta.url)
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

    const userProto =
        grpc.loadPackageDefinition(packageDefinition).user;

    const address = getRequiredEnv("USER_GRPC_ADDRESS");

    const ca = fs.readFileSync(
        getRequiredEnv("GRPC_CA_PATH")
    );

    const certificate = fs.readFileSync(
        getRequiredEnv("GRPC_CLIENT_CERT_PATH")
    );

    const privateKey = fs.readFileSync(
        getRequiredEnv("GRPC_CLIENT_KEY_PATH")
    );

    const credentials = grpc.credentials.createSsl(
        ca,
        privateKey,
        certificate
    );

    client = new userProto.UserService(address, credentials);

    return client;
}

export async function checkUserExists(userId) {
    if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId)
    ) {
        throw Object.assign(new Error("Invalid user ID"), {
            code: grpc.status.INVALID_ARGUMENT
        });
    }

    const timeout = Number(
        process.env.USER_GRPC_TIMEOUT_MS ?? 3000
    );

    if (!Number.isSafeInteger(timeout) || timeout <= 0) {
        throw new Error("Invalid USER_GRPC_TIMEOUT_MS");
    }

    const grpcClient = getClient();

    return new Promise((resolve, reject) => {
        grpcClient.CheckUserExists(
            { user_id: userId },
            { deadline: new Date(Date.now() + timeout) },
            (error, response) => {
                if (error) {
                    return reject(error);
                }

                resolve(response?.exists);
            }
        );
    });
}

export async function getUserByEmail(email) {
    if (typeof email !== "string") {
        throw Object.assign(new Error("Invalid email"), {
            code: grpc.status.INVALID_ARGUMENT
        });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw Object.assign(new Error("Invalid email"), {
            code: grpc.status.INVALID_ARGUMENT
        });
    }

    const timeout = Number(process.env.USER_GRPC_TIMEOUT_MS ?? 3000);
    if (!Number.isSafeInteger(timeout) || timeout <= 0) {
        throw new Error("Invalid USER_GRPC_TIMEOUT_MS");
    }
    const grpcClient = getClient();
    return new Promise((resolve, reject) => {
        grpcClient.GetUserByEmail(
            { email: normalizedEmail },
            { deadline: new Date(Date.now() + timeout) },
            (error, response) => error ? reject(error) : resolve(response)
        );
    });
}

export async function getUsersByIds(userIds) {
    if (!Array.isArray(userIds) || userIds.some((id) => !/^[a-fA-F0-9]{24}$/.test(String(id)))) {
        throw Object.assign(new Error("Invalid user IDs"), {
            code: grpc.status.INVALID_ARGUMENT
        });
    }
    const timeout = Number(process.env.USER_GRPC_TIMEOUT_MS ?? 3000);
    if (!Number.isSafeInteger(timeout) || timeout <= 0) {
        throw new Error("Invalid USER_GRPC_TIMEOUT_MS");
    }
    if (userIds.length === 0) return { users: [] };
    const grpcClient = getClient();
    const users = [];
    for (let index = 0; index < userIds.length; index += 500) {
        const response = await new Promise((resolve, reject) => {
            grpcClient.GetUsersByIds(
                { user_ids: userIds.slice(index, index + 500).map(String) },
                { deadline: new Date(Date.now() + timeout) },
                (error, result) => error ? reject(error) : resolve(result)
            );
        });
        if (!Array.isArray(response?.users)) throw new Error("Invalid identity list");
        users.push(...response.users);
    }
    return { users };
}

export function closeUserClient() {
    if (client) {
        client.close();
        client = undefined;
    }
}
