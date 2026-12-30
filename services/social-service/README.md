# TrekSync Social Service

Social Service stores messages and image metadata in MongoDB. It verifies the caller's JWT and checks current group membership with Group Service over mTLS gRPC. The [project API contract](../../docs/05-api/API_DOCUMENTATION.md#71-messaging-apis) describes the HTTP routes. Socket.IO delivers message events. Local image storage uses Floci S3.

Run the commands below from the repository root. Choose one setup at a time because the Compose stacks share host ports 7000 and 27017.

## Group chat in the unified frontend

1. Start the User, Group and Social services and the existing gateway with `docker compose -f infrastructure/apisix/compose.yaml up -d`. APISIX needs to reach Social Service on host port 7000. Use `npm run dev:web` from the repository root.
2. In two separate browser profiles, sign in as different members of one group. Open **Group Details → Group chat**. The protected route is `/groups/:groupId/chat`. Check both sender names, profile photos or initial avatars and local timestamps. Enter sends a message and Shift+Enter inserts a line break.
3. Send messages in both directions and delete a message as its author. Load older messages after 30 entries. Disconnect one browser, send a message from the other, reconnect and check for a single copy. A third account outside the group must be denied. Removing a member prevents subsequent delivery and the next delivery check clears their chat.
4. Both Compose stacks start Floci automatically. Try a JPEG, PNG or WebP, with or without a caption, and verify the other member can preview and download it. If storage becomes unavailable, remove the attachment to send the draft as text.

The gateway strips `/api/v1/social` from authenticated HTTP requests and maps `/social/socket.io/` to `/socket.io/` for polling and WebSocket upgrades. Forward both paths in production. The client joins with `group:join` before loading history and refreshes after reconnecting. The service checks membership for each recipient before emitting `message:new` or `message:deleted`. Keep access tokens in the Socket.IO authentication payload and the HTTP authorization header.

For an image message, reserve, PUT and complete the upload, then POST `{ "mediaId": "...", "content": "Optional caption" }` to the existing messages endpoint. The image must be ready, uploaded by the authenticated sender and belong to the same group. Message deletion and group image deletion are independent operations. The standalone signed PUT is the only storage request made directly from the browser. Thumbnails and downloads require a fresh authorization check through the gateway.

## Run with the team stack

Use the [root Compose file](../../docker-compose.yml) for communication with Group Service. Social Service starts by default. The team stack needs its usual service environment files, MongoDB credentials, external keyfile volume and initialized replica set.

1. Create `services/social-service/.env` from [`.env.example`](.env.example) if you don't already have one. Keep this file private.
2. Set `MONGODB_URI` to your authenticated connection string for database `treksync_social` on `mongodb:27017`. Replace the example credentials and use the authentication database assigned to the service account. The replica set is `rs0`. Inside the container, `127.0.0.1` refers to Social Service itself.
3. Place the trusted CA in `certs/ca/ca.crt` and the Social Service client certificate and private key in `certs/social-service/client.crt` and `certs/social-service/client.key`. Docker mounts these files read-only. Keep all private keys out of Git.
4. Confirm that Group Service serves `ValidateGroupMembership` on port 50052, trusts the client certificate and has a server certificate valid for `group-service`. The two services use [the shared group contract](../../shared/proto/group.proto).
5. The root stack mounts `certs/group-service/server.crt` and `server.key` alongside the existing `ca.crt`, `client.crt` and `client.key` in that directory. Keep the CA consistent across services.

```sh
docker compose up -d --build
docker compose ps social-service floci
docker compose logs social-service
```

To run just Social Service and its declared dependencies, use `docker compose up -d --build social-service`. To stop only Social Service, run `docker compose stop social-service`.

## Docker media storage

The team stack reuses the [standalone Floci definition](compose.yaml). Social Service waits for the Floci health check, creates the private bucket if missing and applies the upload CORS and pending-object expiration rules before listening. A failed setup is visible in the Social Service logs. Only use a dedicated development bucket.

