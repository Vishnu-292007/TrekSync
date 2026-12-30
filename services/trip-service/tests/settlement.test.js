
import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateTripBalances,
    calculateSettlementSuggestions
} from "../src/services/settlement.service.js";

const trip = {
    createdBy: "user1",
    participantIds: ["user2", "user3"]
};

const expenses = [
    {
        amount: 90,
        paidBy: "user1",
        splits: [
            { userId: "user1", share: 30 },
            { userId: "user2", share: 30 },
            { userId: "user3", share: 30 }
        ]
    },
    {
        amount: 60,
        paidBy: "user2",
        splits: [
            { userId: "user1", share: 20 },
            { userId: "user2", share: 20 },
            { userId: "user3", share: 20 }
        ]
    }
];

test("calculates paid, share and balance for each participant", () => {
    const balances = calculateTripBalances(trip, expenses, []);

    assert.deepEqual(
        balances.map(member => ({
            userId: member.userId,
            paidPaise: member.paidPaise,
            sharePaise: member.sharePaise,
            balancePaise: member.balancePaise
        })),
        [
            {
                userId: "user1",
                paidPaise: 9000,
                sharePaise: 5000,
                balancePaise: 4000
            },
            {
                userId: "user2",
                paidPaise: 6000,
                sharePaise: 5000,
                balancePaise: 1000
            },
            {
                userId: "user3",
                paidPaise: 0,
                sharePaise: 5000,
                balancePaise: -5000
            }
        ]
    );
});

test("generates correct settlement suggestions", () => {
    const balances = calculateTripBalances(trip, expenses, []);

    const suggestions = calculateSettlementSuggestions(balances);

    assert.deepEqual(suggestions, [
        {
            fromUserId: "user3",
            toUserId: "user1",
            amountPaise: 4000
        },
        {
            fromUserId: "user3",
            toUserId: "user2",
            amountPaise: 1000
        }
    ]);
});

test("settled payments update member balances", () => {
    const settlements = [
        {
            fromUserId: "user3",
            toUserId: "user1",
            amountPaise: 2000,
            status: "settled"
        }
    ];

    const balances = calculateTripBalances(trip, expenses, settlements);

    const user1 = balances.find(member => member.userId === "user1");
    const user3 = balances.find(member => member.userId === "user3");

    assert.equal(user1.balancePaise, 2000);
    assert.equal(user3.balancePaise, -3000);
});

test("pending payments do not change balances but are tracked", () => {
    const settlements = [
        {
            fromUserId: "user3",
            toUserId: "user1",
            amountPaise: 1500,
            status: "pending"
        }
    ];

    const balances = calculateTripBalances(trip, expenses, settlements);

    const user1 = balances.find(member => member.userId === "user1");
    const user3 = balances.find(member => member.userId === "user3");

    assert.equal(user1.balancePaise, 4000);
    assert.equal(user1.pendingIncomingPaise, 1500);

    assert.equal(user3.balancePaise, -5000);
    assert.equal(user3.pendingOutgoingPaise, 1500);
});

test("calculates fractional rupee amounts accurately in paise", () => {
    const fractionalExpenses = [
        {
            amount: 100.01,
            paidBy: "user1",
            splits: [
                { userId: "user1", share: 33.34 },
                { userId: "user2", share: 33.33 },
                { userId: "user3", share: 33.34 }
            ]
        }
    ];

    const balances = calculateTripBalances(trip, fractionalExpenses, []);

    const totalBalance = balances.reduce(
        (total, member) => total + member.balancePaise,
        0
    );

    assert.equal(totalBalance, 0);
});
