# Group invitation delivery and Notification Service handoff

**Review required before enabling publication.** The Group API commits invitations and records events independently of broker availability. A successful HTTP response confirms the invitation exists. The current Notification Service binds only `user.registered`. No new binding, delivery claim or notification storage change is included here.

## Contract for joint review

| Business event | Topic key and eventType | Recipient | Status |
| --- | --- | --- | --- |
| New pending invitation | `group.invitation.created` | Persisted `invitedUser` only | Group outbox and gated relay implemented. Notification owner must approve and bind |
| Accepted, rejected, cancelled invitation | No binding | Inviter and action state policy pending | Deferred |
| Join request created or reviewed | No binding | Moderator audience and response policy pending | Deferred |
| Member joined, removed, role changed or left | No binding | Fan-out and actor suppression pending | Deferred |
| Ownership transfer or deletion | No binding | Audience, privacy and retention pending | Deferred |

Use the existing durable topic exchange `treksync.events` with persistent JSON, mandatory routing and publisher confirms. The historical schemas in `shared/events/group-notifications/v1` are proposals. Their versioned routing suffix, top-level fields and exchange differ from the shipping shared publisher. Approve the following mapping with Group, Notification and infrastructure owners before enabling traffic.

| Field | Source and validation |
| --- | --- |
| `eventId` | Persisted UUID, also the AMQP message ID. The same ID is used on every retry |
| `source`, `eventType`, `version` | Exactly `group-service`, `group.invitation.created`, integer `1` |
| `occurredAt` | UTC ISO timestamp from the persisted invitation creation time |
| `data.recipientId` | Invitation's `invitedUser` as a 24-hex ObjectId string. Reject arrays and missing or malformed IDs |
| `data.actorId` | Invitation's authenticated `invitedBy` as a 24-hex string. Must differ from the recipient |
| `data.invitationId`, `data.groupId` | Persisted invitation and group ObjectIds as 24-hex strings |
| `data.groupName` | Trimmed display text, 1–100 characters. Control and bidirectional override characters are removed or replaced. Treat as untrusted text |
| `data.status` | Exactly `pending` at creation time |

Group names may identify a private group. Restrict exchange write permissions and queue, dead-letter and database access to trusted services and operators. Never log payloads or include emails, member lists, profiles, credentials, links or HTML. The envelope source alone cannot authenticate a publisher.

## Notification owner implementation

1. Preserve the welcome handler. Add the exact key above to the durable `notification.events` queue in a separate review. Dispatch on type and validate the complete envelope and fields before touching MongoDB. Reject permanent failures with `retryable: false`. Let transient errors propagate for shared bounded retry and the `treksync.dlx` / `notification.events.dead` path.
2. Initialize the existing Notification indexes. Upsert by `{ eventId, recipientId: data.recipientId, type: "group_invitation" }`. Use only `$setOnInsert` with title **Group invitation**, message **You’ve been invited to join {groupName}.**, `data: { invitationId, groupId, status: "pending" }`, `isRead: false`, and `readAt: null`. The current partial unique index covers string event IDs with recipientId and type. On 11000, confirm the exact key exists before acknowledging. Preserve the existing read state and status on replay. Ack only after persistence succeeds.
3. Check delayed and replayed events against the intended recipient's pending invitations before displaying actions. A pending snapshot may already have been accepted, declined, automatically cancelled or deleted. Coordinate how stale actions are reconciled. The authenticated Group response endpoint remains authoritative. Do not accept an event-provided URL or use the actor as the recipient.
4. Test duplicate delivery, a duplicate after read, concurrent upserts, invalid source/version/IDs, malformed payload, transient database errors, exhausted retries, late events and isolation between two accounts. Confirm only the invitee can list or mark their record read. The owner must not see the record or act on it.
5. Verify the separate notification UI integration after approval. Commit `e445f71` uses invitation IDs for actions and refreshes the group and notification caches. Feed polling is 45 seconds, unread count polling 30 seconds, with focus and reconnect refresh. A hidden tab pauses polling. No push transport is required.

## Relay operations

The Group transaction writes the invitation and one `groupoutboxes` row using the same session. A unique event ID and unique event type plus invitation ID constrain duplicates. Status and due-time or lease indexes support atomic claims. The worker claims a row with a 60-second lease and a new lock token, and increments the attempt count. It only records `published` after confirmation without a mandatory return. Settlement requires the same processing status and token. Expired leases are reclaimable. A process crash after confirmation may result in redelivery.

Failed claims back off from two seconds up to one minute and stop after ten attempts. Expiry of a final claim marks it failed. Monitor pending age, expired leases, failed counts, unroutable returns and the dead-letter queue. Repair the cause and review any replay with the service owner. Preserve the original ID and timestamp. Do not bulk replay obsolete invitations. Define retention for published and failed rows with the data owner.

Keep `GROUP_OUTBOX_ENABLED=false` until the binding, broker credentials, retry monitoring and delayed-event policy are ready. This flag pauses the relay while **continuing to capture invitations**. Inspect accumulated rows before enabling. Supply `RABBITMQ_URL` through the service secret environment. Use the Compose broker hostname from containers and the infrastructure-approved TLS and access policy in deployment. Set the flag to `true` and recreate Group only after consumer verification. On shutdown, stop new claims and drain active work before closing broker and database connections. Leave at least 40 seconds for container shutdown. To suspend delivery, turn off the relay and roll Group without removing the collection.

## Acceptance evidence

Use the [Group verification workflow](../../services/group-service/README.md). Pause at the script's ACCEPT prompt to inspect the committed outbox row and the invitee's unread notification. Correlate using the same invitation and event IDs across stores. Record the outbox status, observed notification count, unread delta and access checks without copying keys, bearer headers, contact information or full payloads. Publisher confirmation alone cannot establish that Notification Service consumed the message.
