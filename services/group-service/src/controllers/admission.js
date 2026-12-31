import mongoose from "mongoose";
import { randomBytes, createHash } from "node:crypto";
import Group from "../models/groupmodel.js";
import InviteLink from "../models/inviteLink.js";
import Invitation from "../models/invitationmodel.js";
import JoinRequest from "../models/joinrequestmodel.js";

const digest = token => createHash("sha256").update(token).digest("hex");
function fail(statusCode, message) {
    throw Object.assign(new Error(message), { statusCode });
}

async function lockGroup(req, session) {
    const group = await Group.findOneAndUpdate({
        _id: req.group._id,
        members: { $elemMatch: { userId: req.userId, role: { $in: ["owner", "admin"] } } }
    }, { $inc: { __v: 1 } }, { session });
    if (!group) fail(403, "Group management permission required");
}

export async function createLink(req, res) {
    const token = randomBytes(32).toString("base64url");
    const link = await mongoose.connection.transaction(async session => {
        await lockGroup(req, session);
        return new InviteLink({
            groupId: req.group._id, createdBy: req.userId, tokenHash: digest(token),
            expiresAt: new Date(Date.now() + 86400000)
        }).save({ session });
    });
    res.set("Cache-Control", "no-store").status(201).json({
        success: true, message: "Invitation link created",
        data: { _id: link._id, expiresAt: link.expiresAt, token }
    });
}

export async function listLinks(req, res) {
    const data = await InviteLink.find({
        groupId: req.group._id, status: "active", expiresAt: { $gt: new Date() }
    }).select("_id createdAt expiresAt").sort({ createdAt: -1 }).lean();
    res.set("Cache-Control", "no-store").json({ success: true, message: "Active invitation links", data });
}

export async function revokeLink(req, res) {
    const { linkId } = req.params;
    if (!mongoose.isObjectIdOrHexString(linkId)) fail(400, "Invalid link ID");
    await mongoose.connection.transaction(async session => {
        await lockGroup(req, session);
        const row = await InviteLink.findOneAndUpdate({
            _id: linkId, groupId: req.group._id, status: "active", expiresAt: { $gt: new Date() }
        }, { $set: { status: "revoked" } }, { session });
        if (!row) fail(404, "Active invitation link not found");
    });
    res.json({ success: true, message: "Invitation link revoked" });
}

// The same conditional write serializes every competing path to the last seat.
async function admit(groupId, userId, session, direct) {
    const group = await Group.findById(groupId).session(session);
    if (!group) fail(404, "Group not found");
    if (direct && (group.visibility !== "public" || group.joinPolicy !== "direct")) {
        fail(403, "Direct joining is unavailable");
    }
    if (group.members.some(m => m.userId.equals(userId))) fail(409, "Already a group member");
    const result = await Group.updateOne({
        _id: groupId, "members.userId": { $ne: userId },
        ...(direct && { visibility: "public", joinPolicy: "direct" }),
        $expr: { $lt: [{ $size: "$members" }, "$maxMembers"] }
    }, { $push: { members: { userId, role: "member" } } }, { session, runValidators: true });
    if (!result.modifiedCount) fail(409, "Group is full or membership changed");
    await Invitation.updateMany({ groupId, invitedUser: userId, status: "pending" },
        { $set: { status: "cancelled" } }, { session });
    await JoinRequest.updateMany({ groupId, requestedBy: userId, status: "pending" },
        { $set: { status: "cancelled" } }, { session });
    return { groupId };
}

export async function joinDirect(req, res) {
    const { groupId } = req.params;
    if (!mongoose.isObjectIdOrHexString(groupId)) fail(400, "Invalid group ID");
    const data = await mongoose.connection.transaction(session => admit(groupId, req.userId, session, true));
    res.json({ success: true, message: "Joined group", data });
}

export async function redeemLink(req, res) {
    const token = req.body?.token;
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token) || Object.keys(req.body).length !== 1) {
        fail(400, "Invalid invitation link");
    }
    const data = await mongoose.connection.transaction(async session => {
        const link = await InviteLink.findOneAndUpdate({
            tokenHash: digest(token), status: "active", expiresAt: { $gt: new Date() }
        }, { $set: { status: "used", usedBy: req.userId } }, { session });
        if (!link) fail(410, "Invitation link has expired, was revoked or was used");
        return admit(link.groupId, req.userId, session, false);
    });
    res.json({ success: true, message: "Joined group", data });
}
