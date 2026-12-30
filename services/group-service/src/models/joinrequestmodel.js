import mongoose from "mongoose";

const joinRequestSchema = new mongoose.Schema({
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Group",
        required: true
    },

    requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    status: {
        type: String,
        enum: ["pending", "approved", "rejected", "cancelled"],
        default: "pending",
        required: true
    },

    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
    }
}, {
    timestamps: true
});

joinRequestSchema.index(
    { groupId: 1, requestedBy: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: "pending"
        }
    }
);

joinRequestSchema.index({
    groupId: 1,
    status: 1,
    createdAt: -1
});

joinRequestSchema.index({ requestedBy: 1, status: 1, groupId: 1 });

const JoinRequest = mongoose.model(
    "JoinRequest",
    joinRequestSchema
);

export default JoinRequest;