* The service reads and writes through `http://floci:4566`. Upload URLs are signed separately for `http://127.0.0.1:4566` on the Docker host. Run the browser on that machine. The emulator uses shared test credentials and is for local development only.
* Stop native Floci first or set `FLOCI_PORT` in the shell before starting Compose to publish a different local port. The root stack also reads this setting from the root `.env`. Compose sets both endpoints automatically.
* Set `CLIENT_URL` to the exact browser origin, default `http://localhost:5173`. The default bucket is `treksync-media` and the size limit is 10 MiB. For the team stack set `CLIENT_URL`, `FLOCI_BUCKET` and `MEDIA_MAX_BYTES` in `services/social-service/.env`. Recreate Social Service after changing them.
* The project-specific `floci_data` volume survives container recreation and ordinary `docker compose down`. Native Floci data and the two Compose projects use separate storage. Keep volumes when stopping the stack.

## Run standalone

The standalone stack starts Social Service, Floci and an unauthenticated local MongoDB bound to loopback. It supports startup, bucket setup, health checks and HTTP validation. It doesn't start Group Service or mount mTLS keys. Requests that need membership verification return 503 without that dependency.

```sh
docker compose -f services/social-service/compose.yaml up --build --wait
docker compose -f services/social-service/compose.yaml logs
docker compose -f services/social-service/compose.yaml down
```

Run the last command when finished. It preserves the local database volume.

## Run with Node.js

Use Node.js 26 and npm workspaces. Copy the example environment file only if the service has no local `.env`. For a local database, use `mongodb://127.0.0.1:27017/treksync_social`.

```sh
npm ci --workspace=@treksync/social-service
docker compose -f services/social-service/compose.yaml up --wait mongodb
npm run dev --workspace=@treksync/social-service
```

Use `npm start --workspace=@treksync/social-service` to run without live reload. Stop the database afterwards with `docker compose -f services/social-service/compose.yaml down`.

| Variable | Behavior |
| --- | --- |
| `PORT` | HTTP port, default 7000 |
| `MONGODB_URI` | MongoDB connection string. Existing files using `MONGODB_URL` still work if `MONGODB_URI` is empty or unset. |
| `GROUP_GRPC_ADDRESS` | Root Compose uses `group-service:50052`. For local Node.js, use a reachable host and port matching the server certificate. The root stack does not publish port 50052 to the host. |
| `GROUP_GRPC_TIMEOUT_MS` | Positive integer deadline in milliseconds, default 3000 |
| `GRPC_CA_PATH` | Trusted CA certificate for Group Service |
| `GRPC_CLIENT_CERT_PATH` | Social Service client certificate |
| `GRPC_CLIENT_KEY_PATH` | Matching client private key |

Local certificate paths are relative to `services/social-service` when running via the workspace commands. Root Compose supplies the in-container paths. The gRPC connection opens on the first membership check. On shutdown, the server finishes active HTTP requests, closes the gRPC client and disconnects MongoDB.

## Native Floci without Docker

Run the native Floci executable, Social Service and the uploading browser on the same machine. Both the service and the browser contact the loopback endpoint. This setup uses Floci's built-in test credentials and a dedicated local bucket. Keep it on a trusted development machine. Anyone with local access to Floci can use its test credentials.

Copy the Floci settings from [`.env.example`](.env.example) into the service's local `.env`. The defaults are `FLOCI_ENDPOINT=http://127.0.0.1:4566`, `FLOCI_BUCKET=treksync-media`, `MEDIA_MAX_BYTES=10485760` and `CLIENT_URL=http://localhost:5173`. The app restricts storage to loopback and never needs AWS account credentials.

If Floci is stopped, run the following in PowerShell at the repository root. Adjust the binary path if needed. Keep that terminal open. This uses Floci 2.7.0 with a persistent directory excluded from Git and Docker builds.

```powershell
$env:QUARKUS_HTTP_HOST = "127.0.0.1"
$env:FLOCI_PORT = "4566"
$env:FLOCI_SERVICES_S3_ENFORCE_AUTH = "true"
$env:FLOCI_STORAGE_MODE = "persistent"
$env:FLOCI_STORAGE_PERSISTENT_PATH = Join-Path $PWD ".floci\data"
& "$HOME\Downloads\floci-aws-windows-amd64.exe"
```

