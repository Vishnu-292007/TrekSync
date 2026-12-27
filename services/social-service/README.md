# TrekSync Social Service

Social Service stores text messages in MongoDB. It verifies the caller's JWT and checks current group membership with Group Service over mTLS gRPC. The [project API contract](../../docs/05-api/API_DOCUMENTATION.md#71-messaging-apis) describes the HTTP routes. Real-time delivery, media and calls are future work.

Run the commands below from the repository root. Choose one setup at a time because the Compose stacks share host ports 7000 and 27017.

## Run with the team stack

Use the [root Compose file](../../docker-compose.yml) for communication with Group Service. Social Service starts by default. The team stack needs its usual service environment files, MongoDB credentials, external keyfile volume and initialized replica set.

1. Create `services/social-service/.env` from [`.env.example`](.env.example) if you don't already have one. Keep this file private.
2. Set `MONGODB_URI` to your authenticated connection string for database `treksync_social` on `mongodb:27017`. Replace the example credentials and use the authentication database assigned to the service account. The replica set is `rs0`. Inside the container, `127.0.0.1` refers to Social Service itself.
3. Place the trusted CA in `certs/ca/ca.crt` and the Social Service client certificate and private key in `certs/social-service/client.crt` and `certs/social-service/client.key`. Docker mounts these files read-only. Keep all private keys out of Git.
4. Confirm that Group Service serves `ValidateGroupMembership` on port 50052, trusts the client certificate and has a server certificate valid for `group-service`. The two services use [the shared group contract](../../shared/proto/group.proto).

```sh
docker compose up -d --build
docker compose ps social-service
docker compose logs social-service
```

To run just Social Service and its declared dependencies, use `docker compose up -d --build social-service`. To stop only Social Service, run `docker compose stop social-service`.

## Run standalone

The standalone stack starts Social Service and an unauthenticated local MongoDB bound to loopback. It supports startup, health checks and HTTP validation. It doesn't start Group Service or mount mTLS keys. Requests that need membership verification return 503 without that dependency.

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
