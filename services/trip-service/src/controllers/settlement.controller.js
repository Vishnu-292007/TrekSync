import {
    getTripBalances,
    getTripSettlements,
    createSettlement,
    confirmSettlement,
    cancelSettlement
} from "../services/settlement.service.js";

import { getTripById } from "../services/trip.service.js";

import {
    authorizeGroupAccess,
    handleAuthorizationError
} from "../utils/tripAuthorization.js";

export const createSettlementControllerSet = ({
    getTripBalances,
    getTripSettlements,
    createSettlement,
    confirmSettlement,
    cancelSettlement,
    getTripById,
    authorizeGroupAccess,
    handleAuthorizationError
}) => {

    const getTripBalancesController = async (req, res, next) => {
        try {
            const trip = await getTripById(req.params.tripId);

            await authorizeGroupAccess(trip.groupId, req.userId);

            const result = await getTripBalances(req.params.tripId);

            res.status(200).json({
                success: true,
                message: "Trip balances retrieved successfully",
                data: result
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const getTripSettlementsController = async (req, res, next) => {
        try {
            const trip = await getTripById(req.params.tripId);

            await authorizeGroupAccess(trip.groupId, req.userId);

            const settlements = await getTripSettlements(req.params.tripId);

            res.status(200).json({
                success: true,
                message: "Settlements retrieved successfully",
                data: settlements
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const createSettlementController = async (req, res, next) => {
        try {
            const trip = await getTripById(req.params.tripId);

            await authorizeGroupAccess(trip.groupId, req.userId);

            const settlement = await createSettlement(
                req.params.tripId,
                {
                    ...req.body,
                    fromUserId: req.userId,
                    createdBy: req.userId
                }
            );

            res.status(201).json({
                success: true,
                message: "Settlement created successfully",
                data: settlement
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const confirmSettlementController = async (req, res, next) => {
        try {
            const settlement = await confirmSettlement(
                req.params.settlementId,
                req.userId
            );

            res.status(200).json({
                success: true,
                message: "Settlement confirmed successfully",
                data: settlement
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const cancelSettlementController = async (req, res, next) => {
        try {
            const settlement = await cancelSettlement(
                req.params.settlementId,
                req.userId
            );

            res.status(200).json({
                success: true,
                message: "Settlement cancelled successfully",
                data: settlement
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    return {
        getTripBalancesController,
        getTripSettlementsController,
        createSettlementController,
        confirmSettlementController,
        cancelSettlementController
    };
};

const controllers = createSettlementControllerSet({
    getTripBalances,
    getTripSettlements,
    createSettlement,
    confirmSettlement,
    cancelSettlement,
    getTripById,
    authorizeGroupAccess,
    handleAuthorizationError
});

export const {
    getTripBalancesController,
    getTripSettlementsController,
    createSettlementController,
    confirmSettlementController,
    cancelSettlementController
} = controllers;