In another terminal, initialize the bucket and run a disposable upload test.

```sh
npm run floci:setup --workspace=@treksync/social-service
npm run test:floci --workspace=@treksync/social-service
```

Setup creates the bucket if needed, checks anonymous listing is denied, and replaces its CORS and lifecycle rules. It allows PUT from `CLIENT_URL` and expires unclaimed `pending/` objects after a day. The test runs HTTP and gRPC on temporary local ports with temporary JWT keys, in-memory database responses and the actual Group Service membership handler. It checks upload, thumbnail, download, revocation and deletion against Floci and cleans up its files. A running MongoDB or Group Service is unnecessary for this test.

For real group data, start Social Service using the Node.js instructions with a reachable MongoDB and Group Service, including its mTLS files. Run [media.http](requests/media.http) with `TREKSYNC_TOKEN` and `TREKSYNC_GROUP_ID`. All Social Service requests require a bearer token.

1. Request `POST /groups/:groupId/media/upload-url` with `originalName`, `mimeType` and `sizeBytes`. A signed PUT URL lasts five minutes. JPEG, PNG and WebP are supported up to 10 MiB by default.
2. PUT the exact file bytes with the matching Content-Type directly to `data.uploadUrl`. Use a plain request without the TrekSync authorization header or multipart encoding.
3. POST `{ "mediaId": "..." }` to `/groups/:groupId/media/complete` within 15 minutes of reservation. The service checks the uploaded bytes, generates a WebP thumbnail and publishes separate copies. Reusing the staging URL cannot change a published file.
4. GET `/groups/:groupId/media` lists ready images, newest first. Pass `limit` (1–100) and the previous page's `nextCursor` as `cursor`. GET `/media/:mediaId` returns details. Fetch `thumbnailUrl` or the `downloadUrl` from GET `/media/:mediaId/download-url` relative to Social Service with the bearer token. The service checks membership again on every read. Only the uploader with current membership can DELETE `/media/:mediaId`.

## Check the API

Use [health.http](requests/health.http) or open [health](http://127.0.0.1:7000/health) and [readiness](http://127.0.0.1:7000/ready). Health returns 200 while HTTP is running. Readiness checks MongoDB and returns 503 if disconnected. A successful readiness check does not exercise Group Service.

For [messages.http](requests/messages.http), provide `TREKSYNC_TOKEN` and `TREKSYNC_GROUP_ID` in the REST Client process environment. Use a User Service token without the `Bearer` prefix and a group where that user is a member. The server verifies RS256 signatures with the shared public key and requires an expiry and a valid `userId`.

| Method and path | Expected result |
| --- | --- |
| `POST /groups/:groupId/messages` | 201 with the saved message. Send a JSON body such as `{"content":"Hello"}`. The token determines the sender. |
| `GET /groups/:groupId/messages?limit=20` | 200 with `data.messages`, `data.hasMore` and `data.nextCursor`. The limit ranges from 1 to 100 and defaults to 20. |
| `DELETE /messages/:messageId` | 200 with the deleted message ID, conversation ID and group ID. Only the sender with current membership can delete the message. |

The first history request returns the newest page in chronological order. When `hasMore` is true, pass `nextCursor` as `cursor` to fetch the previous page. Prepend those older messages to the chat. Cursors must identify a message in the same conversation.

Each group maps to one conversation. Messages store `conversationId` and `senderId`. Group Service owns membership. An invalid request returns 400, missing or invalid authentication returns 401, and denied access returns 403. Missing resources return 404. For 503 on messaging while readiness is healthy, check the gRPC address, certificates and Group Service availability.

## Run tests

```sh
npm test --workspace=@treksync/social-service
```

The suite uses temporary RSA keys, local HTTP and gRPC ports, and mocked database operations. Tests exercise the shared protobuf contract over a loopback test transport. They require no Docker, developer credentials or live services. To verify the deployed mTLS connection, run the message requests against the team stack with a member and a non-member.
