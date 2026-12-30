
import mongoose from "mongoose";
import Trip from "../models/trip.model.js";
import Expense from "../models/expense.model.js";
import Settlement from "../models/settlement.model.js";
import { authorizeGroupAccess } from "../utils/tripAuthorization.js";

const allowedCategories = [
    "Food",
    "Transport",
    "Accommodation",
    "Activities",
    "Shopping",
    "Other"
];

const createError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};
const ensureNoActiveSettlements = async (tripId) => {
    const settlement = await Settlement.exists({
        tripId,
        status: { $in: ["pending", "settled"] }
    });

    if (settlement) {
        throw createError(
            "Expenses cannot be changed while pending or completed settlements exist",
            409
        );
    }
};
const validateUserId = (userId) => {
    if (
        typeof userId !== "string" ||
        !mongoose.isObjectIdOrHexString(userId)
    ) {
        throw createError("Invalid user ID");
    }

    return userId.toLowerCase();
};

const validateCategory = (category) => {
    if (
        typeof category !== "string" ||
        !allowedCategories.includes(category)
    ) {
        throw createError("Invalid expense category");
    }

    return category;
};

const validateExpenseDate = (expenseDate) => {
    const date = new Date(expenseDate);

    if (
        expenseDate === undefined ||
        expenseDate === null ||
        expenseDate === "" ||
        Number.isNaN(date.getTime())
    ) {
        throw createError("Invalid expense date");
    }

    return date;
};

export const calculateEqualSplits = (amount, participants) => {
    if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        throw createError("Amount must be a positive number");
    }

    if (!Array.isArray(participants) || participants.length === 0) {
        throw createError("At least one participant is required");
    }

    const totalPaise = Math.round(amount * 100);

    if (
        totalPaise <= 0 ||
        Math.abs(amount * 100 - totalPaise) > 0.000001
    ) {
        throw createError("Amount must have at most two decimal places");
    }

    const baseShare = Math.floor(totalPaise / participants.length);
    const remainder = totalPaise % participants.length;

    return participants.map((userId, index) => ({
        userId,
        share: (baseShare + (index < remainder ? 1 : 0)) / 100
    }));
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

const validateParticipants = async (trip, paidBy, participants) => {
    if (!Array.isArray(participants) || participants.length === 0) {
        throw createError("At least one participant is required");
    }

    const normalizedParticipants = participants.map(validateUserId);
    const normalizedPaidBy = validateUserId(paidBy);

    if (new Set(normalizedParticipants).size !== normalizedParticipants.length) {
        throw createError("Duplicate participants are not allowed");
    }

    if (!normalizedParticipants.includes(normalizedPaidBy)) {
        throw createError("Payer must be included in participants");
    }

    const actualTripParticipants = new Set([
        trip.createdBy.toLowerCase(),
        ...(trip.participantIds ?? []).map(id => id.toLowerCase())
    ]);

    for (const userId of normalizedParticipants) {
        if (!actualTripParticipants.has(userId)) {
            throw createError(
                "Expense participants must belong to the trip"
            );
        }

        await authorizeGroupAccess(trip.groupId, userId);
    }

    return {
        paidBy: normalizedPaidBy,
        participants: normalizedParticipants
    };
};

export const createExpense = async (tripId, expenseData) => {
    const trip = await getTripOrThrow(tripId);

    const {
        description,
        amount
    } = expenseData;

    if (typeof description !== "string" || !description.trim()) {
        throw createError("Expense description is required");
    }

    const category = validateCategory(expenseData.category ?? "Other");

    const expenseDate = validateExpenseDate(
        expenseData.expenseDate ?? new Date()
    );

    const { paidBy, participants } = await validateParticipants(
        trip,
        expenseData.paidBy,
        expenseData.participants
    );

    const splits = calculateEqualSplits(amount, participants);

    return Expense.create({
        tripId: trip._id,
        groupId: trip.groupId,
        description: description.trim(),
        amount,
        category,
        expenseDate,
        paidBy,
        participants,
        splits,
        createdBy: expenseData.createdBy
    });
};

export const getExpensesByTrip = async (tripId) => {
    await getTripOrThrow(tripId);

    return Expense.find({ tripId }).sort({ expenseDate: -1, createdAt: -1 });
};

export const getExpenseById = async (expenseId) => {
    if (!mongoose.isObjectIdOrHexString(expenseId)) {
        throw createError("Invalid expense ID");
    }

    const expense = await Expense.findById(expenseId);

    if (!expense) {
        throw createError("Expense not found", 404);
    }

    return expense;
};

export const updateExpense = async (expenseId, updateData) => {
    const expense = await getExpenseById(expenseId);
    const trip = await getTripOrThrow(expense.tripId);
    await ensureNoActiveSettlements(expense.tripId);
    const description = updateData.description ?? expense.description;
    const amount = updateData.amount ?? expense.amount;
    const category = updateData.category ?? expense.category ?? "Other";
    const expenseDate = updateData.expenseDate !== undefined
        ? updateData.expenseDate
        : expense.expenseDate ?? expense.createdAt;

    const { paidBy, participants } = await validateParticipants(
        trip,
        updateData.paidBy ?? expense.paidBy,
        updateData.participants ?? expense.participants
    );

    if (typeof description !== "string" || !description.trim()) {
        throw createError("Expense description is required");
    }

    const validatedCategory = validateCategory(category);
    const validatedDate = validateExpenseDate(expenseDate);
    const splits = calculateEqualSplits(amount, participants);

    expense.description = description.trim();
    expense.amount = amount;
    expense.category = validatedCategory;
    expense.expenseDate = validatedDate;
    expense.paidBy = paidBy;
    expense.participants = participants;
    expense.splits = splits;

    await expense.save();

    return expense;
};

export const deleteExpense = async (expenseId) => {
    const expense = await getExpenseById(expenseId);

    await ensureNoActiveSettlements(expense.tripId);

    await expense.deleteOne();

    return expense;
};
