import mongoose from "mongoose";
import Trip from "../models/trip.model.js";
import Expense from "../models/expense.model.js";
import { authorizeGroupAccess } from "../utils/tripAuthorization.js";

const validateUserId = (userId) => {
    if (
        typeof userId !== "string" ||
        !mongoose.isObjectIdOrHexString(userId)
    ) {
        const error = new Error("Invalid user ID");
        error.statusCode = 400;
        throw error;
    }
};

export const calculateEqualSplits = (amount, participants) => {
    if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        const error = new Error("Amount must be a positive number");
        error.statusCode = 400;
        throw error;
    }

    const totalPaise = Math.round(amount * 100);

    if (
        totalPaise <= 0 ||
        Math.abs(amount * 100 - totalPaise) > 0.000001
    ) {
        const error = new Error("Amount must have at most two decimal places");
        error.statusCode = 400;
        throw error;
    }

    const baseShare = Math.floor(totalPaise / participants.length);
    const remainder = totalPaise % participants.length;

    return participants.map((userId, index) => ({
        userId,
        share: (baseShare + (index < remainder ? 1 : 0)) / 100
    }));
};

const validateParticipants = async (groupId, paidBy, participants) => {
    if (!Array.isArray(participants) || participants.length === 0) {
        const error = new Error("At least one participant is required");
        error.statusCode = 400;
        throw error;
    }

    const uniqueParticipants = [...new Set(participants)];

    if (uniqueParticipants.length !== participants.length) {
        const error = new Error("Duplicate participants are not allowed");
        error.statusCode = 400;
        throw error;
    }

    participants.forEach(validateUserId);
    validateUserId(paidBy);

    if (!participants.includes(paidBy)) {
        const error = new Error("Payer must be included in participants");
        error.statusCode = 400;
        throw error;
    }

    for (const userId of participants) {
        await authorizeGroupAccess(groupId, userId);
    }
};

const getTripOrThrow = async (tripId) => {
    if (!mongoose.isObjectIdOrHexString(tripId)) {
        const error = new Error("Invalid trip ID");
        error.statusCode = 400;
        throw error;
    }

    const trip = await Trip.findById(tripId);

    if (!trip) {
        const error = new Error("Trip not found");
        error.statusCode = 404;
        throw error;
    }

    return trip;
};

export const createExpense = async (tripId, expenseData) => {
    const trip = await getTripOrThrow(tripId);

    const {
        description,
        amount,
        paidBy,
        participants
    } = expenseData;

    if (typeof description !== "string" || !description.trim()) {
        const error = new Error("Expense description is required");
        error.statusCode = 400;
        throw error;
    }

    await validateParticipants(trip.groupId, paidBy, participants);

    const splits = calculateEqualSplits(amount, participants);

    return Expense.create({
        tripId: trip._id,
        groupId: trip.groupId,
        description: description.trim(),
        amount,
        paidBy,
        participants,
        splits,
        createdBy: expenseData.createdBy
    });
};

export const getExpensesByTrip = async (tripId) => {
    await getTripOrThrow(tripId);

    return Expense.find({ tripId }).sort({ createdAt: -1 });
};

export const getExpenseById = async (expenseId) => {
    if (!mongoose.isObjectIdOrHexString(expenseId)) {
        const error = new Error("Invalid expense ID");
        error.statusCode = 400;
        throw error;
    }

    const expense = await Expense.findById(expenseId);

    if (!expense) {
        const error = new Error("Expense not found");
        error.statusCode = 404;
        throw error;
    }

    return expense;
};

export const updateExpense = async (expenseId, updateData) => {
    const expense = await getExpenseById(expenseId);

    const description = updateData.description ?? expense.description;
    const amount = updateData.amount ?? expense.amount;
    const paidBy = updateData.paidBy ?? expense.paidBy;
    const participants = updateData.participants ?? expense.participants;

    if (typeof description !== "string" || !description.trim()) {
        const error = new Error("Expense description is required");
        error.statusCode = 400;
        throw error;
    }

    await validateParticipants(expense.groupId, paidBy, participants);

    const splits = calculateEqualSplits(amount, participants);

    expense.description = description.trim();
    expense.amount = amount;
    expense.paidBy = paidBy;
    expense.participants = participants;
    expense.splits = splits;

    await expense.save();

    return expense;
};

export const deleteExpense = async (expenseId) => {
    const expense = await getExpenseById(expenseId);
    await expense.deleteOne();
    return expense;
};
