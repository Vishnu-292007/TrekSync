import { sendMessage, getMessages, deleteMessage } from "../services/message.service.js";
import { emitToGroup } from "../socket/message.socket.js";

function broadcastGroupEvent(req, groupId, event, data) {
    const io = req.app.get("io");
    if (!io) return;

    // The database write has succeeded, so delivery failures must not change the HTTP response.
    emitToGroup(io, groupId, event, data).catch((error) => {
        console.error("Real-time delivery failed:", event, error.name);
    });
}

export async function sendMessageController(req, res, next) {
    try {
        const { groupId } = req.params;
        const { content, mediaId } = req.body ?? {};

        const senderId = req.userId;

        const message = await sendMessage(
            groupId,
            senderId,
            content,
            mediaId,
        );

        broadcastGroupEvent(req, groupId, "message:new", { groupId, message });

        return res.status(201).json({
            success: true,
            message: "Message sent successfully",
            data: message
        });
    } catch (error) {
        return next(error);
    }
}

export async function getMessagesController(req, res, next) {
    try {
        const { groupId } = req.params;
        const { cursor, limit } = req.query;

        const userId = req.userId;

        const result = await getMessages(
            groupId,
            userId,
            cursor ?? null,
            limit === undefined ? 20 : Number(limit)
        );

        return res.status(200).json({
            success: true,
            message: "Messages retrieved successfully",
            data: result
        });
    } catch (error) {
        return next(error);
    }
}

export async function deleteMessageController(req, res, next) {
    try {
        const { messageId } = req.params;
        const userId = req.userId;

        const result = await deleteMessage(
            messageId,
            userId
        );

        broadcastGroupEvent(req, result.groupId, "message:deleted", result);

        return res.status(200).json({
            success: true,
            message: "Message deleted successfully",
            data: result
        })
    } catch (error) {
        return next(error);
    }
}
