import { sendMessage, getMessages, deleteMessage } from "../services/message.service.js";

export async function sendMessageController(req, res, next) {
    try {
        const { groupId } = req.params;
        const { content } = req.body ?? {};

        const senderId = req.userId;

        const message = await sendMessage(
            groupId,
            senderId,
            content,
        );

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

        return res.status(200).json({
            success: true,
            message: "Message deleted successfully",
            data: result
        })
    } catch (error) {
        return next(error);
    }
}