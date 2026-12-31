# Group invitation delivery and Notification Service handoff

The Group transaction captures invitations independently of broker availability. HTTP 201 confirms persistence. Keep the relay off until the target consumer and delivery are verified.

## Version 1 contract

| Business event | Topic key and eventType | Recipient | Status |
| --- | --- | --- | --- |
| New pending invitation | `group.invitation.created` | Persisted `invitedUser` only | Group outbox, gated relay and Notification consumer implemented |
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

## Notification consumption and reconciliation

The durable `notification.events` queue binds both `user.registered` and `group.invitation.created`. The invitation handler validates the envelope, then calls Group over mTLS before persisting. Permanent validation failures go to `notification.events.dead` through `treksync.dlx`. Transient errors use the shared bounded retry path. Monitor dead letters and replay only after resolving the cause, retaining the same event ID.

Provision Notification's dedicated client certificate and key under `certs/notification-service`. Supply `GROUP_GRPC_ADDRESS`, `GRPC_CA_PATH`, `GRPC_CLIENT_CERT_PATH` and `GRPC_CLIENT_KEY_PATH`. The RPC `CheckInvitationEvents` takes one `recipient_id` and 1 to 100 `event_ids`. Group only returns matching invitation outbox rows for that recipient with the original group name, actor, IDs and current invitation status. Keep outbox history available for reconciliation. Do not purge rows while notifications reference them.

Group suppresses obsolete events before publish. Notification checks again before upserting, matching actor, invitation, group and name. It only inserts a pending notification for the invited account using the unique event, recipient and type key. Replays preserve read state. A resolved invitation never creates a new notification. For existing pending records the feed and unread count recheck Group before returning results and mark terminal records read, preserving earlier read timestamps. Reconciliation happens on read, not as an immediate push. Group unavailability during pending checks returns 503. The Group API always rechecks authorization and expiry at response time.

## Relay operations

Before every publication attempt, including a reclaimed lease, Group checks that the stored invitation still matches the group, actor and recipient, is pending and has no elapsed expiry timestamp. Missing or obsolete records become terminal `suppressed` rows without a broker send. Lookup errors follow the bounded retry path. The check does not assign expiration dates or change invitation response rules.

An acceptance or deletion can race a send or occur while a message waits in the queue. The event describes creation at `occurredAt`. For the UI, intersect action IDs with the authenticated recipient's current pending list. Suppress actions while that lookup is unavailable. A 409 may mean capacity was reached. Refresh the list before declaring an invitation resolved. Notification reconciles stored records using `CheckInvitationEvents`. Never query another service's database.

The Group transaction writes the invitation and one `groupoutboxes` row using the same session. A unique event ID and unique event type plus invitation ID constrain duplicates. Status and due-time or lease indexes support atomic claims. The worker claims a row with a 60-second lease and a new lock token, and increments the attempt count. It only records `published` after confirmation without a mandatory return. Settlement requires the same processing status and token. Expired leases are reclaimable. A process crash after confirmation may result in redelivery.

Failed claims back off from two seconds up to one minute and stop after ten attempts. Expiry of a final claim marks it failed. Monitor pending age, expired leases, failed counts, unroutable returns and the dead-letter queue. Repair the cause and review any replay with the service owner. Preserve the original ID and timestamp. Do not bulk replay obsolete invitations. Define retention for published and failed rows with the data owner.

Keep `GROUP_OUTBOX_ENABLED=false` until the binding, broker credentials, retry monitoring and delayed-event policy are ready. This flag pauses the relay while **continuing to capture invitations**. Inspect accumulated rows before enabling. Supply `RABBITMQ_URL` through the service secret environment. Use the Compose broker hostname from containers and the infrastructure-approved TLS and access policy in deployment. Set the flag to `true` and recreate Group only after consumer verification. On shutdown, stop new claims and drain active work before closing broker and database connections. Leave at least 40 seconds for container shutdown. To suspend delivery, turn off the relay and roll Group without removing the collection.

## Acceptance evidence

Use the [Group verification workflow](../../services/group-service/README.md). Pause at the script's ACCEPT prompt to inspect the committed outbox row and the invitee's unread notification. Correlate using the same invitation and event IDs across stores. Record the outbox status, observed notification count, unread delta and access checks without copying keys, bearer headers, contact information or full payloads. Publisher confirmation alone cannot establish that Notification Service consumed the message.
