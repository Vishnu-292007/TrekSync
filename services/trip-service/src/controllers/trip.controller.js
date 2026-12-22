
import {
    createTrip,
    getTripsByGroup,
    getTripById,
    updateTrip,
    deleteTrip
} from "../services/trip.service.js";

import { validateGroupMembership } from "../grpc/groupClient.js";
import grpc from "@grpc/grpc-js";

export const createTripController = async (req, res, next) => {
    try {
        const { groupId } = req.params;
        const userId = req.userId;

        const membership = await validateGroupMembership(
            groupId,
            userId
        );

        if (!membership.group_exists) {
            const error = new Error("Group not found");
            error.statusCode = 404;
            throw error;
        }

        if (!membership.is_member) {
            const error = new Error(
                "User is not a member of this group"
            );
            error.statusCode = 403;
            throw error;
        }

        const tripData = {
            ...req.body,
            groupId,
            createdBy: userId
        };

        const trip = await createTrip(tripData);

        res.status(201).json({
            success: true,
            message: "Trip created successfully",
            data: trip
        });

    } catch (error) {
        if (error.code === grpc.status.INVALID_ARGUMENT) {
            error.statusCode = 400;
        } else if (error.code === grpc.status.DEADLINE_EXCEEDED) {
            error.statusCode = 504;
        } else if (
            error.code !== undefined &&
            error.statusCode === undefined
        ) {
            error.statusCode = 503;
            error.message = "Group Service is unavailable";
        }

        next(error);
    }
};

export const getTripsByGroupController = async (req, res) => {
    const { groupId } = req.params;

    const trips = await getTripsByGroup(groupId);

    res.status(200).json({
        success: true,
        message: "Trips retrieved successfully",
        data: trips
    });
};

export const getTripByIdController = async (req, res) => {
    const { tripId } = req.params;

    const trip = await getTripById(tripId);

    res.status(200).json({
        success: true,
        message: "Trip retrieved successfully",
        data: trip
    });
};

export const updateTripController = async (req, res) => {
    const { tripId } = req.params;

    const trip = await updateTrip(tripId, req.body);

    res.status(200).json({
        success: true,
        message: "Trip updated successfully",
        data: trip
    });
};

export const deleteTripController = async (req, res) => {
    const { tripId } = req.params;

    await deleteTrip(tripId);

    res.status(200).json({
        success: true,
        message: "Trip deleted successfully",
        data: null
    });
};
