# TrekSync - Group Service

## 1. Overview

The Group Service manages group creation, membership,
invitations, join requests and group-level permissions.

## 2. Features

- Public and private groups.
- Public group discovery.
- Group invitations and join requests.
- Owner, admin and member roles.
- Ownership transfer.
- Group capacity enforcement.
- JWT authentication using RS256.
- MongoDB transaction support.
- Automatic cancellation of redundant membership requests.

## 3. Technology Stack

| Technology | Purpose |
| --- | --- |
| Node.js | Backend runtime |
| Express.js | HTTP API framework |
| MongoDB | Database |
| Mongoose | Database interaction |
| JSON Web Token | Authentication |
| Docker | Containerization |
| Node.js Test Runner | Automated testing |
| gRPC | Planned internal communication |

## 4. Folder Structure

```text
group-service/
├── keys/
│   └── public.pem
├── requests/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── app.js
│   └── server.js
├── tests/
├── .env.example
├── .gitignore
├── Dockerfile
├── Dockerfile.dockerignore
├── package.json
└── README.md
```

## 5. Prerequisites

- Node.js 24 LTS.
- npm.
- Git.
- Docker Desktop.
- MongoDB replica set.
- User Service public key and valid JWT access tokens.

MongoDB must support transactions.

## 6. Environment Variables

Create a `.env` file inside services/group-service.

```env
PORT=3002
MONGO_URI=<mongodb-connection-string>
```

| Variable | Purpose |
| --- | --- |
| PORT | HTTP server port |
| MONGO_URI | MongoDB connection string |

The actual .env file must not be committed to GitHub.

The Group Service uses the User Service public key
to verify JWT signatures. The private key must remain
with the User Service.

## 7. Install Dependencies

Run from the TrekSync repository root:

```bash
npm ci
```

## 8. Run the Service

Development mode:

```bash
npm run dev --workspace=@treksync/group-service
```

Normal mode:

```bash
npm start --workspace=@treksync/group-service
```

The service connects to MongoDB before starting
the HTTP server.

## 9. Port Configuration

| Environment | Address |
| --- | --- |
| Local development | localhost:3002 |
| Team Docker Compose host | localhost:3003 |
| Docker internal network | group-service:3002 |

## 10. Docker Build

Run from the repository root:

```bash
docker build -f services/group-service/Dockerfile -t treksync-group-service:1.1 .
```

The Docker image uses Node.js Alpine and runs
the application as a non-root user.

Database credentials must be supplied at runtime.

The team Docker Compose configuration is used for
shared-environment integration.

## 11. Health Check

```bash
curl http://localhost:3002/api/health
```

Expected HTTP status: 200 OK.

When using the team's Docker Compose port mapping,
use localhost:3003 instead.

## 12. API Documentation

The Group Service implements 16 authenticated
business endpoints.

Base path:

```text
/api/groups
```

Detailed endpoint documentation:

[Group Service API Documentation](../../docs/05-api/API_DOCUMENTATION.md#5-group-service-apis)

Protected endpoints require:

```http
Authorization: Bearer <access_token>
```

## 13. Automated Testing

The automated tests require a dedicated local MongoDB replica set. The default connection uses port 27018.

Start an isolated test MongoDB container:

```bash
docker run -d --name treksync-mongo-test -p 127.0.0.1:27018:27017 -v treksync-mongo-test-data:/data/db mongo:8.0 --replSet rs0 --bind_ip_all
```

If the container already exists, reuse it instead
of creating another container.

Initialize the replica set on first-time setup:

```bash
docker exec treksync-mongo-test mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```

Wait until the replica set becomes primary.

Run the automated tests from the repository root:

```bash
npm test --workspace=@treksync/group-service
```


### Test Database Configuration

The common database helper is located at
`tests/helpers/testDatabase.js`.

The default MongoDB connection is:

```text
mongodb://127.0.0.1:27018/?replicaSet=rs0&directConnection=true
```

To configure a different local test connection,
set the TEST_MONGO_URI environment variable.

PowerShell example:

```powershell
$env:TEST_MONGO_URI = "mongodb://127.0.0.1:27018/?replicaSet=rs0&directConnection=true"
npm test --workspace=@treksync/group-service
Remove-Item Env:TEST_MONGO_URI
```

Safety restrictions:

- Only local MongoDB addresses are permitted.
- Port 27017 is prohibited.
- Only approved test database names are allowed.
- The URI must not specify a database name.
- Tests do not use the application MONGO_URI.

Always use a dedicated test MongoDB instance.

Test files:

- invitation.rollback.test.js
- joinrequest.rollback.test.js
- membership.cancellation.test.js

The tests verify:

- Membership transaction rollback.
- Invitation cancellation rollback.
- Join request cancellation rollback.
- Automatic cancellation in both membership flows.
- Duplicate membership prevention in those flows.

The current test suite reports five passing tests,
including the parent cancellation test.

The temporary MongoDB instance is intended only
for isolated local development and dummy test data.
It must not be used in production.

## 14. Security

- RS256 JWT signature verification.
- Role-based authorization.
- Backend input validation.
- Group membership verification.
- MongoDB unique partial indexes.
- Transaction-based membership operations.
- Restricted error responses.
- JSON request body limit of 100 KB.
- Non-root Docker execution.

## 15. Integration Status

Completed locally:

- Group Service HTTP APIs.
- MongoDB connectivity.
- JWT authentication.
- Role permissions.
- API and automated testing.
- Docker build and targeted regression testing.

Pending:

- gRPC client implementation.
- User existence verification.
- Mutual TLS configuration.
- APISIX integration.
- Valkey integration.
- Event and notification integration.
- Full shared-environment integration testing.

## 16. Development Branch

```text
feature/group-service
```

Changes should be reviewed before merging into develop.