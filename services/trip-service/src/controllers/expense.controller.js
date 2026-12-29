import {
    createExpense,
    getExpensesByTrip,
    getExpenseById,
    updateExpense,
    deleteExpense
} from "../services/expense.service.js";

import { getTripById } from "../services/trip.service.js";

import {
    authorizeGroupAccess,
    handleAuthorizationError
} from "../utils/tripAuthorization.js";

export const createExpenseControllerSet = ({
    createExpense,
    getExpensesByTrip,
    getExpenseById,
    updateExpense,
    deleteExpense,
    getTripById,
    authorizeGroupAccess,
    handleAuthorizationError
}) => {
    const createExpenseController = async (req, res, next) => {
        try {
            const trip = await getTripById(req.params.tripId);

            await authorizeGroupAccess(trip.groupId, req.userId);

            const expense = await createExpense(req.params.tripId, {
                ...req.body,
                createdBy: req.userId
            });

            res.status(201).json({
                success: true,
                message: "Expense created successfully",
                data: expense
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const getExpensesByTripController = async (req, res, next) => {
        try {
            const trip = await getTripById(req.params.tripId);

            await authorizeGroupAccess(trip.groupId, req.userId);

            const expenses = await getExpensesByTrip(req.params.tripId);

            res.status(200).json({
                success: true,
                message: "Expenses retrieved successfully",
                data: expenses
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const getExpenseController = async (req, res, next) => {
        try {
            const expense = await getExpenseById(req.params.expenseId);

            await authorizeGroupAccess(expense.groupId, req.userId);

            res.status(200).json({
                success: true,
                message: "Expense retrieved successfully",
                data: expense
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const updateExpenseController = async (req, res, next) => {
        try {
            const existingExpense = await getExpenseById(req.params.expenseId);

            await authorizeGroupAccess(
                existingExpense.groupId,
                req.userId,
                ["owner", "admin"]
            );

            const expense = await updateExpense(
                req.params.expenseId,
                req.body
            );

            res.status(200).json({
                success: true,
                message: "Expense updated successfully",
                data: expense
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const deleteExpenseController = async (req, res, next) => {
        try {
            const existingExpense = await getExpenseById(req.params.expenseId);

            await authorizeGroupAccess(
                existingExpense.groupId,
                req.userId,
                ["owner"]
            );

            await deleteExpense(req.params.expenseId);

            res.status(200).json({
                success: true,
                message: "Expense deleted successfully",
                data: null
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    return {
        createExpenseController,
        getExpensesByTripController,
        getExpenseController,
        updateExpenseController,
        deleteExpenseController
    };
};

const controllers = createExpenseControllerSet({
    createExpense,
    getExpensesByTrip,
    getExpenseById,
    updateExpense,
    deleteExpense,
    getTripById,
    authorizeGroupAccess,
    handleAuthorizationError
});

export const {
    createExpenseController,
    getExpensesByTripController,
    getExpenseController,
    updateExpenseController,
    deleteExpenseController
} = controllers;
