# Notification integration

## Implemented notification path

The browser uses the shared authenticated Axios client and same-origin APISIX path. Notification Service derives the recipient from the verified RS256 JWT; list, unread-count, mark-read, and mark-all queries are scoped to that recipient. Existing endpoints are:

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `/api/v1/notifications?page=&limit=&isRead=&type=` | Recipient-scoped, newest-first pagination |
| GET | `/api/v1/notifications/unread-count` | Recipient-scoped unread count |
| PATCH | `/api/v1/notifications/:notificationId/read` | Mark one owned notification read |
| PATCH | `/api/v1/notifications/read-all` | Mark all unread notifications owned by caller read |

The frontend shares one TanStack Query notification cache. Keys include the authenticated user ID; auth session changes clear registered QueryClient caches. Read actions invalidate notification queries. Polling runs at 45 seconds for an enabled feed and 30 seconds for unread count, stops in a hidden tab, and refreshes on focus/reconnect. This is automatic refresh, not push delivery.

## Existing RabbitMQ and event audit

`shared/messaging/publisher.js` publishes persistent JSON messages to the durable topic exchange `treksync.events`, routing by `eventType`, with publisher confirms and mandatory-return handling. `shared/messaging/consumer.js` uses manual acknowledgements, bounded three-attempt retry, and the `treksync.dlx` dead-letter exchange / per-queue `.dead` queue. These are current shared conventions, not approval for new event types.

| Event or capability | Publisher / trigger | Recipient and payload evidence | Current notification integration | Handoff / tests needed |
| --- | --- | --- | --- | --- |
| `user.registered` | User Service registration writes a `user.registered` outbox row in the same MongoDB transaction as user creation; outbox worker publishes it | `data.userId` is recipient; `data.name` is used for welcome text | Notification Service binds `notification.events` to `user.registered`; validates source/version/ObjectId and upserts an idempotent `welcome` record | Existing flow. Keep transaction, bounded retry, manual ack, duplicate-delivery and invalid-event tests |
| Group invitation created/responded | Group Service persists invitations and responses; no RabbitMQ publisher or outbox integration exists | Proposal in `shared/events/group-notifications/v1` identifies invitee/inviter, group and invitation IDs. Created event must route only to invitee | No consumer or notification is produced | Group and Notification owners must approve proposal. Write outbox in invitation transaction, after-commit relay, recipient-scoped idempotent consumer. Test rollback, retry, duplicate, invitee-only routing, then actual `PATCH` accept/reject flow |
| Group join request/member/role/ownership | Group Service has these operations; no event publisher was found | Proposal schemas exist; recipient fanout is explicitly undecided | Not integrated | Group and Notification owners decide event audience, actor suppression, status wording, transaction boundaries and tests. Do not copy proposal schemas into runtime without approval |
| Trip create/update/delete/status | Trip Service persists trip CRUD; no outbox or RabbitMQ call was found | Group membership can be discovered via Group Service; actor/recipient policy is not defined | Not integrated; notification type names alone do not prove publisher support | Trip owner defines which changes notify whom, minimal IDs/status payload, event version, and transaction/outbox tests |
| Expenses/settlements | Frontend expense UI/API wrappers exist; no backend expense service or trip-service expense route implementation was found | No authoritative transaction or recipient source was found | Not integrated | Expense/Trip owner must identify the real write service and recipient/settlement rules before defining events |
| Messages | Social Service persists messages and emits Socket.IO `message:new` to currently authorized group-room sockets; no RabbitMQ notification publisher exists | Group members are verified for socket delivery. A notification recipient policy must decide whether to notify offline members and exclude sender | Not persisted as Notification Service records; the existing socket event is live chat delivery | Social and Notification owners define whether offline/push notification is desired, minimal IDs only, deduplication and privacy tests. Do not include message body in a notification event by default |
| Location/safety | `services/location-service` currently contains package metadata only; no service implementation or publisher was found | No active recipient-resolution or alert contract | Not integrated | Location owner must implement/identify the trigger, privacy/consent, recipients, severity, retention and event tests first |

Notification model enum categories support several prospective types, but an enum value is not evidence of an event publisher. The browser never connects to RabbitMQ and no broker credential belongs in frontend configuration.

## Group invitation handoff

Use the proposal at `shared/events/group-notifications/v1` only after approval. For a new invitation, the event is eligible only after the invitation transaction commits; the preferred reliable design is an outbox row written in that same transaction and relayed after commit. The event must identify the persisted invitation and group and resolve exactly the invited user as recipient. Do not fan out an invite notification to other members. Redelivery must reuse the event ID and upsert without resetting read state. The UI already accepts/rejects using the authenticated Group API and the persisted invitation ID, but that UI has no live source today because Group Service publishes no invitation notification event.

Required tests in the separate Group Service integration: outbox row is atomic with invitation persistence; transaction rollback creates no event; a committed invite creates one invitee-targeted event; retry produces no duplicate notification; another group member cannot receive or act on it; acceptance/rejection updates invitation state and refreshes notification/group data.

Contract cleanup: the Group event proposal README still says Notification Service has no source-event ID, but the current notification model has `eventId` plus a unique `(eventId, recipientId, type)` index. The Group/Notification owners should reconcile that statement and the proposal's envelope version field with the actual shared publisher envelope before implementation.

## Real-time transport assessment

