import {
    createTrip,
    getTripsByGroup,
    getTripById,
    updateTrip,
    deleteTrip
} from "../services/trip.service.js";

import {
    authorizeGroupAccess,
    handleAuthorizationError
} from "../utils/tripAuthorization.js";

export const createTripControllerSet = ({
    createTrip,
    getTripsByGroup,
    getTripById,
    updateTrip,
    deleteTrip,
    authorizeGroupAccess,
    handleAuthorizationError
}) => {
    const createTripController = async (req, res, next) => {
        try {
            const { groupId } = req.params;
            const userId = req.userId;

            await authorizeGroupAccess(groupId, userId);

            const { title, description, destination, startDate, endDate, status } = req.body ?? {};
            const tripData = {
                title,
                description,
                destination,
                startDate,
                endDate,
                status,
                groupId: groupId.toLowerCase(),
                createdBy: userId
            };

            const trip = await createTrip(tripData);

            res.status(201).json({
                success: true,
                message: "Trip created successfully",
                data: trip
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const getTripsByGroupController = async (req, res, next) => {
        try {
            const { groupId } = req.params;

            await authorizeGroupAccess(groupId, req.userId);

            const trips = await getTripsByGroup(groupId);

            res.status(200).json({
                success: true,
                message: "Trips retrieved successfully",
                data: trips
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const getTripByIdController = async (req, res, next) => {
        try {
            const { tripId } = req.params;
            const trip = await getTripById(tripId);

            await authorizeGroupAccess(trip.groupId, req.userId);

            res.status(200).json({
                success: true,
                message: "Trip retrieved successfully",
                data: trip
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const updateTripController = async (req, res, next) => {
        try {
            const { tripId } = req.params;
            const existingTrip = await getTripById(tripId);

            await authorizeGroupAccess(
                existingTrip.groupId,
                req.userId,
                ["owner", "admin"]
            );

            const trip = await updateTrip(tripId, req.body);

            res.status(200).json({
                success: true,
                message: "Trip updated successfully",
                data: trip
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    const deleteTripController = async (req, res, next) => {
        try {
            const { tripId } = req.params;
            const existingTrip = await getTripById(tripId);

            await authorizeGroupAccess(
                existingTrip.groupId,
                req.userId,
                ["owner"]
            );

            await deleteTrip(tripId);

            res.status(200).json({
                success: true,
                message: "Trip deleted successfully",
                data: null
            });
        } catch (error) {
            next(handleAuthorizationError(error));
        }
    };

    return {
        createTripController,
        getTripsByGroupController,
        getTripByIdController,
        updateTripController,
        deleteTripController
    };
};

const controllers = createTripControllerSet({
    createTrip,
    getTripsByGroup,
    getTripById,
    updateTrip,
    deleteTrip,
    authorizeGroupAccess,
    handleAuthorizationError
});

export const {
    createTripController,
    getTripsByGroupController,
    getTripByIdController,
    updateTripController,
    deleteTripController
} = controllers;
