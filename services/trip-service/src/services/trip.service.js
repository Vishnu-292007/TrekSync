import Trip from "../models/trip.model.js";

const allowedStatuses = [
    "planned",
    "ongoing",
    "completed",
    "cancelled"
];

const validateStatus = (status) => {
    if (status !== undefined && !allowedStatuses.includes(status)) {
        const error = new Error(
            `Invalid trip status. Allowed values: ${allowedStatuses.join(", ")}`
        );
        error.statusCode = 400;
        throw error;
    }
};

export const createTrip = async (tripData) => {
    const { startDate, endDate } = tripData;

    if (!startDate || !endDate) {
        const error = new Error("Start date and end date are required");
        error.statusCode = 400;
        throw error;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        const error = new Error("Invalid trip date");
        error.statusCode = 400;
        throw error;
    }

    if (start >= end) {
        const error = new Error("End date must be after start date");
        error.statusCode = 400;
        throw error;
    }

    validateStatus(tripData.status);

    const trip = await Trip.create(tripData);

    return trip;
};

export const getTripsByGroup = async (groupId) => {
    const trips = await Trip.find({ groupId });

    return trips;
};

export const getTripById = async (tripId) => {
const trip = await Trip.findById(tripId).select("+participantIds");
    if (!trip) {
        const error = new Error("Trip not found");
        error.statusCode = 404;
        throw error;
    }

    return trip;
};

export const updateTrip = async (tripId, updateData) => {
    const trip = await Trip.findById(tripId);

    if (!trip) {
        const error = new Error("Trip not found");
        error.statusCode = 404;
        throw error;
    }

    validateStatus(updateData.status);

    const allowedFields = [
        "title",
        "description",
        "destination",
        "startDate",
        "endDate",
        "status"
    ];

    for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
            trip[field] = updateData[field];
        }
    }

    if (trip.startDate && trip.endDate) {
        if (new Date(trip.startDate) >= new Date(trip.endDate)) {
            const error = new Error("End date must be after start date");
            error.statusCode = 400;
            throw error;
        }
    }

    await trip.save();

    return trip;
};

export const deleteTrip = async (tripId) => {
    const trip = await Trip.findByIdAndDelete(tripId);

    if (!trip) {
        const error = new Error("Trip not found");
        error.statusCode = 404;
        throw error;
    }

    return trip;
};
