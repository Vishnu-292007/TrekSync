import Message from "../models/message.model.js";
import Media from "../models/media.model.js";
import { getOrCreateGroupConversation } from "./conversation.service.js";
import mongoose from "mongoose";
import Conversation from "../models/conversation.model.js";
import { verifyGroupMembership } from "./group.service.js";

export async function sendMessage(groupId, senderId, content, mediaId) {

    const attachment = mediaId !== undefined;
    if (attachment && (typeof mediaId !== "string" || !mongoose.isObjectIdOrHexString(mediaId))) {
        throw Object.assign(new Error("Invalid attachment"), {
            statusCode: 400, publicCode: "INVALID_MEDIA_ID", publicMessage: "Invalid attachment"
        });
    }
    if (attachment && content === undefined) content = "";
    if (typeof content !== "string" || (!attachment && !content.trim())) {
        const error = new Error("Message cannot be empty");
        error.statusCode = 400;
        error.publicMessage = error.message;
        error.publicCode = "EMPTY_MESSAGE";

        throw error;
    }

    const conversation = await getOrCreateGroupConversation(groupId, senderId);

    if (attachment && !await Media.exists({
        _id: mediaId, groupId: groupId.toLowerCase(), uploadedBy: senderId.toLowerCase(), status: "ready"
    })) {
        throw Object.assign(new Error("Attachment unavailable"), {
            statusCode: 404, publicCode: "MEDIA_NOT_FOUND", publicMessage: "Attachment unavailable"
        });
    }

    const message = await Message.create({
        conversationId: conversation._id,
        senderId,
        messageType: attachment ? "media" : "text",
        ...(attachment && { mediaId: mediaId.toLowerCase() }),
        content: content.trim()
    });

    return message;
}

export async function getMessages(groupId, userId, cursor = null, limit = 20) {

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        const error = new Error("Invalid message limit");

        error.statusCode = 400;
        error.publicMessage = error.message;
        error.publicCode = "INVALID_LIMIT";

        throw error;
    }

    const conversation = await getOrCreateGroupConversation(groupId, userId);

    const filter = {
        conversationId: conversation._id
    };

    if (cursor) {
        if (!mongoose.isObjectIdOrHexString(cursor)) {
            const error = new Error("Invalid message cursor");

            error.statusCode = 400;
            error.publicMessage = error.message;
            error.publicCode = "INVALID_CURSOR";

            throw error;
        }

        const previousMessage = await Message.findOne({
            _id: cursor,
            conversationId: conversation._id
        }).lean();

        if (!previousMessage) {
            const error = new Error("Message cursor not found");

            error.statusCode = 400;
            error.publicMessage = error.message;
            error.publicCode = "INVALID_CURSOR";

            throw error;
        }

        filter.$or = [
            {
                createdAt: { $lt: previousMessage.createdAt }
            },
            {
                createdAt: previousMessage.createdAt,
                _id: { $lt: previousMessage._id }
            }
        ];
    }

    const messages = await Message.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit + 1)
        .lean();

    const hasMore = messages.length > limit;
    if (hasMore) {
        messages.pop();
    }

    const nextCursor = hasMore ? messages[messages.length - 1]._id : null;
    return {
        messages: messages.reverse(),
        hasMore,
        nextCursor
    };
}

export async function deleteMessage(messageId, userId) {
    if (!mongoose.isObjectIdOrHexString(messageId)) {
        const error = new Error("Invalid message ID");

        error.statusCode = 400;
        error.publicMessage = error.message;
        error.publicCode = "INVALID_MESSAGE_ID";

        throw error;
    }

    const message = await Message.findById(messageId);

    if (!message) {
        const error = new Error("Message not found");

        error.statusCode = 404;
        error.publicMessage = error.message;
        error.publicCode = "MESSAGE_NOT_FOUND";

        throw error;
    }

    const conversation = await Conversation.findById(message.conversationId);

    if (!conversation || conversation.type !== "group") {
        const error = new Error("Group conversation not found");

        error.statusCode = 404;
        error.publicMessage = error.message;
        error.publicCode = "CONVERSATION_NOT_FOUND";

        throw error;
    }

    await verifyGroupMembership(conversation.groupId, userId);

    if (message.senderId !== userId) {
        const error = new Error("You cannot delete another user's message");

        error.statusCode = 403;
        error.publicMessage = error.message;
        error.publicCode = "DELETE_NOT_ALLOWED";

        throw error;
    }

    const deletedMessage = await Message.findOneAndDelete({
        _id: messageId,
        senderId: userId,
        conversationId: conversation._id
    });

    if (!deletedMessage) {
        const error = new Error("Message not found");

        error.statusCode = 404;
        error.publicMessage = error.message;
        error.publicCode = "MESSAGE_NOT_FOUND";

        throw error;
    }

    return {
        messageId: deletedMessage._id,
        conversationId: conversation._id,
        groupId: conversation.groupId
    };

}
