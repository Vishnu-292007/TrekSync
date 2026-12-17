import mongoose from "mongoose";

const memberSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    role: {
        type: String,
        enum: ["admin", "member", "owner"],
        default: "member"
    },
    joinedAt: {
        type: Date,
        default: Date.now
    }
});

const groupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    visibility: {
        type: String,
        enum: ["public", "private"],
        default: "private"
    },
    maxMembers: {
        type: Number,
        default: 100,
        min: 2,
        max: 100,
        validate: {
            validator: Number.isInteger,
            message: "Maximum members must be an integer"
        }
    },
    members: [memberSchema]
}, {
    timestamps: true
});

const Group = mongoose.model("Group", groupSchema);

export default Group;