There is already authenticated Socket.IO infrastructure in Social Service. Its handshake reads `socket.handshake.auth.token` (not a query string), verifies the access token, tracks expiry, and authorizes group rooms. However, the frontend has no Socket.IO client, APISIX has no Socket.IO/WebSocket route, and the current Social Service room broadcast is in-process. It cannot safely deliver private notification events across multiple replicas by itself.

Recommended direction: reuse the existing Social Service Socket.IO server/auth pattern for user-scoped notification delivery instead of adding another browser transport. Add a private per-user room and only emit after Notification Service has persisted the notification. Keep API polling as reconciliation after connection/reconnect. For multiple Social Service replicas, use RabbitMQ fan-out to a uniquely named consumer queue per replica, or an approved shared Socket.IO adapter. A shared competing-consumer queue is insufficient because the event may go to a replica without the recipient socket. Do not rely on in-memory rooms across replicas.

Approval is required before implementation because this adds a cross-service event/transport contract and APISIX upgrade routing. Approval package:

- **Services:** Notification Service publishes a minimized notification-created event after persistence; Social Service consumes it and emits only to the authenticated recipient room. The existing RabbitMQ broker stays internal.
- **Payload:** notification ID, recipient user ID, type and created timestamp; include only approved entity IDs needed by the UI. Do not include JWT, message body, secrets, or arbitrary URLs.
- **Authentication:** reuse Socket.IO `auth.token`; no JWT in URL. Validate token on connect, enforce expiry/disconnect, and authorize the user room from the token identity, never a client-supplied recipient ID.
- **Gateway:** add and test APISIX WebSocket upgrade routing to Social Service `/socket.io`; preserve origin policy and existing API routes.
- **Scale/delivery:** per-replica Rabbit fan-out queues with lifecycle policy and manual ack, or an explicitly approved Socket.IO adapter. Define retry/DLQ behavior. Client deduplicates by notification ID and refetches API state on reconnect.
- **Deployment:** ensure broker topology/bindings, service environment and APISIX config are deployed together. No Redis/Valkey or other broker is proposed.
- **Tests:** valid/expired token, cross-user isolation, reconnect and missed-event reconciliation, duplicate delivery, all replicas, logout disconnect, APISIX upgrade and browser origin policy.

## Frontend security and behavior

- Notification text is rendered as React text, not HTML.
- Destinations come from an internal route allowlist and validated entity IDs; notification-supplied URLs are ignored.
- Group invitation controls render only for a supported type with a valid invitation ID. Group Service remains responsible for authorization and response status.
- Query requests pass TanStack Query cancellation signals; account IDs scope cache keys and logout/account changes clear registered caches.
- No new frontend environment variable, token persistence, or secret was introduced for notification polling.
- Loading, empty, stale-data, retry, mark-read, bulk-read, responsive CSS and keyboard focus states are implemented. Browser viewport/console verification is still required.

## Coordination matrix

| Owner | Required change / contract | Recipient handling and tests | Approval status |
| --- | --- | --- | --- |
| Group Service developer | Review/approve invitation and group activity proposal; add transaction-bound outbox for approved events | Invitee-only notification; rollback, duplicate, authorization, accept/reject tests | Pending; keep outside notification UI PR |
| Trip Service developer | Identify actual trip mutation triggers and add versioned events/outbox if desired | Resolve authorized group recipients, exclude actors where agreed, test each state transition | No event contract yet |
| Location Service developer | Establish service and consent-aware alert trigger before event work | Restrict recipients by sharing/safety policy; test privacy and revocation | Service implementation/event not found |
| User Service developer | Preserve existing `user.registered` outbox and publisher contract | New user only; transaction, retry and dedup tests already exist | Current flow implemented |
| Expense feature developer | Identify authoritative backend write service and settlement transitions | Notify only affected members; minimize amount/payment metadata; test authorization and settlement status | Backend publisher not found |
| Messaging/Social developer | Decide offline-message notification policy and approved `message:new` relationship | Group authorization, sender exclusion, payload minimization and duplicate tests | Socket chat exists; Rabbit notification event does not |
| Notification Service developer | Approve event mapping, persistence idempotency, recipient field, and post-persist push signal | User-scoped persistence, duplicate delivery, malformed payload, retry/DLQ tests | Existing welcome flow works; new events pending |
| Frontend developer | Keep authenticated polling; add approved Socket.IO client only after contract/gateway review | Query invalidation, reconnect reconciliation, logout and account isolation tests | Polling implemented; push not implemented |
| Infrastructure/API gateway developer | Approve Rabbit topology/fan-out lifecycle and APISIX WebSocket upgrade route | Multi-replica routing, TLS/origin policy, dead-letter and gateway tests | Pending; no topology/gateway push changes applied |

## Validation and known limits

Run `npm test --workspace=frontend`, `npm test --workspace=@treksync/notification-service`, `npm run lint`, and `npm run build:web` from the repository root. The current repository uses Node's built-in test runner and has no DOM/browser test library in the frontend workspace, so component interaction coverage needs an approved/current test harness rather than an unnecessary new dependency. Live multi-account RabbitMQ, responsive viewport, APISIX WebSocket and service replica tests need the Docker/browser environment and authorized accounts.

The root Compose file exposes Social Service on its local port and Notification Service's existing gateway route targets port 5006, but there is no configured APISIX Socket.IO upgrade route. Deployment and service ownership for notification port 5006 must be confirmed before a push rollout.
