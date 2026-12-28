# Group-to-Notification Event Contracts (Proposal v1)

**Status: proposal for Group Service, Trip Service, Notification Service, and infrastructure review.** These files do not establish a production contract and must not be used by publishers or consumers until the owners approve them.

The project architecture currently documents RabbitMQ as a target and names `GroupCreated` and `MemberJoined`, but there are no code publishers, consumers, shared messaging utilities, broker credentials, queue definitions, or exchange definitions. The documented `MemberJoined` fact is normalized here to `group.member.joined` so `eventType` follows the same dotted naming convention as its versioned routing key. Other event names and all payload details below need approval.

## Envelope

The schemas share `envelope.schema.json`:

- `eventId`: UUID for the logical event. Retries retain the same ID.
- `eventType`: stable event name.
- `schemaVersion`: integer constant `1` for these proposed schemas.
- `occurredAt`: UTC RFC 3339 timestamp.
- `actorId`: User Service ObjectId of the user whose action caused the state transition.
- `recipientId` for one user, or `recipientIds` for an approved fanout. Exactly one form is allowed.
- `groupId`: Group Service ObjectId.

IDs are serialized as 24-character Mongo ObjectId hex strings. `recipientIds` must be non-empty and unique. When one logical event has several recipients, the proposal uses one `eventId` with `recipientIds`; consumers deduplicate per `(eventId, recipientId)`.

## Contract matrix

