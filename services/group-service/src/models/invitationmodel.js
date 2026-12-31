import mongoose from "mongoose";

const invitationSchema = new mongoose.Schema({
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Group",
        required: true
    },

    invitedBy: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    invitedUser: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    expiresAt: Date,
    status: {
        type: String,
        enum: ["pending", "accepted", "rejected", "cancelled", "expired"],
        default: "pending",
        required: true
    }
}, {
    timestamps: true
});

invitationSchema.index(
    { groupId: 1, invitedUser: 1 },
    {
        unique: true,
        partialFilterExpression: { status: "pending" }
    }
);

invitationSchema.index({
    invitedUser: 1,
    status: 1,
    createdAt: -1
});

const Invitation = mongoose.model("Invitation", invitationSchema);

export default Invitation;