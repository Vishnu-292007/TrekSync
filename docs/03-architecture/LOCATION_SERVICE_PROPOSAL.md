# TrekSync Location Service proposal

**Original design based on `develop` at `4a0f8a9`**

For the implementation, including the Trip Service roster, gRPC contract and demo instructions, see the [Location Service README](../../services/location-service/README.md). The sections below document the proposal before integration.

A participant chooses a trip, starts sharing for a fixed duration and can stop at any time. Only current participants who still belong to the parent group can see the trip map. The service keeps one current fix per session. A member can view a map without sharing their own position.

**The first dependency is a Trip Service decision.** Its current model has a group ID, creator and trip details. It has no participant roster or membership RPC. The existing Group Service check cannot distinguish two trips in the same group. Trip Service must supply that decision before live sharing can be enabled. Until then, test with an isolated contract stub and deny real access.

| Decision for review | Recommendation |
| --- | --- |
| Access and editing | Require trip participation and current group membership. Trip Service grants a separate permission to manage map points. |
| Data ownership | Trip Service owns the itinerary, participants, trip dates, status and existing destination summary. Location Service owns precise trip map points, sharing sessions and arrival detection. No automatic writes to `Trip.destination`. |
| First release | Ship trip sharing, map points and arrival alerts. Defer group-wide sharing outside trips and one-time pins from FR-LOC-03 and FR-LOC-07. A trip session can never become group-wide. |
| Alerts and privacy | Show arrival confirmation to the arriving participant by default. Wider arrival announcements need an explicit audience decision. Keep coordinates out of the broker, logs and notifications. |

## 1. Service layout

Use the existing `@treksync/location-service` workspace. Set `"type": "module"` and use JavaScript, Express, Mongoose and Node's test runner. Attach Socket.IO to this service's HTTP server. Read environment-specific settings at startup.

```text
services/location-service/
  package.json, .env.example, Dockerfile, README.md
  src/
    app.js, server.js               Express setup and process lifecycle
    config/                         Database and validated settings
    middleware/                     JWT, trip access, error handling
    validators/                     Session, GPS fix and map point inputs
    routes/, controllers/           HTTP adapters for sessions, map and points
    services/                       Access, sharing, map points and arrival rules
    repositories/                   Scoped queries and transactions
    models/                         Session, latest record, point, arrival and outbox
    grpc/                           tripClient.js, groupClient.js
    socket/                         Handshake, subscription and change signals
    events/                         Adapter to the centrally approved publisher
    workers/                        Session expiry, revocation checks and outbox relay
  requests/                         Authenticated HTTP examples
  tests/                            Unit, contract and integration tests
```

Use shared JWT verification, protobuf definitions and messaging helpers from the integration branch. Keep business rules in services so REST handlers, sockets and cleanup workers apply the same policies. No reads from another service's MongoDB collections.

## 2. MongoDB models and schemas

Location Service owns these collections. Local IDs, including `sessionId` and `pointId`, are Mongoose `ObjectId` values. External IDs are normalized 24-character hex strings. Dates are UTC. Each location query includes the verified `tripId` and `groupId`. Store coordinates only in the location database, protect it at rest and use HTTPS, WSS and internal mTLS in transit.

| Collection | Required fields and constraints | Indexes and retention |
| --- | --- | --- |
| `location_sessions` | `tripId, groupId, userId` strings, `status` active or stopped, `startedAt, expiresAt` dates, `lastSeq` integer, optional `stoppedAt, stopReason` | Unique partial `(tripId, userId)` for active sessions. Index `(status, expiresAt)` for the expiry worker. Retain stopped metadata only for the agreed cleanup period. |
| `location_records` | `tripId, groupId, userId, sessionId`, `point` GeoJSON Point, `accuracyM` number, `seq` integer, `observedAt, receivedAt, expiresAt` dates | Unique `sessionId`. Replace the single record on each accepted fix. Index `(tripId, groupId, expiresAt)`. Delete on stop. TTL on `expiresAt` is backup cleanup. |
| `location_points` | `tripId, groupId, createdBy, name` strings, `kind` enum of `destination`, `meeting_point` or `stop`, `point` GeoJSON Point, positive `radiusM`, integer `order, revision`, timestamps | Index `(tripId, groupId, order)`. Increment the arrival revision when the coordinates or radius change. Remove points on confirmed trip deletion. |
| `location_arrivals` | `tripId, groupId, userId, pointId, revision, arrivedAt`. No GPS trace. | Unique `(tripId, userId, pointId, revision)` suppresses duplicates across reconnects and restarted sharing. Purge on trip closure under the agreed retention policy. |
| `outbox` | Stable `eventId`, approved event data, occurrence time, publish status, attempts, retry time and worker lease | Unique `eventId`. Index retry times and expired leases. Reuse the User Service delivery pattern. No GPS data. |

