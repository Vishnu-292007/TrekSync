import mongoose from "mongoose";

export const pendingUploadSeconds = 15 * 60;

const mediaSchema = new mongoose.Schema({
    groupId: {
        type: String,
        required: true,
        lowercase: true,
        match: /^[a-f0-9]{24}$/
    },

    uploadedBy: {
        type: String,
        required: true,
        lowercase: true,
        match: /^[a-f0-9]{24}$/
    },

    storageKey: {
        type: String,
        required: true,
        unique: true,
        select: false
    },

    originalName: {
        type: String,
        required: true,
        trim: true
    },

    mimeType: {
        type: String,
        required: true,
        enum: [
            "image/jpeg",
            "image/png",
            "image/webp"
        ]
    },

    sizeBytes: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isSafeInteger
    },

    thumbnailKey: {
        type: String,
        select: false
    },

    status: {
        type: String,
        enum: ["pending", "ready", "failed"],
        default: "pending",
        required: true
    }

}, {
    timestamps: true,
    collection: "media"
});

// Incomplete reservations expire independently of the stored originals.
mediaSchema.index({ createdAt: 1 }, {
    expireAfterSeconds: pendingUploadSeconds,
    partialFilterExpression: { status: "pending" }
});

mediaSchema.index({
    groupId: 1,
    status: 1,
    createdAt: -1,
    _id: -1
});

const Media = mongoose.model("Media", mediaSchema);

export default Media;
