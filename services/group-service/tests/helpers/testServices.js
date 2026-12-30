import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import grpc from "@grpc/grpc-js";
import jwt from "jsonwebtoken";
import startUserServer from "../../../user-service/src/grpc/server.js";
import User from "../../../user-service/src/models/user.model.js";
import { closeUserClient } from "../../src/grpc/userClient.js";

// Real localhost mTLS and RS256 with disposable credentials. Only the User
// model is stubbed. No account, project certificate or signing key is used.
export async function startTestServices(t, identities) {
    const dir = mkdtempSync(join(tmpdir(), "treksync-group-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const openssl = (...args) => execFileSync(process.env.OPENSSL_BIN || "openssl", args, {
        cwd: dir, stdio: "pipe"
    });
    openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
        "-subj", "/CN=Test CA", "-keyout", "ca.key", "-out", "ca.crt");
    writeFileSync(join(dir, "extensions"), "subjectAltName=IP:127.0.0.1,DNS:localhost\n");
    for (const name of ["server", "client"]) {
        openssl("req", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=" + name,
            "-keyout", name + ".key", "-out", name + ".csr");
        openssl("x509", "-req", "-in", name + ".csr", "-CA", "ca.crt", "-CAkey", "ca.key",
            "-CAcreateserial", "-days", "1", "-extfile", "extensions", "-out", name + ".crt");
    }
    openssl("genrsa", "-out", "jwt.key", "2048");
    openssl("rsa", "-in", "jwt.key", "-pubout", "-out", "jwt.pub");
    Object.assign(process.env, {
        JWT_PUBLIC_KEY_PATH: join(dir, "jwt.pub"),
        GRPC_HOST: "127.0.0.1", GRPC_PORT: "0",
        GRPC_CA_PATH: join(dir, "ca.crt"),
        GRPC_SERVER_CERT_PATH: join(dir, "server.crt"),
        GRPC_SERVER_KEY_PATH: join(dir, "server.key"),
        GRPC_CLIENT_CERT_PATH: join(dir, "client.crt"),
        GRPC_CLIENT_KEY_PATH: join(dir, "client.key"),
        USER_GRPC_TIMEOUT_MS: "3000"
    });

    const query = result => ({ select: () => ({ lean: async () => result }) });
    t.mock.method(User, "findOne", ({ email }) => query(identities.find(user => user.email === email)));
    t.mock.method(User, "exists", async ({ _id }) => identities.some(user => user._id === _id));
    t.mock.method(User, "find", ({ _id }) => query(identities.filter(user => _id.$in.includes(user._id))));

    const ready = Promise.withResolvers();
    const bind = grpc.Server.prototype.bindAsync;
    const binding = t.mock.method(grpc.Server.prototype, "bindAsync", function (address, creds) {
        return bind.call(this, address, creds, (error, port) => error ? ready.reject(error) : ready.resolve(port));
    });
    const rpc = startUserServer();
    binding.mock.restore();
    t.after(() => { closeUserClient(); rpc.forceShutdown(); });
    process.env.USER_GRPC_ADDRESS = "localhost:" + await ready.promise;

    const { default: app } = await import("../../src/app.js");
    const http = app.listen(0, "127.0.0.1");
    await once(http, "listening");
    t.after(() => new Promise(resolve => http.close(resolve)));
    const key = readFileSync(join(dir, "jwt.key"));
    const sign = (userId, expiresIn = 300) => jwt.sign({ userId }, key, { algorithm: "RS256", expiresIn });
    const base = "http://127.0.0.1:" + http.address().port + "/api/groups";
    async function request(user, method, path, status, data) {
        const token = typeof user === "string" ? user : user && sign(user._id);
        const response = await fetch(base + path, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token && { Authorization: "Bearer " + token })
            },
            body: JSON.stringify(data)
        });
        const result = await response.json();
        assertResponse(response.status, status, result, method, path);
        return result.data;
    }
    return { request, sign, base };
}

function assertResponse(actual, expected, result, method, path) {
    if (![expected].flat().includes(actual) || result.success !== (actual < 400) ||
        typeof result.message !== "string") {
        throw new Error(`${method} ${path}: expected ${expected}, received ${actual} (${result.message})`);
    }
}
