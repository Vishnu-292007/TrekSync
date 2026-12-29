import mongoose from "mongoose";

const tripSchema = new mongoose.Schema({
    groupId: {
        type: String,
        required: true
    },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String
    },
    destination: {
        type: mongoose.Schema.Types.Mixed
    },
    startDate: {
        type: Date
    },
    endDate: {
        type: Date
    },
    createdBy: {
        type: String,
        required: true
    },
    // The creator participates implicitly, including on trips created before this field.
    participantIds: {
        type: [String],
        default: [],
        select: false
    },
    status: {
        type: String,
        enum: ["planned", "ongoing", "active", "completed", "cancelled"],
        default: "planned"
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Trip = mongoose.model("Trip", tripSchema);

export default Trip;
