
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(currentDir, "../../..");

const protoPath = path.join(rootDir, "shared/proto/group.proto");
const certDir = path.join(rootDir, "certs/group-service");

const packageDefinition = protoLoader.loadSync(protoPath, {
    keepCase: true,
    defaults: true,
    oneofs: true
});

const groupProto =
    grpc.loadPackageDefinition(packageDefinition).group;

const credentials = grpc.credentials.createSsl(
    fs.readFileSync(path.join(certDir, "ca.crt")),
    fs.readFileSync(path.join(certDir, "client.key")),
    fs.readFileSync(path.join(certDir, "client.crt"))
);

const client = new groupProto.GroupService(
    "localhost:50052",
    credentials,
    {
        // Certificate hostname is group-service, not localhost.
        "grpc.ssl_target_name_override": "group-service",
        "grpc.default_authority": "group-service"
    }
);

// Invalid IDs intentionally test request validation.
const request = {
    group_id: "invalid-group-id",
    user_id: "invalid-user-id"
};

client.ValidateGroupMembership(
    request,
    { deadline: Date.now() + 5000 },
    (error, response) => {
        if (error) {
            console.log("gRPC status:", error.code);
            console.log("Message:", error.details);
        } else {
            console.log("Response:", response);
        }

        client.close();
    }
);
