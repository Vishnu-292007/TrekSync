
# TrekSync Social Service

Social Service stores group messages and image metadata in MongoDB. It verifies JWT authentication and current group membership through mTLS gRPC.

The [project API contract](../../docs/05-api/API_DOCUMENTATION.md#71-messaging-apis) describes the HTTP routes. Socket.IO delivers real-time message events. Local image storage uses Floci S3.

## Architecture

| Component | Responsibility |
| --- | --- |
| Social Service | Messaging, media management and authorization |
| MongoDB | Conversations, messages and image metadata |
| Group Service | Membership verification through mTLS gRPC |
| Socket.IO | Real-time message events |
| Floci | Local S3-compatible object storage |
| APISIX | Central API gateway |

Run all commands from the repository root.

Choose one Social Service setup at a time to avoid conflicting host ports.

## Run with the team stack

Use the [root Compose file](../../docker-compose.yml).

### Prerequisites

1. Configure the root and service environment files.
2. Ensure MongoDB credentials, the external keyfile volume and the initialized replica set rs0 are available.
3. Create services/social-service/.env from .env.example if it does not already exist.
4. Configure MONGODB_URI for the authenticated treksync_social database on mongodb:27017.
5. Place the trusted CA in certs/ca/ca.crt.
6. Place the Social Service client certificate and private key in certs/social-service/client.crt and certs/social-service/client.key.
7. Ensure Group Service has its server certificate and key, trusts the CA and serves ValidateGroupMembership on port 50052.

The Group Service server certificate must be valid for group-service.

Both services use the [shared group contract](../../shared/proto/group.proto).

Keep credentials and private keys out of Git.

### Start the complete stack

```sh
docker compose up -d --build
docker compose ps
docker compose logs social-service
```

Social Service waits for Floci to become healthy and automatically initializes the media bucket before starting its HTTP server.

Start only Social Service and its dependencies:

```sh
docker compose up -d --build social-service
```

Stop only Social Service:

```sh
docker compose stop social-service
```

## Docker-based Floci storage

Root Compose reuses the Floci definition in [compose.yaml](compose.yaml).

| Setting | Value |
| --- | --- |
| Image | floci/floci:2.7.0 |
| Container | treksync-floci |
| Internal endpoint | http://floci:4566 |
| Default host endpoint | http://127.0.0.1:4566 |
| Default bucket | treksync-media |
| Persistent volume | treksync_floci_data |
| S3 authentication | Enabled |
| Storage mode | Persistent |

FLOCI_ENDPOINT handles internal S3 operations.

FLOCI_PUBLIC_ENDPOINT generates browser-accessible signed upload URLs.

Root Compose configures both endpoints automatically. Set FLOCI_PORT in the root .env to change the published host port.

The browser uploads directly to Floci using a signed PUT URL. Social Service performs storage operations through the internal Docker network.

Never rewrite a signed URL hostname because the host is part of its signature.

The emulator is exposed only on the host loopback interface. Run the uploading browser on the Docker host.

Internal endpoints are restricted to loopback addresses or http://floci:4566. Public endpoints must use localhost or 127.0.0.1.

The root named volume survives container recreation and ordinary docker compose down.

Do not use docker compose down -v unless intentionally deleting stored data.

Native Floci and the standalone Compose project use separate storage.

Floci uses shared test credentials and is intended only for local development. Production Amazon S3 requires a separate secure configuration.

## Bucket initialization

The Docker startup command automatically runs scripts/setupFloci.js before starting Social Service.

The setup script:

- Creates the private media bucket if missing.
- Checks that anonymous listing is denied.
- Configures upload CORS for CLIENT_URL.
- Configures expiration of unclaimed pending/ objects after one day.

A setup failure is visible in the Social Service logs.

Use a dedicated development bucket because setup replaces its CORS and lifecycle rules.

For native development, initialize the bucket manually:

```sh
npm run floci:setup --workspace=@treksync/social-service
```

The setup script and Social Service must use the same bucket.

## Group chat in the unified frontend

Start the root Docker stack and frontend:

```sh
docker compose up -d --build
npm run dev:web
```

Open http://localhost:5173.

### End-to-end verification

1. Sign in as two different members of the same group using separate browser profiles.
2. Open Group Details > Group chat.
3. Verify sender names, avatars and local timestamps.
4. Send messages in both directions.
5. Verify Enter sends a message and Shift+Enter inserts a line break.
6. Delete a message as its author.
7. Load older messages after 30 entries.
8. Disconnect one browser, send a message from the other and reconnect. Verify that messages are not duplicated.
9. Upload a JPEG, PNG or WebP image with or without a caption.
10. Verify that the other member can preview and download the image.
11. Verify that a third account outside the group is denied.
12. Remove a member and verify that subsequent message delivery and access are revoked.

If storage becomes unavailable, remove the attachment to send the draft as text.

The protected frontend route is /groups/:groupId/chat.

The client joins using group:join before loading history and refreshes after reconnecting.

The service checks membership for recipients before emitting message:new or message:deleted.

Access tokens belong in the Socket.IO authentication payload and HTTP Authorization header.

## Image messages

Reserve, upload and complete the image before posting a message containing:

```json
{
  "mediaId": "...",
  "content": "Optional caption"
}
```

The image must be ready, uploaded by the authenticated sender and belong to the same group.

Message deletion and group image deletion are independent operations.

Only the signed PUT upload goes directly from the browser to storage.

Thumbnails and downloads require authorization through Social Service.

## API gateway integration

APISIX is available at http://127.0.0.1:9080.

The frontend uses APISIX rather than individual microservice ports.

| Direct Social Service route | Gateway route |
| --- | --- |
| /groups/:groupId/messages | /api/v1/social/groups/:groupId/messages |
| /messages/:messageId | /api/v1/social/messages/:messageId |
| /groups/:groupId/media | /api/v1/social/groups/:groupId/media |
| /groups/:groupId/media/upload-url | /api/v1/social/groups/:groupId/media/upload-url |
| /groups/:groupId/media/complete | /api/v1/social/groups/:groupId/media/complete |
| /media/:mediaId | /api/v1/social/media/:mediaId |
| /socket.io/ | /social/socket.io/ |

APISIX strips /api/v1/social from Social Service requests.

The existing /api/v1/groups, /api/v1/messages and /api/v1/media routes also support the corresponding messaging and media operations configured in APISIX.

The gateway maps /social/socket.io/ to /socket.io/ for polling and WebSocket upgrades.

The internal upstream is social-service:7000.

Relative thumbnail and download URLs must be resolved using the appropriate gateway API prefix.

Signed Floci upload URLs must not be rewritten or routed through APISIX.

Production deployment must forward the HTTP and Socket.IO paths securely.

## Media API workflow

Use the team stack or a native Social Service with reachable MongoDB and Group Service.

Use [media.http](requests/media.http) for direct requests or [media.gateway.http](requests/media.gateway.http) for gateway requests.

Configure TREKSYNC_TOKEN and TREKSYNC_GROUP_ID in the REST Client process environment.

All media API requests require a bearer token.

1. POST /groups/:groupId/media/upload-url with originalName, mimeType and sizeBytes.
2. PUT the exact file bytes to data.uploadUrl using the matching Content-Type. Do not send the TrekSync Authorization header or multipart encoding.
3. POST {"mediaId":"..."} to /groups/:groupId/media/complete within 15 minutes of reservation.
4. GET /groups/:groupId/media to list ready images.
5. GET /media/:mediaId to retrieve image details.
6. Retrieve the authorized thumbnail or download URL.
7. DELETE /media/:mediaId as the uploader with current group membership.

Signed upload URLs expire after five minutes.

JPEG, PNG and WebP are supported up to 10 MiB by default.

The service validates uploaded bytes, generates a WebP thumbnail and publishes separate copies.

Reusing the staging URL cannot change a published file.

Media lists return the newest images first. Use limit (1-100) and nextCursor for pagination.

Current group membership is checked on every media read.

## Messaging API

Use [messages.http](requests/messages.http).

Provide TREKSYNC_TOKEN and TREKSYNC_GROUP_ID.

Use a valid User Service token without the Bearer prefix.

| Method and path | Expected result |
| --- | --- |
| POST /groups/:groupId/messages | 201 with saved message |
| GET /groups/:groupId/messages?limit=20 | 200 with messages and pagination |
| DELETE /messages/:messageId | 200 with deleted message identifiers |

Example message body:

```json
{
  "content": "Hello"
}
```

The authenticated token determines the sender.

Only the sender with current group membership can delete a message.

The first history request returns the newest page in chronological order.

When hasMore is true, pass nextCursor as cursor to retrieve older messages.

Cursors must identify a message in the same conversation.

Each group maps to one conversation. Group Service owns membership.

## Environment variables

| Variable | Behavior |
| --- | --- |
| PORT | HTTP port, default 7000 |
| MONGODB_URI | MongoDB connection string |
| MONGODB_URL | Legacy fallback when MONGODB_URI is empty or unset |
| GROUP_GRPC_ADDRESS | Group Service gRPC address |
| GROUP_GRPC_TIMEOUT_MS | Deadline, default 3000 milliseconds |
| GRPC_CA_PATH | Trusted CA certificate |
| GRPC_CLIENT_CERT_PATH | Social Service client certificate |
| GRPC_CLIENT_KEY_PATH | Matching private key |
| FLOCI_ENDPOINT | Internal storage endpoint |
| FLOCI_PUBLIC_ENDPOINT | Browser signing endpoint; defaults to FLOCI_ENDPOINT |
| FLOCI_BUCKET | Private bucket, default treksync-media |
| MEDIA_MAX_BYTES | Maximum upload size, default 10485760 bytes |
| CLIENT_URL | Allowed frontend origin, default http://localhost:5173 |

Local certificate paths are relative to services/social-service when running workspace commands.

Root Compose supplies the container paths and Group Service hostname.

Native Node.js requires a reachable gRPC address matching the server certificate.

Root Compose does not publish Group Service gRPC port 50052 to the host.

Set CLIENT_URL to the exact browser origin.

Recreate Social Service after changing its environment configuration.

## Run standalone

The standalone stack starts Social Service, Floci and an unauthenticated local MongoDB bound to loopback.

It supports startup, bucket initialization, health checks and HTTP validation.

It does not start Group Service or mount mTLS keys. Requests requiring membership verification return 503 without that dependency.

```sh
docker compose -f services/social-service/compose.yaml up --build --wait
docker compose -f services/social-service/compose.yaml logs
docker compose -f services/social-service/compose.yaml down
```

The last command preserves the local storage volumes.

Do not run this stack alongside the root stack on conflicting ports.

## Run with Node.js

Use Node.js 26 and npm workspaces.

Configure the service environment for native development.

For standalone MongoDB, use:

mongodb://127.0.0.1:27017/treksync_social

```sh
npm ci --workspace=@treksync/social-service
docker compose -f services/social-service/compose.yaml up --wait mongodb
npm run dev --workspace=@treksync/social-service
```

Use the following to run without live reload:

```sh
npm start --workspace=@treksync/social-service
```

Native development also requires reachable Floci and Group Service for media and membership operations.

Stop the standalone database afterwards:

```sh
docker compose -f services/social-service/compose.yaml down
```

## Native Floci setup

As an alternative to Docker-based Floci, run the native Floci executable on the uploading browser's machine.

Do not run both Floci instances on the same port.

Configure the service .env:

```dotenv
FLOCI_ENDPOINT=http://127.0.0.1:4566
FLOCI_PUBLIC_ENDPOINT=http://127.0.0.1:4566
FLOCI_BUCKET=treksync-media
MEDIA_MAX_BYTES=10485760
CLIENT_URL=http://localhost:5173
```

Run the following in PowerShell from the repository root.

Adjust the executable path if necessary.

```powershell
$env:QUARKUS_HTTP_HOST = "127.0.0.1"
$env:FLOCI_PORT = "4566"
$env:FLOCI_SERVICES_S3_ENFORCE_AUTH = "true"
$env:FLOCI_STORAGE_MODE = "persistent"
$env:FLOCI_STORAGE_PERSISTENT_PATH = Join-Path $PWD ".floci\data"
& "$HOME\Downloads\floci-aws-windows-amd64.exe"
```

Keep that terminal open.

In another terminal, initialize the bucket:

```sh
npm run floci:setup --workspace=@treksync/social-service
```

## Health and readiness

Use [health.http](requests/health.http).

- Health: http://127.0.0.1:7000/health
- Readiness: http://127.0.0.1:7000/ready

Health returns 200 while HTTP is running.

Readiness checks MongoDB and returns 503 when disconnected.

Readiness alone does not verify current Group Service or Floci connectivity.

## Error handling

| Status | Meaning |
| --- | --- |
| 400 | Invalid request |
| 401 | Missing or invalid authentication |
| 403 | Access denied |
| 404 | Resource not found |
| 503 | Required dependency unavailable |

For messaging or media requests returning 503, check Group Service availability, gRPC configuration, certificates and storage connectivity.

## Regression tests

```sh
npm test --workspace=@treksync/social-service
```

The suite uses temporary RSA keys, local HTTP and gRPC ports and mocked database operations.

It does not require Docker, developer credentials or live services.

Storage tests cover native compatibility, separate endpoints, signed URLs, invalid endpoint rejection and client cleanup.

## Floci integration tests

Start Floci and initialize the bucket before running:

```sh
npm run test:floci --workspace=@treksync/social-service
```

Configure the native test endpoint to match the published Floci port.

The tests use temporary JWT keys, in-memory database responses and the actual Group Service membership handler.

They exercise PNG, JPEG and WebP uploads, thumbnails, downloads, membership revocation and deletion.

A running MongoDB or Group Service is unnecessary for these tests.

## Docker storage connectivity

```sh
docker compose exec social-service node --input-type=module -e "import {getMediaStorage,closeMediaStorage} from './src/config/mediaStorage.js'; import {HeadBucketCommand} from '@aws-sdk/client-s3'; try {const {client,bucket}=getMediaStorage(); await client.send(new HeadBucketCommand({Bucket:bucket})); console.log('Floci bucket accessible from Social Service');} finally {closeMediaStorage();}"
```

Expected output:

```text
Floci bucket accessible from Social Service
```

## Verification status

Before integration with PR #40:

- Social Service regression tests: 42 passed.
- Floci integration tests: 3 passed.
- Docker internal bucket access: verified.
- Docker storage write, read and delete: verified.
- Container-generated signed upload from Windows host: verified.
- Authenticated browser media workflow through APISIX: verified.
- Browser signed upload and CORS: verified.
- Thumbnail and original image download: verified.
- Download byte integrity: verified.
- Temporary object cleanup: verified.
- Backend non-member membership rejection: verified.

Pending after integration with PR #40:

- Full regression test rerun.
- Automatic bucket initialization in the merged Docker stack.
- Group chat end-to-end verification.
- Message reconnection and membership revocation checks.
- Authenticated non-member HTTP rejection using a separate browser session.
- Gateway and WebSocket regression testing.

Previous test results do not establish that the merged implementation passes.
