import mongoose from "mongoose";
import { verifyGroupMembership } from "../services/group.service.js";

export function registerGroupHandlers(socket) {

    const pendingJoins = new Map();

    socket.on("group:join", async (data, callback) => {

        const respond = typeof callback === "function"
            ? callback
            : () => { };

        const groupId = data?.groupId;
        const userId = socket.data.userId;

        if (
            typeof groupId !== "string" ||
            !mongoose.isObjectIdOrHexString(groupId)
        ) {
            return respond({
                success: false,
                message: "Invalid group ID"
            });
        }

        const room = `group:${groupId.toLowerCase()}`;
        const attempt = Symbol();

        pendingJoins.set(room, attempt);

        try {
            await verifyGroupMembership(groupId, userId);

            if (
                !socket.connected ||
                pendingJoins.get(room) !== attempt
            ) {
                return respond({
                    success: false,
                    message: "Join request cancelled"
                });
            }

            if (Date.now() >= socket.data.expiresAt) {
                return socket.disconnect(true);
            }

            await socket.join(room);

            return respond({
                success: true,
                message: "Joined group successfully",
                data: { groupId }
            });

        } catch (error) {
            return respond({
                success: false,
                message: error.publicMessage ||
                    "Unable to join group",
                error: {
                    code: error.publicCode ||
                        "GROUP_JOIN_FAILED"
                }
            });
        } finally {
            if (pendingJoins.get(room) === attempt) {
                pendingJoins.delete(room);
            }
        }
    });

    socket.on("group:leave", async (data, callback) => {

        const respond = typeof callback === "function"
            ? callback
            : () => { };

        const groupId = data?.groupId;

        if (
            typeof groupId !== "string" ||
            !mongoose.isObjectIdOrHexString(groupId)
        ) {
            return respond({
                success: false,
                message: "Invalid group ID"
            });
        }

        const room = `group:${groupId.toLowerCase()}`;

        pendingJoins.delete(room);

        try {
            await socket.leave(room);

            return respond({
                success: true,
                message: "Left group successfully",
                data: { groupId }
            });

        } catch (error) {
            return respond({
                success: false,
                message: "Unable to leave group"
            });
        }
    });
}