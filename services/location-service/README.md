
# TrekSync Location Service

Open **Trip details → Live map** at `/trips/:tripId/map`. A member can view the map without sharing their position. Only the trip creator can manage the roster and map points. For pre-existing trips the creator is the only initial participant.

## Choosing a trip point

Select **Add point** and search by destination or address, tap the Leaflet map, or select **Use current location**. Confirm the name, type, order and arrival radius before saving. GPS is a single high-accuracy request on HTTPS or localhost. It does not start live sharing. Address lookup never moves a clicked or GPS pin to a nearby building. A pin can still be named and saved if the lookup fails.

The frontend uses [Photon](https://github.com/komoot/photon#demo-server) for forward and reverse geocoding. The software is Apache 2.0 licensed. Its [OpenStreetMap data](https://www.openstreetmap.org/copyright) is available under the ODbL. Keep the visible contributor credit and license link.

* Vite development defaults to the public demo for occasional interactive testing only. It offers no availability guarantee. Search requires explicit submission. The picker spaces demo requests by at least one second per tab and cancels superseded lookups. This is a client courtesy limit, not a service quota.
* For production, set `VITE_PHOTON_URL` in the frontend build environment to a dedicated HTTPS Photon base URL. Allow the frontend origin in the server's CORS configuration. Size the instance and apply shared rate limits at its ingress. The production build rejects the demo host. Without a configured provider, map taps and GPS still work but place and address lookup are unavailable.
* The provider receives submitted searches and selected coordinates, including GPS when requested. No trip ID, bearer token or live location stream goes to Photon. Use a trusted endpoint and avoid retaining precise coordinates in request logs. Vite variables are public, so never put a secret in the URL.

## Quick demo

1. Use two accounts belonging to the same group. Create or open a planned, ongoing or active trip. In **Trip participants**, the creator adds the second account.
2. Open the same map in another browser profile as that participant. Sign in normally on both devices.
3. Select a duration and press **Share live location**. Allow GPS on a secure origin or localhost and keep the tab open. The browser sends the first fix immediately, then at most one fix every five seconds when new positions are available. A stationary device may report less often.
4. To test an arrival without travelling, simulate a browser location of `13.0827, 80.2707`. As creator, select **Add point → Use current location**, choose **Meeting point** and save with a radius of `100` m. Supply two accurate observations inside the circle 6–10 seconds apart after creating the point. The arriving user sees a confirmation for one minute. [HTTP examples](requests/location.http) also support manual testing with synthetic coordinates.
5. Press **Stop sharing**. Verify the second browser loses the marker. Remove the second participant and verify that reopening the map is denied. A different trip in the same group must have an independent roster.

## Local setup

Run commands from the repository root. Use the workspace lockfile and Node.js 22.12+ or a compatible newer release. Use separate service databases. No Floci or WebRTC setup is needed for location sharing itself.

### Prerequisites

- Docker Desktop with Docker Compose.
- Node.js 22.12+ and npm.
- Configured root and service environment files.
- Initialized MongoDB replica set.
- Valid JWT signing and verification keys.
- Valid mTLS certificates for inter-service communication.

### Environment configuration

- Run `npm ci`.
- Copy [the example](.env.example) to `services/location-service/.env` and configure the required environment variables.
- Point `MONGODB_URI` at a dedicated database on an initialized MongoDB replica set or sharded cluster. The service requires transactions and creates unique and TTL indexes during startup.
- The root Compose configuration uses the replica set `rs0`. It requires the project's MongoDB keyfile, credentials and replica set initialization.
- Use the User Service's matching RS256 public key at `shared/keys/public.pem`.
- Keep private keys and service environment files out of Git.
- Use Docker service hostnames such as `mongodb`, `group-service` and `trip-service` for container-to-container communication.
- Use the exact web origin for `CLIENT_URL`, including the port.

### gRPC and mTLS configuration

Group Service exposes its internal membership RPC on port `50052`.

Configure:

- `GROUP_GRPC_PORT`
- `GROUP_GRPC_CA_PATH`
- `GROUP_GRPC_SERVER_CERT_PATH`
- `GROUP_GRPC_SERVER_KEY_PATH`

Keep the existing Group Service client settings for User Service.

Trip Service exposes its internal membership RPC on port `50053`.

Configure:

- `TRIP_GRPC_PORT`
- `TRIP_GRPC_CA_PATH`
- `TRIP_GRPC_SERVER_CERT_PATH`
- `TRIP_GRPC_SERVER_KEY_PATH`

The Trip client validates the Group server as `group-service`.

Location Service connects to both membership services using:

- `GROUP_GRPC_ADDRESS=group-service:50052`
- `TRIP_GRPC_ADDRESS=trip-service:50053`
- `GRPC_CA_PATH`
- `GRPC_CLIENT_CERT_PATH`
- `GRPC_CLIENT_KEY_PATH`

The root Docker Compose configuration supplies the internal addresses and read-only certificate mounts. Ensure all required certificate files exist before starting the containers.

Group and Trip server certificates must match their expected server identities.

### Docker Compose setup

The root [Docker Compose configuration](../../docker-compose.yml) includes:

- MongoDB
- RabbitMQ
- User Service
- Group Service
- Trip Service
- Social Service
- Location Service
- Notification Service
- APISIX API Gateway

All containers communicate through the shared Docker Compose network.

Validate the configuration:

```sh
docker compose config --quiet
```

Build and start the core services required for location sharing:

```sh
docker compose up -d --build mongodb rabbitmq user-service group-service trip-service location-service
```

For the complete stack, configure the remaining services and their dependencies before running:

```sh
docker compose up -d --build
```

Social media storage requires additional Floci configuration. Location sharing does not depend on Floci.

Check container status:

```sh
docker compose ps
```

Check Location Service logs:

```sh
docker compose logs --tail=100 location-service
```

Start the frontend in a separate terminal after APISIX is running:

```sh
npm run dev:web
```

The separate Location Compose overlay is no longer required. APISIX is managed by the root Docker Compose configuration and must not be started separately using the standalone gateway Compose file.

### Service ports

| Service | Host port | Internal HTTP port | Internal gRPC port |
| --- | --- | --- | --- |
| User Service | 3001 | 3001 | 50051 |
| Group Service | 3003 | 3002 | 50052 |
| Trip Service | 3002 | 5003 | 50053 |
| Social Service | 7000 | 7000 | - |
| Location Service | 5005 | 5005 | - |
| Notification Service | 5006 | 5006 | - |
| APISIX | 9080 | 9080 | - |

Internal gRPC ports are not published to the host.

### API Gateway

APISIX runs on port `9080` and uses Docker service names for upstream routing.

Location Service routes:

- `/api/v1/trips/:tripId/locations`
- `/api/v1/trips/:tripId/location-sessions`
- `/api/v1/trips/:tripId/location-points`
- `/api/v1/location-sessions/*`
- `/location/socket.io/*`

Vite proxies `/api`, `/location/socket.io` and `/social/socket.io` through APISIX.

### Health checks

Process liveness:

```sh
curl http://localhost:5005/health
```

Database readiness:

```sh
curl http://localhost:5005/ready
```

Map access also requires both membership services to be operational. Database readiness alone does not guarantee membership RPC availability.

Use HTTPS and WSS outside local development.

## Access and data flow

REST and Socket.IO require the same expiring access token. The [Trip RPC](../../shared/proto/trip.proto) supplies the group ID, status and participation decision. The [Group RPC](../../shared/proto/group.proto) verifies current group membership. Both use mutual TLS. Access is denied when a check fails. Sharing stops on confirmed membership loss, manual revocation or expiry. A validly authenticated owner can revoke their own session during a membership outage.

All paths below use the `/api/v1` prefix and a Bearer access token. Requests derive the caller from the token. Trip Service owns the participant endpoints.

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | `/trips/:tripId/participants` | Creator lists or adds participants. POST accepts `userId`. |
| DELETE | `/trips/:tripId/participants/:userId` | Creator removes a participant. |
| POST, GET | `/trips/:tripId/location-sessions` | Start with a duration and first observation, or list active sessions. |
| POST | `/location-sessions/:sessionId/update` | Send a newer observation for an owned active session. |
| POST | `/location-sessions/:sessionId/stop` | Idempotent owner revocation. Returns 204. |
| GET | `/trips/:tripId/locations` | Current positions, points, active sessions and the viewer's arrivals. |
| GET, POST | `/trips/:tripId/location-points` | List ordered points or create a destination, meeting point or stop. |
| PATCH, DELETE | `/trips/:tripId/location-points/:pointId` | Edit or delete a point. |

- Sharing requires `seq=1` and `durationSeconds` between 1 and `MAX_SHARE_SECONDS` (default maximum 24 hours). Updates must increase sequence and observation time. Each fix requires positive `accuracyM`, ISO `observedAt` and numeric `coordinates.latitude` and `coordinates.longitude`. Only the latest fix is stored. Sessions never extend themselves.
- A position is hidden after 30 seconds or session expiry, whichever comes first. Stop deletes the position. Stopped session metadata and published outbox entries have a one-day TTL. The expiry worker runs each second and membership checks run every 15 seconds. A cleanup worker removes arrivals on closure and map points on confirmed trip deletion.
- Arrival requires two fixes 5–30 seconds apart after the last change to coordinates or radius. Each fix must have accuracy within half the radius and distance plus accuracy inside the radius. Default radius is 100 m. Arrival is recorded once per user and point revision.
- Connect Socket.IO on namespace `/location`, path `/location/socket.io`, with `auth.token`. Emit `location:subscribe` with `{ tripId }`. A successful acknowledgment permits fetching the snapshot. `location:changed` carries no coordinates. On `location:access-lost` or disconnect the client clears the map and stops collection. The client also refreshes every 15 seconds. Realtime signals are local to one Location Service instance. Social chat uses its own transport.

## RabbitMQ

Location writes business events in the same MongoDB transaction as the change. The [shared publisher](../../shared/messaging/publisher.js) owns the event envelope and routing. The service declares no exchanges, queues or bindings. Event payloads exclude coordinates.

| Event | Trigger |
| --- | --- |
| `location.shared` | First accepted position in a session |
| `location.updated` | First fresh observation after the prior one became stale or absent |
| `location.sharing.stopped` | Manual stop, expiry or revoked access |
| `location.destination.added` | Creation of a destination or conversion of another point to a destination |
| `location.arrived` | First confirmed arrival for a point revision |

Keep `LOCATION_PUBLISH_EVENTS=false` until the team confirms the shared contract and consumer bindings.

The root Docker Compose configuration currently disables Location Service event publishing.

Pending entries accumulate while disabled. Review outstanding entries before enabling delivery with `RABBITMQ_URL` and `LOCATION_PUBLISH_EVENTS=true`. Update the Compose environment override as well when enabling publishing.

Retries preserve the event ID. Consumers should deduplicate on that ID. The relay marks entries failed after ten unsuccessful attempts.

## Verification

Run from the repository root:

```sh
npm test --workspace=@treksync/location-service
npm test --workspace=frontend
npm run lint --workspace=frontend
npm run build:web
```

The default integration test runs real HTTP, Socket.IO and loopback gRPC handlers with isolated collection doubles and temporary signing keys. To test MongoDB transactions and indexes, set `LOCATION_TEST_MONGODB_URI` to a disposable replica set URI. The test creates and drops its own randomly named database. The publisher retry test uses a fake publisher.

## Current integration status

- Unified Docker Compose configuration prepared.
- APISIX route configuration prepared.
- Frontend WebSocket proxy configured.
- Runtime integration and end-to-end verification pending.
- Location event publishing disabled until shared event contracts are confirmed.
- Floci integration is handled separately.
