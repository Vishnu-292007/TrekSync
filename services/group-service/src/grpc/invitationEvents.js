import grpc from "@grpc/grpc-js";
import Outbox from "../models/outbox.model.js";
import Invitation from "../models/invitationmodel.js";

export async function checkInvitationEvents({ request }, done) {
    const { recipient_id, event_ids } = request;
    if (!/^[a-f0-9]{24}$/i.test(recipient_id) || !Array.isArray(event_ids) ||
        !event_ids.length || event_ids.length > 100 ||
        event_ids.some(id => !/^[a-f0-9-]{36}$/i.test(id))) {
        return done({ code: grpc.status.INVALID_ARGUMENT, message: "Invalid invitation batch" });
    }
    try {
        const events = await Outbox.find({
            eventId: { $in: event_ids }, "data.recipientId": recipient_id,
            eventType: "group.invitation.created"
        }).select("eventId data").lean();
        const rows = await Invitation.find({
            _id: { $in: events.map(e => e.data.invitationId) }, invitedUser: recipient_id
        }).lean();
        const byId = new Map(rows.map(row => [String(row._id), row]));
        const states = events.map(({ eventId, data }) => {
            const row = byId.get(String(data.invitationId));
            let status = row?.status ?? "deleted";
            if (status === "pending" && row.expiresAt && row.expiresAt <= new Date()) status = "expired";
            return { event_id: eventId, status, group_id: String(data.groupId),
                actor_id: String(data.actorId), invitation_id: String(data.invitationId),
                group_name: data.groupName };
        });
        done(null, { states });
    } catch {
        done({ code: grpc.status.UNAVAILABLE, message: "Invitation state unavailable" });
    }
}