### Coordinates and timing

Accept and return `coordinates: { latitude, longitude }` for compatibility with the existing Leaflet components. Validate finite latitude in [-90, 90], longitude in [-180, 180] and positive accuracy in metres. Persist GeoJSON in `[longitude, latitude]` order. Use server time for expiry. Reject observations older than the freshness window, future fixes beyond clock tolerance and out-of-order timestamps. Never trust client-supplied user IDs, group IDs or arrival flags.

Set record expiry to the earlier of session expiry and 30 seconds after observation. Exclude stale fixes immediately, even when MongoDB has yet to delete them. Treat a missing or stale previous record on an otherwise active session as a signal recovery only if a new fix arrives. A stationary member whose device supplies no new fix appears as awaiting an update.

### Starting and updating a session

Require a positive duration within a configurable maximum. A start request includes the first valid fix with sequence 1. Rate-limit sharing requests per user and trip. Enforce one active session per user per trip. Expire an overdue session before accepting a new one. A conditional write must match the owner, scope, active status, future expiry and increasing sequence. A duplicate sequence cannot generate a second event. An update never renews consent. Commit the sequence change, replacement record, any arrival and associated outbox entries atomically.

### Stopping and expiring a session

In one transaction, mark the active session stopped, erase the latest fix and record the stop event. The expiry worker and manual stop use the same conditional transition. On a lost connection, the sender stops collecting locally, displays any unconfirmed stop and retries revocation when online. Reads and writes check expiry themselves even if cleanup is delayed. A confirmed membership loss ends sharing. Authenticated owners can always revoke their own session, including during a membership outage. This narrow operation returns no location data and cannot affect another user's session.

### Proposed arrival rule

Start with a 100 m radius per point, configurable by a trip manager. Compare the incoming fix with the previous record before replacing it. Require two consecutive fresh fixes 5–30 seconds apart, each with accuracy at most half the radius and distance to the point plus reported accuracy within the radius. Both fixes must postdate the latest point revision. Compute distance in metres on the server using the haversine formula. Insert the arrival and its event once. Poor GPS, replayed fixes, duplicate updates and boundary jitter must not trigger repeated alerts.

## 3. HTTP endpoints

Proposed paths are relative to the gateway's versioned API prefix. APISIX ownership stays with the gateway team. Keep the existing `success`, `message`, `data` or `error.code` response convention. Send `Cache-Control: private, no-store` on location responses.

| Method | Path | Who and what |
| --- | --- | --- |
| POST | `/trips/:tripId/location-sessions` | Participant starts their own session with `durationSeconds` and the first fix. Return 201, session ID and server expiry. |
| GET | `/trips/:tripId/location-sessions` | Participant lists active, permitted sharing sessions and expiry times without GPS coordinates. |
| POST | `/location-sessions/:sessionId/update` | Owner submits `seq, coordinates, accuracyM, observedAt`. Resolve the parent trip from the owned session and validate access again. |
| POST | `/location-sessions/:sessionId/stop` | Authenticated owner revokes by session ID. Return 204 on repeats without revealing whether another user's session exists. |
| GET | `/trips/:tripId/locations` | Participant receives the authorized map snapshot with fresh member fixes, expiry times, points and their own current arrival alerts. |
| GET | `/trips/:tripId/location-points` | Participant lists ordered points without requesting live positions. |
| POST | `/trips/:tripId/location-points` | Authorized manager adds a named point with `kind, coordinates, radiusM, order`. |
| PATCH / DELETE | `/trips/:tripId/location-points/:pointId` | Authorized manager edits or removes a point within that trip. Reject attempts to move it between trips. |
| GET | `/health`, `/ready` | Internal liveness and readiness without member or location data. |