| Operation | Proposed `eventType` | Proposed routing key | Actor | Recipient proposal | Activity IDs | Notification model type |
|---|---|---|---|---|---|---|
| Invitation created | `group.invitation.created` | `group.invitation.created.v1` | `invitedBy` | `invitedUser` | `groupId`, `invitationId`, pending status | `group_invitation` |
| Invitation accepted/rejected | `group.invitation.responded` | `group.invitation.responded.v1` | responding `invitedUser` | `invitedBy` | `groupId`, `invitationId`, accepted/rejected status | `group_invitation` |
| Join request created | `group.join_request.created` | `group.join_request.created.v1` | `requestedBy` | current group owner/admin recipients | `groupId`, `joinRequestId`, pending status | `join_request` |
| Join request approved/rejected | `group.join_request.responded` | `group.join_request.responded.v1` | `reviewedBy` | `requestedBy` | `groupId`, `joinRequestId`, approved/rejected status | `join_request` |
| Member joined | `group.member.joined` (the documentation's `MemberJoined` fact) | `group.member.joined.v1` | responding invitee, or reviewer for approval | proposed current members excluding the joining member | `groupId`, `memberId`, source activity ID and source kind | `group_activity` |
| Member removed | `group.member.removed` | `group.member.removed.v1` | remover | proposed removed member; additional recipients need approval | `groupId`, `memberId`, removed role | `group_activity` |
| Ownership transferred | `group.ownership.transferred` | `group.ownership.transferred.v1` | previous owner | proposed previous and new owner | `groupId`, `previousOwnerId`, `newOwnerId` | `group_activity` |

The routing keys are proposals, not existing RabbitMQ bindings. Trip Service should review this envelope and routing style before defining its own contracts; Trip events are out of scope for these schemas.

## Payloads available from current operations

Group Service currently has the main identity fields at the operation boundary:

- `inviteUser` has `group`, `invitedBy`, and `invitedUser`; the invitation stores group ID, inviter, invitee, and status.
- `respondToInvitation` has invitation ID, responding user ID, and accepted/rejected status. The invitation stores inviter and invitee IDs.
- `sendJoinRequest` loads the group and has `groupId` and requester ID. Its `members` array can identify current owners/admins for recipient fanout.
- `respondToJoinRequest` has group ID, request ID, reviewer ID, resulting status, and requester ID from the persisted request. Approval also adds the requester to group members.
- Invitation acceptance and join-request approval are the two current paths that add members. They can both provide a source activity ID.
- `removeMember` has group, remover ID, and target member ID; the target role is known before removal.
- `transferOwnership` has group, previous owner ID, new owner ID, and the updated member roles.
- `leaveGroup` removes the acting user; whether this should notify other members is a product decision and is not one of the seven schemas requested here.

The Notification Service model accepts `recipientId`, `type`, `title`, `message`, and `data`. It has no persisted source-event ID today. A later consumer change needs an idempotency field and unique index, likely `(sourceEventId, recipientId)`, before it can safely acknowledge redeliveries.

## Recipient and duplicate decisions for review

1. Confirm join-request-created fanout: all current owners/admins, owner only, or one chosen moderator. The proposed schema carries `recipientIds` because Group Service can derive the current owner/admin set.
2. Confirm the member-joined audience. The example proposes all current members except the new member. Invitation response already informs the inviter; decide whether a second member-joined event would duplicate that notification.
3. Confirm member-removed audience. The proposal targets the removed member; decide if remaining owners/admins also receive it.
4. Confirm ownership-transfer audience. The proposal targets both previous and new owners. The previous owner is also `actorId`; decide whether actors receive notifications for their own actions.
5. Decide whether role changes should emit a separate event. `updateMemberRole` exists but is not in this requested schema set.
6. Decide whether a join request approved after a redundant invitation is cancelled should send only the join response, or also a separate invitation-cancelled notification. Current service logic cancels redundant invitations as part of approval.
7. Confirm that generic notification text plus `groupId` is sufficient. This proposal deliberately omits group names and user display data.

The contract should produce a distinct notification for each recipient and deduplicate on `(eventId, recipientId)`. Reprocessing a delivery must not create another notification or change its read state. The `recipientIds` form discloses the full fanout set to the Notification Service; use `recipientId` per delivery instead if that disclosure is unnecessary.

## Privacy and compatibility policy

The payloads contain user and group ObjectIds because those identifiers are needed for recipient routing and deep links. They do not include names, email addresses, phone numbers, credentials, or message bodies. Keep broker access limited to the publisher and intended consumers, and avoid writing full payloads to logs or DLQ dashboards. `recipientIds` may reveal who shares an activity; the team should prefer one-recipient deliveries if that is not required by the consumer.

Treat each schema version as immutable after approval. Within v1, add only optional fields whose absence is tolerated by existing consumers; consumers must ignore unknown fields. Do not change an existing field's meaning, type, allowed values, or requiredness in place. Any such breaking change gets a v2 schema, `schemaVersion: 2`, and `.v2` routing key. Run v1 and v2 side by side during migration, then retire v1 only after producers and consumers have moved. Do not reuse an event ID for a new business occurrence.

## Proposed RabbitMQ delivery behavior

No topology is created by this proposal. Suggested topology for review:

- Durable topic exchange `treksync.domain-events`.
- Persistent messages and publisher confirms; the publisher treats an unroutable return as a delivery failure.
- Durable Notification Service queue `notification-service.group-events.v1`, bound to the seven routing keys above. Quorum queue is an option if the agreed broker is clustered and supports it.
- Dead-letter exchange `treksync.domain-events.dlx` and durable dead-letter queue `notification-service.group-events.dlq`.
- Consumer uses manual acknowledgements. Ack only after all recipient notification writes are committed. A duplicate idempotency key counts as already persisted and can be acked.
- Retry transient broker/database failures with bounded delayed retry and a configurable attempt limit; agree the limit with infrastructure rather than treating a proposal default as a contract. Do not hot-loop with immediate requeue. Invalid schemas and permanently unprocessable events go directly to the dead-letter path with a safe error reason.
- Group Service should write an outbox row in the same MongoDB transaction as every event-producing mutation. Some current operations already use transactions; others would need their write boundary adjusted before an outbox can be atomic with the group change. The relay marks an outbox row published only after a positive publisher confirm and no unroutable return. A crash between broker confirm and marking the row can publish a duplicate, so Notification Service idempotency is required.
- A consumer should persist idempotent per-recipient upserts. If a multi-recipient event is only partly written before a failure, redelivery must safely complete the remaining recipients. Ack after all recipient writes succeed or are confirmed duplicates.

Queue names, retry count, quorum/classic choice, credentials, TLS, exchange ownership, and the DLQ workflow remain infrastructure decisions.

## Review ownership

- **Group Service:** approve event semantics, actor/recipient resolution, fields, and transactional outbox boundary.
- **Trip Service:** review the shared envelope/routing conventions and later provide actual trip publisher contracts; no trip event is defined here.
- **Notification Service:** approve notification mapping, idempotency storage, duplicate behavior, and whether actor/recipient display data is needed.
- **Infrastructure:** approve exchange, queue, bindings, credentials/TLS, publisher confirms, retry and DLQ policy.

## Examples and tests

`examples.json` contains valid examples for all seven schemas and invalid cases for version, UUID/ObjectId, date-time, duplicate recipients, status, and recipient cardinality. The contract schemas use draft-07 and reserved `.invalid` `$id` values as stable identifiers; they are not network endpoints. Run the dependency-free checks from the repository root:

```powershell
node --test shared/events/group-notifications/v1/contracts.test.js
```

