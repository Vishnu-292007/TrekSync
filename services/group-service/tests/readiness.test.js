import test from "node:test";
import assert from "node:assert/strict";
import { transactionReady } from "../src/config/db.js";

test("transaction readiness requires a writable deployment with sessions", async () => {
    const check = hello => transactionReady({
        readyState: 1, db: { admin: () => ({ command: async () => hello }) }
    });
    const primary = { isWritablePrimary: true, logicalSessionTimeoutMinutes: 30 };
    assert.equal(await check(primary), false);
    assert.equal(await check({ ...primary, setName: "rs0" }), true);
    assert.equal(await check({ ...primary, msg: "isdbgrid" }), true);
    assert.equal(await check({ ...primary, setName: "rs0", isWritablePrimary: false }), false);
    assert.equal(await check({ isWritablePrimary: true, setName: "rs0" }), false);
    assert.equal(await transactionReady({ readyState: 0 }), false);
    assert.equal(await transactionReady({ readyState: 1, db: {
        admin: () => ({ command: async () => { throw new Error("offline"); } })
    } }), false);
});
