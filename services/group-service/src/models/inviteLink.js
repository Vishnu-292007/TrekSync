import mongoose from "mongoose";

const schema = new mongoose.Schema({
    groupId: { type: mongoose.Schema.Types.ObjectId, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ["active", "used", "revoked"], default: "active" },
    usedBy: mongoose.Schema.Types.ObjectId
}, { timestamps: true });
schema.index({ groupId: 1, status: 1, expiresAt: 1 });

export default mongoose.model("InviteLink", schema);
