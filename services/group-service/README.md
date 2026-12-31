# TrekSync Group Service

Group Service owns groups, roles, invitations, join requests and their MongoDB transactions. The React app uses the shared authenticated Axios client through APISIX on port 9080. The unversioned route is `/api/groups`. Group HTTP listens on 3002, mapped to 3003 on the Compose host. `GET /api/health` returns 200 after startup. The health response does not check the event relay.

See [all 21 REST contracts, methods, request bodies and status codes](../../docs/05-api/API_DOCUMENTATION.md#5-group-service-apis) and the [Notification Service handoff](../../docs/07-development/GROUP_INVITATION_HANDOFF.md).

## Authority and data

Every business route verifies a User Service RS256 bearer token with a finite expiration and an ObjectId `userId`. The server derives the actor from this claim. Success responses include `success`, `message` and, where applicable, `data`. Creation returns 201, other successes 200. Errors return `success: false` and a message. Invalid fields or IDs give 400, failed authentication 401, forbidden access 403, missing resources 404, conflicting state or capacity 409 and bodies over 100 KB 413. Server errors use a generic response.

| Operation | Owner | Admin | Member | Other authenticated user |
| --- | --- | --- | --- | --- |
| Create, own list, public discovery | Yes | Yes | Yes | Yes |
| Details including members | Yes | Yes | Yes | No |
| Edit details, invite, list and review requests | Yes | Yes | No | No |
| Delete, assign admin/member, transfer ownership | Yes | No | No | No |
| Remove another user | Admin or member | No | No | No |
| Leave | Transfer first | Yes | Yes | No |
| Change join policy | Yes | No | No | No |
| Create, list or revoke links | Yes | Yes | No | No |
| Ask to join | Already joined | Already joined | Already joined | Public approval mode only |
| Join directly | Already joined | Already joined | Already joined | Public direct mode only |
| Redeem a link | Already joined | Already joined | Already joined | Active link and free seat |
| List or respond to invitations | Only as recipient | Only as recipient | Only as recipient | Only as recipient |

The creator starts as owner. Transfer atomically makes the old owner an admin and another existing member the owner. Use current membership roles for authorization. `createdBy` records history. Public discovery omits the roster. Details resolve names through `GetUsersByIds` for authorized members only. A profile outage can leave labels unavailable. Names and descriptions are limited to 100 and 1,000 characters respectively. Capacity is an integer from 2 to 100 and cannot fall below current membership.

### Invitations and join requests

- For email invitations, Group calls User Service `GetUserByEmail` and then `CheckUserExists` over mTLS before starting the write transaction. An ObjectId invitation only needs the second check. A successful RPC with `found=false` means no matching account in that directory. Invalid or unavailable dependencies never authorize a write.
- Creation rechecks sender role, capacity and nonmembership. A partial unique index prevents a second pending invitation for the same group and recipient. The same session persists the invitation and a single `group.invitation.created` outbox row. The recipient can accept or reject. Pending invitations do not reserve seats.
- An authenticated nonmember can request a public group once while pending. Only an owner or admin of that group can approve or reject. Approval requires the group to remain public. The requester always comes from the token.
- Acceptance and approval atomically add a single member, settle the pending record and cancel the other pending path. A group write condition protects the final seat. A rejection adds no member. Deletion removes the group's invitation and request records in the same transaction. Deleting the group also clears its links.
- New email invitations expire in seven days. Existing records without an expiry and ObjectId-based invitations retain their previous behavior. Pending queries exclude expired rows. Reissuing retires expired rows without losing their history.
- Public groups default to `joinPolicy: "approval"`. Owners may opt into `direct`. Private groups use approval mode and require an invitation or valid link. Links expire after 24 hours, are revocable and single-use, and store only a SHA-256 digest of 32 random bytes. Treat the fragment from the creation UI as a bearer secret. Redemption requires a signed-in account. Membership and link consumption commit together.
- Minimum membership enforcement and automatic deletion on owner departure remain deferred. Phone invitations require User Service approval of a proposed mTLS `GetUserByPhone` accepting a normalized E.164 number and returning only a match flag and user ID. Agree on caller authorization, enumeration safeguards, rate limits and handling of unverified numbers before implementation.

## Runtime and deployment

### Readiness and local checks

Startup requires a writable replica set or sharded cluster with logical sessions. The standalone MongoDB in `docker-compose.group-dev.yml` cannot run Group transactions. Use the isolated test runner below for local testing. For Compose, supply an authenticated Group database URI reachable from the container, with the correct replica set and authentication database. Loopback inside Group refers to Group itself.

The image health check calls `GET /api/ready` on the internal HTTP port. It returns 200 with `{"ready":true}` or 503 with `{"ready":false}` based on MongoDB topology and connectivity. It does not write test records, check database privileges, verify User RPC or probe RabbitMQ. Keep `GET /api/health` for liveness. Verify transactions and mTLS separately before accepting traffic.

Before publishing events, test a delayed invitation and a duplicate delivery. The relay rechecks the invitation ID, group, sender, recipient, pending status and any stored expiry. Obsolete records become terminal `suppressed` rows. A lookup error uses the retry path. Consumers must still reconcile events delayed after the check. Keep the relay disabled until the consumer and real delivery have been verified.

Use Node 24 or newer, npm workspaces, MongoDB with a writable replica-set primary (`rs0` locally) and pre-provisioned mTLS certificates. Build the Group Dockerfile from the repository root. The runtime is non-root. Mount public trust material, certificates and private keys read-only at deployment. Do not put credentials into the repository or browser.

| Configuration | Meaning |
| --- | --- |
| `PORT`, `MONGO_URI`, `JWT_PUBLIC_KEY_PATH` | Internal HTTP port, dedicated Group database and User signing public key. Compose maps `GROUP_MONGO_URI` to `MONGO_URI` |
| `USER_GRPC_ADDRESS`, `USER_GRPC_TIMEOUT_MS` | User RPC target `user-service:50051` and per-call deadline, default 3000 ms. User HTTP uses 3001 |
| `GRPC_CA_PATH`, `GRPC_CLIENT_CERT_PATH`, `GRPC_CLIENT_KEY_PATH` | Outgoing CA bundle and Group client identity for User RPC |
| `GROUP_GRPC_PORT`, `GROUP_GRPC_CA_PATH`, `GROUP_GRPC_SERVER_CERT_PATH`, `GROUP_GRPC_SERVER_KEY_PATH` | Mandatory client-authenticated server on port 50052 for `ValidateGroupMembership` and `CheckInvitationEvents`. See `shared/proto/group.proto` |
| `GROUP_OUTBOX_ENABLED`, `RABBITMQ_URL` | The relay defaults to false while events accumulate. Set true only after approval and binding. Use a secret URL for the existing RabbitMQ instance |
| `NODE_ENV` | Use production outside development. Keep logs free of request payloads, credentials and tokens |

Ensure unique pending invitation and join-request indexes and outbox indexes exist before accepting traffic. With automatic index creation disabled, provision them separately. Deploy the consumer before enabling the relay. Review any accumulated invitations first. Delivery is at least once with bounded retries and idempotent consumer requirements. Notification handles registrations and reconciles invitations against Group over mTLS. A 201 does not imply a delivered notification.

### Compose startup and acceptance

Supply the authenticated Group URI through the root process environment. Use the User signing public key at `services/user-service/keys/public.pem` for verifier mounts. Provision the existing CA, Group server identity under `certs/group-service-server`, Group client under `certs/group-service`, and dedicated client identities for Notification, Trip, Location and Social according to Compose. Server SANs must cover the service DNS names. Confirm all bind sources exist before startup. Keep private material outside version control.

On a provisioned environment validate with `docker compose config --quiet` then start with `docker compose up -d --build`. Include the same local override files in both commands if using a recovery volume. Never switch the broker volume during rollout. Verify the consumer binding and delivery before enabling the relay in that environment.

For isolated acceptance only, expose the QA gateway on 127.0.0.1 port 19080 with a writable authenticated replica set, test credentials, disposable accounts and the verified relay. Build with `npm.cmd run build:web`. Set `CHROME_BIN`, `PLAYWRIGHT_CORE_PATH` (absolute module directory) and `TREKSYNC_ISOLATED_QA=true`. Run `node scripts/tests/group-acceptance.mjs` from the root. This writes test records and saves screenshots in `build/tsqa-evidence`. Never target development or production data.

## Frontend

Run `npm.cmd run dev:web` from the root. Use the same-origin proxy or set `VITE_DEV_API_PROXY_TARGET` for the development gateway. Only set `VITE_API_BASE_URL` to a trusted gateway because it receives bearer headers. Group pages use account-scoped React Query reads and cancellation. Successful writes invalidate the affected group views, Trips group selector and notifications. The invitations page works independently of the notification feed.

## Automated checks

Run from the root. Install dependencies with `npm ci` in a clean checkout. Use OpenSSL on PATH or supply `OPENSSL_BIN` for ephemeral certificates. The isolated runner requires a MongoDB 8 server binary on PATH or `MONGOD_BINARY`. It starts a temporary loopback primary and cleans up its own files. HTTP and MongoDB writes are real. User directory lookups use test fixtures over real mTLS. Broker confirmations use a simulated AMQP channel.

```powershell
npm.cmd run lint
npm.cmd test --workspace=frontend
npm.cmd run build:web
node --test services/user-service/tests/grpc-email-lookup.test.js shared/events/group-notifications/v1/contracts.test.js
npm.cmd test --workspace=@treksync/notification-service
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\tests\verify-group-invitations.tests.ps1
node services/group-service/scripts/testReplicaSet.js
git diff --check
```

Alternatively run `npm.cmd test --workspace=@treksync/group-service` against a dedicated test replica set on 127.0.0.1:27018. The helper accepts only approved database names and local, non-27017 ports with no database path in `TEST_MONGO_URI`. Never point tests at the project database.

For optional browser checks, use an isolated Playwright Core installation and a local Chrome executable. The first script intercepts all HTTP responses. The second uses separate browser contexts, test-signed tokens, the real local Group API, and an isolated replica set. Profile and notification responses are fixtures.

```powershell
npm.cmd install --prefix .\node_modules\.group-qa --no-save --ignore-scripts playwright-core
$env:PLAYWRIGHT_CORE_PATH = (Resolve-Path .\node_modules\.group-qa\node_modules\playwright-core).Path
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node scripts/tests/group-browser.mjs
$env:GROUP_BROWSER_TEST = 'true'
node services/group-service/scripts/testReplicaSet.js
Remove-Item Env:GROUP_BROWSER_TEST
```

## One live verification workflow

1. Supply the approved service environment files, CA bundle, JWT public key and client/server mounts. Provide `GROUP_MONGO_URI` privately in the PowerShell process environment. Confirm the existing `rs0` keyfile volume and primary, User Service, broker and APISIX are available. In Compose, APISIX forwards Group requests to `group-service:3002`. Port 3003 is for direct host checks. Keep the relay disabled until the [consumer handoff](../../docs/07-development/GROUP_INVITATION_HANDOFF.md) is complete.
2. In PowerShell at the root, validate without printing expanded secrets. Start the existing stack and check the non-writing preflight. Use a group and two distinct accounts explicitly authorized for testing. The script's historical default group has no verified ownership. Pass the selected ID explicitly.

```powershell
$compose = @('-f', 'docker-compose.yml', '-f', 'docker-compose.local-mtls.yml')
foreach ($override in @('docker-compose.local-auth.yml', 'docker-compose.local-rabbitmq.yml')) {
    if (Test-Path -LiteralPath $override) { $compose += @('-f', $override) }
}
docker compose @compose config --quiet
if ($LASTEXITCODE) { throw 'Invalid Compose configuration' }
docker compose @compose up -d --build mongodb rabbitmq user-service group-service
if ($LASTEXITCODE) { throw "Service startup failed" }
# The flow includes preflight checks. Use -VerifyOnly separately for a known registered invitee.
$group = Read-Host 'Authorized test group ObjectId'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\scripts\verify-group-invitations.ps1" -RunInvitationFlow -GroupId $group
```

3. Follow the secure prompts. Only enter `REGISTER` for an approved missing test account. Confirm both RPC checks, separate successful logins, owner/admin role, capacity, nonmembership and no equivalent pending invitation. Only enter `CREATE` for an approved write. Existing invitations must be reviewed separately.
4. Pause at `ACCEPT`. With the coordinated binding enabled, use approved read-only tools to correlate invitation ID, outbox event ID and the invitee's single unread notification. Check the unread count in a separate signed-in browser profile and confirm the owner cannot list or mark that record read. Without the consumer, verify the pending invitation directly. Leave the notification check blocked.
5. Enter `ACCEPT` only with approval. Verify accepted status, both fresh membership reads, persistence after reload and member restrictions. For a separate authorized rejection case, leave the invitation pending at the prompt and decline it in the invitee UI. Verify it disappears without membership. Test capacity, unauthorized responses and retries only with authorized fixtures. Do not paste tokens or passwords into logs, commands or reports.
