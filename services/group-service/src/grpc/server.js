import { checkInvitationEvents } from "./invitationEvents.js";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { validateGroupMembership } from "./groupHandlers.js";

const protoPath = fileURLToPath(
    new URL("../../../../shared/proto/group.proto", import.meta.url)
);

function getRequiredEnv(name) {
    const value = process.env[name];

    if (!value?.trim()) {
        throw new Error(`${name} is required for Group gRPC server`);
    }

    return value.trim();
}

export async function startGroupGrpcServer() {
    const packageDefinition = protoLoader.loadSync(protoPath, {
        keepCase: true,
        defaults: true,
        oneofs: true
    });

    const groupProto =
        grpc.loadPackageDefinition(packageDefinition).group;

    const ca = fs.readFileSync(
        getRequiredEnv("GROUP_GRPC_CA_PATH")
    );

    const serverCert = fs.readFileSync(
        getRequiredEnv("GROUP_GRPC_SERVER_CERT_PATH")
    );

    const serverKey = fs.readFileSync(
        getRequiredEnv("GROUP_GRPC_SERVER_KEY_PATH")
    );

    const credentials = grpc.ServerCredentials.createSsl(
        ca,
        [
            {
                private_key: serverKey,
                cert_chain: serverCert
            }
        ],
        true
    );

    const port = Number(
        process.env.GROUP_GRPC_PORT ?? 50052
    );

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("Invalid GROUP_GRPC_PORT");
    }

    const server = new grpc.Server();

    server.addService(groupProto.GroupService.service, {
        ValidateGroupMembership: validateGroupMembership,
        CheckInvitationEvents: checkInvitationEvents
    });

    const address = `0.0.0.0:${port}`;

    try {
        const boundPort = await new Promise((resolve, reject) => {
            server.bindAsync(address, credentials, (error, port) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(port);
                }
            });
        });

        console.log(
            `Group Service gRPC server listening on port ${boundPort}`
        );

        return server;
    } catch (error) {
        server.forceShutdown();
        throw error;
    }
}
