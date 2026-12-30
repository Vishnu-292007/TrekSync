import mongoose from "mongoose";
import { sendMessage, deleteMessage } from "../services/message.service.js";
import { verifyGroupMembership } from "../services/group.service.js";

export async function emitToGroup(io, groupId, event, data) {

    const room = `group:${groupId.toLowerCase()}`;

    const sockets = await io.in(room).fetchSockets();

    const membershipChecks = new Map();

    await Promise.all(sockets.map(async (recipient) => {

        const userId = recipient.data.userId;

        if (!membershipChecks.has(userId)) {
            membershipChecks.set(
                userId,
                verifyGroupMembership(groupId, userId)
            );
        }

        try {
            await membershipChecks.get(userId);

        } catch (error) {

            if (
                error.statusCode === 403 ||
                error.statusCode === 404
            ) {
                await recipient.leave(room);
                recipient.emit("group:access-lost", { groupId });
            }

            return;
        }

        if (
            recipient.rooms.has(room) &&
            Date.now() < recipient.data.expiresAt
        ) {
            recipient.emit(event, data);
        }
    }));
}

export function registerMessageHandlers(io, socket) {

    socket.on("message:send", async (data, callback) => {

        const respond = typeof callback === "function"
            ? callback
            : () => { };

        const { groupId, content, mediaId } = data ?? {};

        const senderId = socket.data.userId;

        if (
            typeof groupId !== "string" ||
            !mongoose.isObjectIdOrHexString(groupId)
        ) {
            return respond({
                success: false,
                message: "Invalid group ID"
            });
        }

        if (Date.now() >= socket.data.expiresAt) {
            return socket.disconnect(true);
        }

        const normalizedGroupId = groupId.toLowerCase();

        const room = `group:${normalizedGroupId}`;

        if (!socket.rooms.has(room)) {
            return respond({
                success: false,
                message: "Join the group room first",
                error: {
                    code: "ROOM_NOT_JOINED"
                }
            });
        }

        let message;

        try {
            message = await sendMessage(
                normalizedGroupId,
                senderId,
                content,
                mediaId
            );

        } catch (error) {
            return respond({
                success: false,
                message: error.publicMessage ||
                    "Unable to send message",
                error: {
                    code: error.publicCode ||
                        "MESSAGE_SEND_FAILED"
                }
            });
        }

        respond({
            success: true,
            message: "Message sent successfully",
            data: message
        });

        try {
            await emitToGroup(
                io,
                normalizedGroupId,
                "message:new",
                {
                    groupId: normalizedGroupId,
                    message
                }
            );

        } catch (error) {
            console.error(
                "Message delivery failed:",
                error.name
            );
        }
    });

    socket.on("message:delete", async (data, callback) => {
        const respond = typeof callback === "function" ? callback : () => {};

        if (Date.now() >= socket.data.expiresAt) {
            return socket.disconnect(true);
        }

        let deleted;
        try {
            deleted = await deleteMessage(data?.messageId, socket.data.userId);
        } catch (error) {
            return respond({
                success: false,
                message: error.publicMessage || "Unable to delete message",
                error: { code: error.publicCode || "MESSAGE_DELETE_FAILED" }
            });
        }

        respond({ success: true, data: deleted });

        try {
            await emitToGroup(io, deleted.groupId, "message:deleted", deleted);
        } catch (error) {
            console.error("Deletion notification failed:", error.name);
        }
    });
}
