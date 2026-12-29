import express from "express";

import {
    createExpenseController,
    getExpensesByTripController,
    getExpenseController,
    updateExpenseController,
    deleteExpenseController
} from "../controllers/expense.controller.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.post(
    "/trips/:tripId/expenses",
    authMiddleware,
    createExpenseController
);

router.get(
    "/trips/:tripId/expenses",
    authMiddleware,
    getExpensesByTripController
);

router.get(
    "/expenses/:expenseId",
    authMiddleware,
    getExpenseController
);

router.patch(
    "/expenses/:expenseId",
    authMiddleware,
    updateExpenseController
);

router.delete(
    "/expenses/:expenseId",
    authMiddleware,
    deleteExpenseController
);

export default router;