Reject malformed input with 400, invalid tokens with 401, denied actions with 403 and missing or out-of-scope resources with a generic 404. Use 409 for an active-session conflict or stale sequence, 429 for rate limiting and 503 when authorization cannot be verified. Redact request bodies, access tokens and coordinates from logs.

## 4. Internal gRPC contracts

| Owner | Operation | Contract and status |
| --- | --- | --- |
| Trip Service | `ValidateTripMembership(trip_id, user_id)` | Proposed RPC. Return `trip_exists, group_id, is_participant, can_manage_locations, trip_status`. The Trip team must define eligible participation and which trip states allow sharing. |
| Group Service | `ValidateGroupMembership(group_id, user_id)` | Implemented in `shared/proto/group.proto`. Return `group_exists, is_member, role`. Use the group ID returned by Trip Service. A group role alone grants no trip access. |

1. Verify the RS256 access token and expiry for HTTP and Socket.IO. Derive the caller from the token. Validate all IDs before calling a dependency.
2. Resolve the trip through the proposed RPC. Require current participation, an eligible trip state and a current Group Service membership. Match the canonical group ID against stored scope. Require the trip management permission for point mutations.
3. Apply these checks to reads, starts, updates and socket subscriptions. For location and session lists, also check each distinct sharer's current eligibility. Exclude unverified or revoked sharers. On confirmed removal, terminate their session. Periodically recheck idle subscriptions and active shares. A confirmed trip closure or deletion ends all its sessions.
4. Use mTLS with service credentials, bounded deadlines and a shared time budget. Deny access on timeouts or incomplete responses. A dependency outage hides coordinates without permanently treating a member as removed. Deduplicate lookups within a request and limit parallel calls. Measure before proposing a batch RPC.

The current Trip HTTP endpoints and group-only validation cannot substitute for trip authorization. Location Service needs no synchronous dependency on Social Service, Notification Service or User Service for each GPS fix. Coordinate the proposed `shared/proto/trip.proto` with the Trip team before creating it.

## 5. RabbitMQ publication

Use the common event structure once approved centrally. `shared/messaging/publisher.js` on the reviewed branch currently builds `eventId, eventType, source, version, occurredAt, data`. The separate group notification proposal differs. Treat the fields below as review inputs only. Location Service will define no exchange, queue, binding, routing convention or separate envelope.

| Requested event | Emit when | Candidate data beyond the trip and group IDs |
| --- | --- | --- |
| `location.shared` | A member explicitly starts sharing and the first fix commits | Session ID, sharer ID, expiry |
| `location.updated` | The first fresh fix restores a stale session, once per stale-to-fresh transition | Session ID and reason. Ordinary movement generates no broker message. |
| `location.sharing.stopped` | The session transitions to stopped manually, by expiry, revocation or trip closure | Session ID, reason and stop time |
| `location.destination.added` | A new destination is committed | Point ID and creator ID. Meeting points and stops only refresh the map unless the team expands this event. |
| `location.arrived` | A participant first meets the arrival rule for the point revision | Arrival ID, point ID, revision and arriving participant ID |

Write the business change and its outbox entry in the same MongoDB transaction on a replica set. Publish through the shared helper after commit. Preserve the event ID and occurrence time across bounded retries, require a publisher confirmation and handle unroutable returns as failures. Alert on exhausted retries. Consumers deduplicate by event and recipient. GPS delivery and stop-sharing controls must keep working during a RabbitMQ outage.

The existing Notification consumer accepts `user.registered` only. Coordinate recipient rules, consumer support, retention and routing centrally before enabling publication. A delayed notification should carry a generic prompt to open the trip map. Verify current permission again before disclosing any details. No raw fixes, point coordinates, free-text labels or membership rosters go on the broker.

## 6. Socket.IO and map delivery

