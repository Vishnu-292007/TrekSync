
import mongoose from "mongoose";
import Trip from "../models/trip.model.js";
import Expense from "../models/expense.model.js";
import Settlement from "../models/settlement.model.js";
import { authorizeGroupAccess } from "../utils/tripAuthorization.js";

const createError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const toPaise = (amount) => {
    if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount < 0
    ) {
        throw createError("Invalid monetary amount");
    }

    const paise = Math.round(amount * 100);

    if (Math.abs(amount * 100 - paise) > 0.000001) {
        throw createError("Amount must have at most two decimal places");
    }

    return paise;
};

const getTripOrThrow = async (tripId) => {
    if (!mongoose.isObjectIdOrHexString(tripId)) {
        throw createError("Invalid trip ID");
    }

    const trip = await Trip.findById(tripId).select("+participantIds");

    if (!trip) {
        throw createError("Trip not found", 404);
    }

    return trip;
};

const getActualParticipants = (trip) => [
    ...new Set([
        trip.createdBy.toLowerCase(),
        ...(trip.participantIds ?? []).map(id => id.toLowerCase())
    ])
];

export const calculateTripBalances = (
    trip,
    expenses,
    settlements
) => {
    const members = new Map();

    const addMember = (userId) => {
        const id = userId.toLowerCase();

        if (!members.has(id)) {
            members.set(id, {
                userId: id,
                paidPaise: 0,
                sharePaise: 0,
                balancePaise: 0,
                pendingOutgoingPaise: 0,
                pendingIncomingPaise: 0
            });
        }

        return members.get(id);
    };

    getActualParticipants(trip).forEach(addMember);

    for (const expense of expenses) {
        const amountPaise = toPaise(expense.amount);

        addMember(expense.paidBy).paidPaise += amountPaise;

        for (const split of expense.splits ?? []) {
            addMember(split.userId).sharePaise += toPaise(split.share);
        }
    }

    for (const member of members.values()) {
        member.balancePaise =
            member.paidPaise - member.sharePaise;
    }

    for (const settlement of settlements) {
        const payer = addMember(settlement.fromUserId);
        const receiver = addMember(settlement.toUserId);

        if (settlement.status === "settled") {
            payer.balancePaise += settlement.amountPaise;
            receiver.balancePaise -= settlement.amountPaise;
        }

        if (settlement.status === "pending") {
            payer.pendingOutgoingPaise += settlement.amountPaise;
            receiver.pendingIncomingPaise += settlement.amountPaise;
        }
    }

    return [...members.values()].map(member => ({
        ...member,
        owesPaise: Math.max(0, -member.balancePaise),
        shouldReceivePaise: Math.max(0, member.balancePaise)
    }));
};

export const calculateSettlementSuggestions = (balances) => {
    const debtors = balances
        .filter(member => member.balancePaise < 0)
        .map(member => ({
            userId: member.userId,
            remainingPaise: -member.balancePaise
        }))
        .sort((a, b) => a.userId.localeCompare(b.userId));

    const creditors = balances
        .filter(member => member.balancePaise > 0)
        .map(member => ({
            userId: member.userId,
            remainingPaise: member.balancePaise
        }))
        .sort((a, b) => a.userId.localeCompare(b.userId));

    const suggestions = [];

    let debtorIndex = 0;
    let creditorIndex = 0;

    while (
        debtorIndex < debtors.length &&
        creditorIndex < creditors.length
    ) {
        const debtor = debtors[debtorIndex];
        const creditor = creditors[creditorIndex];

        const amountPaise = Math.min(
            debtor.remainingPaise,
            creditor.remainingPaise
        );

        if (amountPaise > 0) {
            suggestions.push({
                fromUserId: debtor.userId,
                toUserId: creditor.userId,
                amountPaise
            });
        }

        debtor.remainingPaise -= amountPaise;
        creditor.remainingPaise -= amountPaise;

        if (debtor.remainingPaise === 0) {
            debtorIndex++;
        }

        if (creditor.remainingPaise === 0) {
            creditorIndex++;
        }
    }

    return suggestions;
};

const getSettlementData = async (tripId) => {
    const trip = await getTripOrThrow(tripId);

    const [expenses, settlements] = await Promise.all([
        Expense.find({ tripId }),
        Settlement.find({ tripId }).sort({ createdAt: -1 })
    ]);

    const balances = calculateTripBalances(
        trip,
        expenses,
        settlements
    );

    const suggestions = calculateSettlementSuggestions(balances);

    return {
        trip,
        expenses,
        settlements,
        balances,
        suggestions
    };
};

