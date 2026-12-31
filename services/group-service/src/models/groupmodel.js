import mongoose from "mongoose";

const memberSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    role: {
        type: String,
        enum: ["admin", "member", "owner"],
        default: "member",
        required: true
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
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        trim: true,
        maxlength: 1000
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    visibility: {
        type: String,
        enum: ["public", "private"],
        default: "private",
        required: true
    },
    joinPolicy: { type: String, enum: ["approval", "direct"], default: "approval" },
    maxMembers: {
        type: Number,
        default: 100,
        required: true,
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

groupSchema.index({ "members.userId": 1 });
groupSchema.index({ visibility: 1 });

const Group = mongoose.model("Group", groupSchema);

export default Group;