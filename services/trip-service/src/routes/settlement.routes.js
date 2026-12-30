import express from "express";

import {
    getTripBalancesController,
    getTripSettlementsController,
    createSettlementController,
    confirmSettlementController,
    cancelSettlementController
} from "../controllers/settlement.controller.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.get(
    "/trips/:tripId/balances",
    authMiddleware,
    getTripBalancesController
);

router.get(
    "/trips/:tripId/settlements",
    authMiddleware,
    getTripSettlementsController
);

router.post(
    "/trips/:tripId/settlements",
    authMiddleware,
    createSettlementController
);

router.patch(
    "/settlements/:settlementId/confirm",
    authMiddleware,
    confirmSettlementController
);

router.patch(
    "/settlements/:settlementId/cancel",
    authMiddleware,
    cancelSettlementController
);

export default router;