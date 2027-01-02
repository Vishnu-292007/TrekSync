// Run from the repository or service directory. Never use a developer's running database.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";

const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const { port } = probe.address();
await new Promise(resolve => probe.close(resolve));

const directory = await mkdtemp(join(tmpdir(), "treksync-group-test-"));
const instance = spawn(process.env.MONGOD_BINARY || "mongod", [
    "--dbpath", directory, "--replSet", "rs0", "--bind_ip", "127.0.0.1",
    "--port", String(port), "--oplogSize", "50", "--wiredTigerCacheSizeGB", "0.25"
], { stdio: "ignore", windowsHide: true });
let failed = false;
instance.on("error", () => { failed = true; });
const closed = new Promise(resolve => instance.on("close", resolve));
const uri = `mongodb://127.0.0.1:${port}/?directConnection=true`;
const client = new mongoose.mongo.MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
const admin = client.db("admin");

try {
    if (!instance.pid) throw new Error();
    const status = await admin.command({ serverStatus: 1 });
    if (failed || instance.exitCode !== null || status.pid !== instance.pid) throw new Error();
    await admin.command({
        replSetInitiate: { _id: "rs0", members: [{ _id: 0, host: `localhost:${port}` }] }
    });
    const deadline = Date.now() + 20000;
    while (!(await admin.command({ hello: 1 })).isWritablePrimary) {
        if (Date.now() >= deadline) throw new Error();
        await delay(200);
    }
    console.log("Isolated rs0 primary ready");
    const tests = spawn(process.execPath, ["--test"], {
        cwd: new URL("../", import.meta.url), stdio: "inherit", windowsHide: true,
        env: { ...process.env, TEST_MONGO_URI: uri }
    });
    const [code] = await once(tests, "exit");
    process.exitCode = code ?? 1;
} catch {
    console.error("Isolated replica set test failed. Check MONGOD_BINARY and local MongoDB support.");
    process.exitCode = 1;
} finally {
    if (instance.pid && instance.exitCode === null && !failed) {
        const force = setTimeout(() => instance.kill(), 8000);
        try {
            const status = await admin.command({ serverStatus: 1 });
            if (status.pid === instance.pid) await admin.command({ shutdown: 1, force: true });
        } catch {
            // A successful server shutdown closes the connection.
        }
        await closed;
        clearTimeout(force);
    }
    await client.close();
    if (dirname(directory) === tmpdir()) await rm(directory, { recursive: true, maxRetries: 5 });
}
