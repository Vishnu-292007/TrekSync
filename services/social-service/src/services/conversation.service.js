import Conversation from "../models/conversation.model.js";
import { verifyGroupMembership } from "./group.service.js";

export async function getOrCreateGroupConversation(groupId, userId) {
    await verifyGroupMembership(groupId, userId);

    const group = { type: "group", groupId };
    return Conversation.findOneAndUpdate(
        group,
        { $setOnInsert: group },
        {
            upsert: true,
            returnDocument: "after",
            runValidators: true,
            setDefaultsOnInsert: true
        }
    );
}
