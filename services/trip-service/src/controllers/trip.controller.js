
import {
    createTrip,
    getTripsByGroup,
    getTripById,
    updateTrip,
    deleteTrip
} from "../services/trip.service.js";

export const createTripController = async (req, res) => {
    const { groupId } = req.params;

    const tripData = {
        ...req.body,
        groupId,
        createdBy: req.userId
    };

    const trip = await createTrip(tripData);

    res.status(201).json({
        success: true,
        message: "Trip created successfully",
        data: trip
    });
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
