import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateEqualSplits
} from "../src/services/expense.service.js";

test("splits 1200 equally among 4 participants", () => {
    const participants = ["user1", "user2", "user3", "user4"];

    const result = calculateEqualSplits(1200, participants);

    assert.deepEqual(
        result.map(item => item.share),
        [300, 300, 300, 300]
    );
});

test("distributes rounding remainder correctly", () => {
    const participants = ["user1", "user2", "user3"];

    const result = calculateEqualSplits(100, participants);

    assert.deepEqual(
        result.map(item => item.share),
        [33.34, 33.33, 33.33]
    );
});

test("rejects zero amount", () => {
    assert.throws(
        () => calculateEqualSplits(0, ["user1"]),
        /positive number/
    );
});

test("rejects negative amount", () => {
    assert.throws(
        () => calculateEqualSplits(-100, ["user1"]),
        /positive number/
    );
});