export const getTripBalances = async (tripId) => {
    const data = await getSettlementData(tripId);

    return {
        balances: data.balances,
        suggestions: data.suggestions
    };
};

export const getTripSettlements = async (tripId) => {
    const data = await getSettlementData(tripId);

    return data.settlements;
};

export const createSettlement = async (
    tripId,
    settlementData
) => {
    const trip = await getTripOrThrow(tripId);

    const fromUserId = settlementData.fromUserId;
    const toUserId = settlementData.toUserId;
    const amountPaise = settlementData.amountPaise;
    const createdBy = settlementData.createdBy;

    if (
        !mongoose.isObjectIdOrHexString(fromUserId) ||
        !mongoose.isObjectIdOrHexString(toUserId) ||
        !mongoose.isObjectIdOrHexString(createdBy)
    ) {
        throw createError("Invalid settlement user ID");
    }

    const payer = fromUserId.toLowerCase();
    const receiver = toUserId.toLowerCase();
    const creator = createdBy.toLowerCase();

    if (payer === receiver) {
        throw createError("Payer and receiver must be different");
    }

    if (payer !== creator) {
        throw createError("Only the payer can record this payment", 403);
    }

    if (
        !Number.isSafeInteger(amountPaise) ||
        amountPaise <= 0
    ) {
        throw createError("Settlement amount must be a positive integer in paise");
    }

    const participants = getActualParticipants(trip);

    if (
        !participants.includes(payer) ||
        !participants.includes(receiver)
    ) {
        throw createError("Settlement users must belong to the trip");
    }

    await authorizeGroupAccess(trip.groupId, payer);
    await authorizeGroupAccess(trip.groupId, receiver);

    const data = await getSettlementData(tripId);

    const suggestedAmount = data.suggestions
    .filter(item =>
        item.fromUserId === payer &&
        item.toUserId === receiver
    )
    .reduce((total, item) => total + item.amountPaise, 0);

const alreadyPending = data.settlements
    .filter(item =>
        item.fromUserId === payer &&
        item.toUserId === receiver &&
        item.status === "pending"
    )
    .reduce((total, item) => total + item.amountPaise, 0);

const remainingAmount = suggestedAmount - alreadyPending;

    if (amountPaise > remainingAmount) {
        throw createError(
            "Settlement amount exceeds the outstanding amount for this payment"
        );
    }

    return Settlement.create({
        tripId: trip._id,
        groupId: trip.groupId,
        fromUserId: payer,
        toUserId: receiver,
        amountPaise,
        status: "pending",
        createdBy: creator
    });
};

export const confirmSettlement = async (
    settlementId,
    userId
) => {
    if (!mongoose.isObjectIdOrHexString(settlementId)) {
        throw createError("Invalid settlement ID");
    }

    const settlement = await Settlement.findById(settlementId);

    if (!settlement) {
        throw createError("Settlement not found", 404);
    }

    if (settlement.toUserId !== userId.toLowerCase()) {
        throw createError("Only the receiver can confirm this payment", 403);
    }

    await authorizeGroupAccess(settlement.groupId, userId);

    const updated = await Settlement.findOneAndUpdate(
        {
            _id: settlementId,
            status: "pending",
            toUserId: userId.toLowerCase()
        },
        {
            $set: {
                status: "settled",
                confirmedAt: new Date()
            }
        },
        {
            new: true,
            runValidators: true
        }
    );

    if (!updated) {
        throw createError(
            "Settlement is no longer pending",
            409
        );
    }

    return updated;
};

export const cancelSettlement = async (
    settlementId,
    userId
) => {
    if (!mongoose.isObjectIdOrHexString(settlementId)) {
        throw createError("Invalid settlement ID");
    }

    const settlement = await Settlement.findById(settlementId);

    if (!settlement) {
        throw createError("Settlement not found", 404);
    }

    if (settlement.fromUserId !== userId.toLowerCase()) {
        throw createError(
            "Only the payer can cancel this payment",
            403
        );
    }

    await authorizeGroupAccess(settlement.groupId, userId);

    const updated = await Settlement.findOneAndUpdate(
        {
            _id: settlementId,
            fromUserId: userId.toLowerCase(),
            status: "pending"
        },
        {
            $set: {
                status: "cancelled"
            }
        },
        {
            new: true
        }
    );

    if (!updated) {
        throw createError(
            "Settlement is no longer pending",
            409
        );
    }

    return updated;
};