Use a dedicated Socket.IO server attached to Location Service with a proposed engine path of `/location/socket.io` and namespace `/location`. The gateway team must approve the path and WebSocket upgrade handling. Social Service keeps its current server, rooms, chat events and handlers unchanged.

```mermaid
sequenceDiagram
    participant A as Sharing member
    participant L as Location Service
    participant T as Trip and Group services
    participant B as Map viewer
    B->>L: Subscribe to a trip
    L->>T: Verify viewer and canonical group
    L-->>B: Acknowledge authorized subscription
    A->>L: Send current fix over HTTPS
    L->>T: Verify owner and trip access
    L->>L: Commit latest fix and evaluate arrivals
    L-->>B: Signal map change without coordinates
    B->>L: Request current trip snapshot
    L->>T: Check viewer and sharing members
    L-->>B: Return only authorized fresh markers
```

- **Subscription** — Send the JWT in the socket handshake. Accept only a trip ID on `location:subscribe`. Derive a private room from the verified group and trip. Refuse client-selected rooms. Revalidate recipients before sending change signals. On denial or a failed permission check, clear that subscription via a generic access-loss signal. Disconnect on token expiry or logout. `location:unsubscribe` ends viewing. Stopping a share is a separate explicit action.
- **Delivery** — Use HTTP as the single GPS write path. After a committed change, including a stop or point edit, send a coordinate-free `location:changed` signal. Fetch an authorized snapshot on initial subscription and each change. Display new arrival IDs once per viewer. Combine concurrent refreshes, ignore older responses and fetch again after reconnect. Drop a stopped or expired marker. Clear the map on lost authorization, trip switch or disconnect. Never reuse cached data between accounts or trips.
- **Map controls** — Extend the existing React `TripMapPage` at `/trips/:tripId/map` and its Leaflet map. Keep personal markers distinct from itinerary points. A new trip-sharing hook starts `watchPosition()` only after consent. Call `clearWatch()` on revocation, expiry, permission loss, trip switch or explicit stop. The existing one-shot location lookup remains separate. Opening a map never starts broadcasting.
- **Timing** — Send the first fix immediately and propose up to one new moving fix every five seconds. Never synthesize a fresh timestamp for an old fix. Hide markers after 30 seconds without a fresh observation. Show the last update time and a sharing countdown. GPS frequency and screen-off behavior depend on the device. Measure the under-three-second p95 delivery target separately from sampling delay and report end-to-end fix age as well.

### Review and acceptance

Before integration, agree on the Trip RPC and roster owner, point permissions, alert audience, retention periods and shared event contract. Start with one Location Service instance and test the following on the proposed routes.

| Scenario | Expected result |
| --- | --- |
| Two trips share one group, or a caller swaps a trip, group, session or point ID | No access crosses the authorized trip. |
| A member stops during an update, loses membership or reaches expiry | No late write can revive sharing. The next snapshot excludes the marker. One stop event is recorded. |
| Membership RPC times out or the JWT expires while connected | No new positions are delivered. Clear the map and require fresh authorization. Owner-only revocation remains available with a valid token. |
| Low-accuracy fixes, repeat crossings, duplicate sequence numbers or reconnects | No false arrival from a single fix, no duplicate alerts and no broker event per GPS sample. |
| Broker unavailable, then restarted | Sharing and stopping continue. Pending business events retry with stable IDs. |
| Two browsers share a trip while Social chat is active | Only the intended map updates. Chat works unchanged. Measure delivery latency and verify marker removal. |

### Repository references

Reviewed against `develop` at `4a0f8a9`. The current feature branch predates some shared modules. The proposal adds trip-scoped paths alongside the group-level design in [API section 8](../05-api/API_DOCUMENTATION.md#8-location-service-apis). See [location requirements](../02-requirements/REQUIREMENTS.md#44-location-sharing), [database section 9](../06-database/DATABASE_DESIGN.md#9-location-service-collections), [privacy requirements](../08-testing/SECURITY_THREAT_MODEL.md#45-location-privacy-threats), the [Trip model](../../services/trip-service/src/models/trip.model.js) and the [Group RPC](../../shared/proto/group.proto).
