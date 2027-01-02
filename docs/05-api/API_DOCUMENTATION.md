# TrekSync – API Documentation

## 1. Introduction

This document defines the API structure and communication standards for TrekSync.

TrekSync follows a microservices architecture. Each service exposes APIs for its specific business functionality.

The API Gateway, Apache APISIX, acts as the central entry point for client requests.

**Base URL (Development):**

```text
http://localhost:8080/api/v1
```

The port and routing configuration may be adjusted during implementation.

## 2. API Design Standards

### 2.1 HTTP Methods

| Method | Purpose                                |
| ------ | -------------------------------------- |
| GET    | Retrieve information                   |
| POST   | Create a resource or perform an action |
| PUT    | Replace an existing resource           |
| PATCH  | Partially update a resource            |
| DELETE | Delete a resource                      |

### 2.2 Response Format

Successful responses should follow a consistent JSON structure.

Example:

```json
{
  "success": true,
  "message": "Group created successfully",
  "data": {
    "groupId": "grp_123",
    "name": "Weekend Travelers"
  }
}
```

Error responses:

```json
{
  "success": false,
  "message": "Invalid request",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": "Group name is required"
  }
}
```

### 2.3 Common HTTP Status Codes

| Status Code | Meaning               |
| ----------- | --------------------- |
| 200         | OK                    |
| 201         | Created               |
| 204         | No Content            |
| 400         | Bad Request           |
| 401         | Unauthorized          |
| 403         | Forbidden             |
| 404         | Not Found             |
| 409         | Conflict              |
| 422         | Unprocessable Entity  |
| 429         | Too Many Requests     |
| 500         | Internal Server Error |
| 503         | Service Unavailable   |

## 3. Authentication

Authentication is managed by the User Service.

Protected APIs require a valid access token.

Example request header:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

The backend must validate the token and verify the user's permissions before processing protected operations.

Phone number verification through OTP is required during the agreed registration flow.

Refresh-token handling, token expiration and revocation policies will be finalized during implementation.

## 4. User Service APIs

**Responsibility:** Registration, authentication, profile management and user information.

| Method | Endpoint           | Description                    |
| ------ | ------------------ | ------------------------------ |
| POST   | `/auth/register`   | Register a new user            |
| POST   | `/auth/send-otp`   | Send OTP                       |
| POST   | `/auth/verify-otp` | Verify OTP                     |
| POST   | `/auth/login`      | Authenticate user              |
| POST   | `/auth/refresh`    | Refresh access token           |
| POST   | `/auth/logout`     | Logout user                    |
| GET    | `/users/me`        | Get current user profile       |
| PATCH  | `/users/me`        | Update user profile            |
| GET    | `/users/:userId`   | Get permitted user information |

### Example: Register User

**Request**

```json
{
  "name": "Arun",
  "phone": "+919876543210",
  "password": "example-password",
  "dateOfBirth": "2003-05-15"
}
```

**Response**

```json
{
  "success": true,
  "message": "Registration initiated",
  "data": {
    "userId": "usr_123",
    "verificationRequired": true
  }
}
```
## 5. Group Service APIs

**Responsibility:** Group creation, public group discovery,
membership management, invitations, join requests and access control.

**Implementation status:** Implemented and tested locally.

### 5.1 Service Configuration

| Environment | Base URL |
| --- | --- |
| Local development | http://localhost:3002/api/groups |
| Team Docker Compose | http://localhost:3003/api/groups |
| Internal Docker network | http://group-service:3002/api/groups |

The Group Service internally runs on port 3002.

APISIX serves `/api/groups` and its subpaths through port 9080. The Group Compose host port is 3003.

### 5.2 Authentication

All 16 Group Service business endpoints require a valid
JWT access token issued by the User Service.

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

JWT signatures are verified using the RS256 algorithm
and the shared public key.

### 5.3 Implemented Endpoints

All paths below are relative to `/api/groups`.

| No. | Method | Endpoint | Permission | Success |
| --- | --- | --- | --- | --- |
| 1 | POST | / | Authenticated user | 201 |
| 2 | GET | /my-groups | Authenticated user | 200 |
| 3 | GET | /public | Authenticated user | 200 |
| 4 | GET | /invitations/pending | Authenticated user | 200 |
| 5 | GET | /:groupId | Group member | 200 |
| 6 | PATCH | /:groupId | Owner or admin | 200 |
| 7 | DELETE | /:groupId | Owner | 200 |
| 8 | POST | /:groupId/invitations | Owner or admin | 201 |
| 9 | PATCH | /invitations/:invitationId/respond | Invitation recipient | 200 |
| 10 | POST | /:groupId/join-requests | Eligible authenticated user | 201 |
| 11 | PATCH | /:groupId/join-requests/:requestId/respond | Owner or admin | 200 |
| 12 | GET | /:groupId/join-requests/pending | Owner or admin | 200 |
| 13 | DELETE | /:groupId/leave | Non-owner group member | 200 |
| 14 | DELETE | /:groupId/members/:memberId | Owner or admin, subject to role restrictions | 200 |
| 15 | PATCH | /:groupId/members/:memberId/role | Owner | 200 |
| 16 | PATCH | /:groupId/ownership | Owner | 200 |

Use the user ObjectId for `memberId`. Member-only group details include the roster with roles. Public discovery returns public summaries with `memberCount`, `isMember` and `hasPendingRequest` for the viewer and omits the roster.

### 5.4 Create Group

**Endpoint:** POST /api/groups

**Request:**

```json
{
    "name": "Weekend Travelers",
    "description": "Travel and explore together",
    "visibility": "private",
    "maxMembers": 10
}
```

**Validation:**

| Field | Required | Rules |
| --- | --- | --- |
| name | Yes | Non-empty string, maximum 100 characters |
| description | No | String, maximum 1000 characters |
| visibility | No | public or private; default private |
| maxMembers | No | Integer from 2 to 100; default 100 |

The creator automatically becomes the group owner.

The backend manages member information, creator ID,
roles and timestamps.

**Example response (201 Created):**

```json
{
    "success": true,
    "message": "Group created successfully",
    "data": {
        "_id": "507f1f77bcf86cd799439011",
        "name": "Weekend Travelers",
        "description": "Travel and explore together",
        "visibility": "private",
        "maxMembers": 10,
        "createdBy": "507f1f77bcf86cd799439012",
        "members": [
            {
                "userId": "507f1f77bcf86cd799439012",
                "role": "owner"
            }
        ]
    }
}
```

The example omits additional generated fields such as
timestamps, membership subdocument IDs and version metadata.

### 5.5 Update Group

**Endpoint:** PATCH /api/groups/:groupId

**Request:**

```json
{
    "name": "Updated Travelers",
    "maxMembers": 15
}
```

Only name, description, visibility and maxMembers
can be updated.

At least one permitted field must be supplied.

The maximum member limit cannot be reduced below
the current membership count.

### 5.6 Invitations

**Send invitation:**

POST /api/groups/:groupId/invitations

```json
{
    "email": "traveller@example.invalid"
}
```

Supply exactly one field. The existing `invitedUser` ObjectId is also accepted. Email is normalized before the mTLS lookup. A missing account returns 404. A 201 response confirms a pending invitation and transactional outbox record. Broker delivery is asynchronous. See the [event contract](../07-development/GROUP_INVITATION_HANDOFF.md).

**Respond to invitation:**

PATCH /api/groups/invitations/:invitationId/respond

```json
{
    "status": "accepted"
}
```

Allowed response values:

- accepted
- rejected

**Retrieve pending invitations:**

GET /api/groups/invitations/pending

The authenticated recipient sees only their own pending invitations. Use the invitation `_id` for responses and the populated `groupId._id` for the group. Only the intended recipient can respond. The response contains the updated status and scalar group ID.

### 5.7 Join Requests

**Send join request:**

POST /api/groups/:groupId/join-requests

Omit the body or send `{}`. The requester is taken from the verified token. The pending list returns `requestedBy` with `_id` and a display name.

Direct join requests are supported for public groups.
Private groups require an invitation.

**Respond to join request:**

PATCH /api/groups/:groupId/join-requests/:requestId/respond

```json
{
    "status": "approved"
}
```

Allowed response values:

- approved
- rejected

**Retrieve pending join requests:**

GET /api/groups/:groupId/join-requests/pending

Only the group owner or an admin can review requests.

### 5.8 Membership Management

**Leave group:**

DELETE /api/groups/:groupId/leave

The owner must transfer ownership before leaving.

**Remove member:**

DELETE /api/groups/:groupId/members/:memberId

The owner cannot be removed.

An admin cannot remove another admin.

**Update member role:**

PATCH /api/groups/:groupId/members/:memberId/role

```json
{
    "role": "admin"
}
```

Allowed roles for this operation:

- admin
- member

Only the owner can change member roles.

**Transfer ownership:**

PATCH /api/groups/:groupId/ownership

```json
{
    "newOwnerId": "507f1f77bcf86cd799439013"
}
```

The new owner must be an existing group member.
The previous owner becomes an admin.

The createdBy field continues to identify the original
group creator.

### 5.9 Group Permissions

| Operation | Owner | Admin | Member |
| --- | --- | --- | --- |
| View group details | Yes | Yes | Yes |
| Update group | Yes | Yes | No |
| Delete group | Yes | No | No |
| Send invitations | Yes | Yes | No |
| Review join requests | Yes | Yes | No |
| Remove ordinary members | Yes | Yes | No |
| Remove admins | Yes | No | No |
| Change member roles | Yes | No | No |
| Transfer ownership | Yes | No | No |
| Leave group directly | No | Yes | Yes |

### 5.10 Membership Consistency

The Group Service uses MongoDB transactions for
membership-related operations.

The backend prevents:

- Duplicate group memberships.
- Duplicate pending invitations.
- Duplicate pending join requests.
- Membership additions beyond group capacity.
- Unauthorized membership changes.

Invitation statuses:

- pending
- accepted
- rejected
- cancelled

Join request statuses:

- pending
- approved
- rejected
- cancelled

When a user accepts an invitation, their redundant
pending join request is automatically cancelled.

When a join request is approved, the user's redundant
pending invitation is automatically cancelled.

The cancelled status is managed internally and cannot
be submitted directly by clients.

Membership addition and automatic cancellation occur
within the same database transaction.

Deleting a group also removes its associated invitations
and join requests within a transaction.

### 5.11 Response Format

Successful response with data:

```json
{
    "success": true,
    "message": "Group details retrieved successfully",
    "data": {}
}
```

The data field contains an object or array depending
on the endpoint.

Successful delete, leave and remove operations:

```json
{
    "success": true,
    "message": "Group deleted successfully"
}
```

Error response:

```json
{
    "success": false,
    "message": "Invalid group name"
}
```

### 5.12 HTTP Status Codes

| Status | Meaning |
| --- | --- |
| 200 | Successful operation |
| 201 | Resource created |
| 400 | Invalid input or validation failure |
| 401 | Missing or invalid access token |
| 403 | Insufficient permissions |
| 404 | Resource not found |
| 409 | Duplicate record or conflicting operation |
| 413 | Request body too large |
| 500 | Internal server error |

Internal server details are not exposed to clients.

### 5.13 Health Endpoint

GET /api/health

This endpoint is separate from the 16 business endpoints
and does not require authentication.

Expected status: 200 OK.

### 5.14 Pending Integration

The following features are planned but are not yet
implemented or fully integrated:

- gRPC-based user existence verification.
- Internal mTLS communication.
- API Gateway routing and public API versioning.
- Valkey integration.
- Event publishing and notification integration.
- Platform-configurable group limits.
- Standardized application error codes.
- Full shared-environment integration testing.

## 6. Trip Service APIs

**Responsibility:** Trip planning, itineraries, events, expenses and settlements.

### 6.1 Trip APIs

| Method | Endpoint                              | Description        |
| ------ | ------------------------------------- | ------------------ |
| POST   | `/groups/:groupId/trips`              | Create trip        |
| GET    | `/groups/:groupId/trips`              | List group trips   |
| GET    | `/trips/:tripId`                      | Get trip details   |
| PATCH  | `/trips/:tripId`                      | Update trip        |
| DELETE | `/trips/:tripId`                      | Delete trip        |
| POST   | `/trips/:tripId/participants`         | Add participant    |
| DELETE | `/trips/:tripId/participants/:userId` | Remove participant |

### 6.2 Itinerary APIs

| Method | Endpoint                   | Description           |
| ------ | -------------------------- | --------------------- |
| POST   | `/trips/:tripId/itinerary` | Add itinerary item    |
| GET    | `/trips/:tripId/itinerary` | Get itinerary         |
| PATCH  | `/itinerary/:itemId`       | Update itinerary item |
| DELETE | `/itinerary/:itemId`       | Delete itinerary item |

### 6.3 Event APIs

| Method | Endpoint                | Description       |
| ------ | ----------------------- | ----------------- |
| POST   | `/trips/:tripId/events` | Create event      |
| GET    | `/trips/:tripId/events` | List events       |
| GET    | `/events/:eventId`      | Get event details |
| PATCH  | `/events/:eventId`      | Update event      |
| DELETE | `/events/:eventId`      | Delete event      |
| POST   | `/events/:eventId/rsvp` | Submit RSVP       |

### 6.4 Expense APIs

| Method | Endpoint                             | Description         |
| ------ | ------------------------------------ | ------------------- |
| POST   | `/trips/:tripId/expenses`            | Add expense         |
| GET    | `/trips/:tripId/expenses`            | List expenses       |
| GET    | `/expenses/:expenseId`               | Get expense details |
| PATCH  | `/expenses/:expenseId`               | Update expense      |
| DELETE | `/expenses/:expenseId`               | Delete expense      |
| GET    | `/trips/:tripId/balances`            | Get member balances |
| POST   | `/expenses/:expenseId/settlements`   | Record settlement   |
| POST   | `/settlements/:settlementId/confirm` | Confirm receipt     |
| GET    | `/trips/:tripId/settlements`         | List settlements    |

### Example: Add Expense

**Request**

```json
{
  "description": "Hotel booking",
  "amount": 5000,
  "paidBy": "usr_123",
  "splitType": "equal",
  "participants": ["usr_123", "usr_456", "usr_789"]
}
```

**Response**

```json
{
  "success": true,
  "message": "Expense added successfully",
  "data": {
    "expenseId": "exp_123",
    "amount": 5000,
    "splitType": "equal"
  }
}
```

Expense calculations must maintain exact monetary precision. Settlement transfers happen outside TrekSync in the initial release. Users record payments in the application, and the receiver confirms receipt.

## 7. Social Service APIs

**Responsibility:** Group messaging, image sharing, shared albums and group calls.

### 7.1 Messaging APIs

| Method | Endpoint                    | Description              |
| ------ | --------------------------- | ------------------------ |
| GET    | `/groups/:groupId/messages` | Retrieve group messages  |
| POST   | `/groups/:groupId/messages` | Send message             |
| DELETE | `/messages/:messageId`      | Delete permitted message |

Real-time messaging may use WebSocket connections, with the Social Service managing message access and persistence.

### 7.2 Media APIs

| Method | Endpoint                            | Description            |
| ------ | ----------------------------------- | ---------------------- |
| POST   | `/groups/:groupId/media/upload-url` | Request upload URL     |
| POST   | `/groups/:groupId/media/complete`   | Complete upload        |
| GET    | `/groups/:groupId/media`            | List group media       |
| GET    | `/media/:mediaId`                   | Get media details      |
| GET    | `/media/:mediaId/download-url`      | Request download URL   |
| DELETE | `/media/:mediaId`                   | Delete permitted media |

Media access must be checked against current group membership and permissions.

### 7.3 Group Call APIs

| Method | Endpoint                 | Description          |
| ------ | ------------------------ | -------------------- |
| POST   | `/groups/:groupId/calls` | Start group call     |
| POST   | `/calls/:callId/join`    | Join call            |
| POST   | `/calls/:callId/leave`   | Leave call           |
| POST   | `/calls/:callId/end`     | End call             |
| GET    | `/calls/:callId`         | Get call information |

WebRTC is used for audio/video communication. A signalling mechanism coordinates call participants and connection setup. The final media-server implementation will be decided during development.

The initial call policy uses a 30-minute duration, subject to administrator-configurable limits.

## 8. Location Service APIs

**Responsibility:** Live location, one-time location pins and sharing sessions.

| Method | Endpoint                               | Description                         |
| ------ | -------------------------------------- | ----------------------------------- |
| POST   | `/groups/:groupId/location-sessions`   | Start location sharing              |
| GET    | `/groups/:groupId/location-sessions`   | List active group location sessions |
| POST   | `/location-sessions/:sessionId/update` | Update shared location              |
| POST   | `/location-sessions/:sessionId/stop`   | Stop location sharing               |
| POST   | `/groups/:groupId/location-pins`       | Share one-time location pin         |
| GET    | `/groups/:groupId/locations`           | Retrieve permitted group locations  |

Location updates may use WebSocket communication for real-time delivery.

The service must enforce sharing duration, group membership and user privacy permissions.

## 9. Notification Service

**Responsibility:** Notification delivery, event processing and notification management.

The Notification Service primarily consumes events from RabbitMQ and provides authenticated APIs for users to manage their notifications.

### 9.1 Notification APIs

All endpoints require authentication. Users can access and manage only their own notifications.

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| GET | `/api/v1/notifications` | Retrieve notifications with pagination and optional filters |
| GET | `/api/v1/notifications/unread-count` | Retrieve unread notification count |
| PATCH | `/api/v1/notifications/:notificationId/read` | Mark an individual notification as read |
| PATCH | `/api/v1/notifications/read-all` | Mark all notifications as read |
| DELETE | `/api/v1/notifications/:notificationId` | Delete an individual notification |
| DELETE | `/api/v1/notifications/read` | Clear all read notifications |
| DELETE | `/api/v1/notifications` | Clear all notifications |

### 9.2 Delete Notification Responses

**Delete an individual notification**

`DELETE /api/v1/notifications/:notificationId`

Success response (`200 OK`):

```json
{
  "success": true,
  "message": "Notification deleted successfully",
  "data": {
    "notificationId": "<notificationId>"
  }
}
```

**Clear all read notifications**

`DELETE /api/v1/notifications/read`

**Clear all notifications**

`DELETE /api/v1/notifications`

Success response (`200 OK`) for both bulk operations:

```json
{
  "success": true,
  "message": "Notifications cleared successfully",
  "data": {
    "deletedCount": 5
  }
}
```

The `deletedCount` is zero when no matching active notifications exist.

### 9.3 Notification Deletion Rules

- Users can delete only notifications belonging to their account.
- Individual deletion returns `404 Not Found` if the notification does not exist, is already deleted or belongs to another user.
- Notifications are soft-deleted using deletion status and timestamp fields.
- Deleted notifications are excluded from notification listings, pagination totals and unread counts.
- Soft-deleted notification records are retained to prevent duplicate or delayed events from recreating previously deleted notifications.
- Deleting a notification does not modify the original group invitation or other business records.
- Existing invitation status synchronization must remain unaffected.

Notification delivery may use:

- In-app notifications.
- Web push notifications.
- Other supported notification channels.

The service maintains notification read, unread and deletion status.

## 10. Admin Portal APIs

**Responsibility:** Platform-level configuration and administration.

These endpoints are restricted to authorized administrators.

| Method | Endpoint                        | Description                        |
| ------ | ------------------------------- | ---------------------------------- |
| GET    | `/admin/dashboard`              | Get administrative dashboard data  |
| GET    | `/admin/users`                  | List users                         |
| GET    | `/admin/groups`                 | List groups                        |
| GET    | `/admin/reports`                | View reports                       |
| PATCH  | `/admin/users/:userId/status`   | Manage user status                 |
| PATCH  | `/admin/groups/:groupId/status` | Manage group status                |
| GET    | `/admin/rules`                  | Retrieve platform rules            |
| PATCH  | `/admin/rules`                  | Update platform rules              |
| GET    | `/admin/audit-logs`             | Retrieve administrative audit logs |

Configurable rules include:

- Minimum and maximum group size.
- Minimum and maximum age.
- Feature enablement or disablement.
- Image size and storage limits.
- Maximum call participants.
- Maximum call duration.

Rule changes must be enforced by backend services without requiring a new application release.

## 11. Internal Service Communication

Not every service interaction needs to pass through the public API Gateway.

Internal service communication uses gRPC for synchronous operations.

RabbitMQ handles asynchronous event communication.

Examples:

| From           | To                   | Communication | Purpose                   |
| -------------- | -------------------- | ------------- | ------------------------- |
| Group Service  | User Service         | gRPC          | Validate user information |
| Trip Service   | Group Service        | gRPC          | Validate group membership |
| Social Service | Group Service        | gRPC          | Check group access        |
| Core Services  | RabbitMQ             | Event         | Publish business events   |
| RabbitMQ       | Notification Service | Event         | Process notifications     |

Internal communication must use appropriate authentication and mTLS protection.

## 12. API Security Requirements

- All production client communication must use HTTPS.
- Protected endpoints require authentication.
- Authorization must be checked by the responsible backend service.
- Private group resources must only be accessible to authorized members.
- Administrative APIs must enforce administrator permissions.
- Rate limiting must be applied to sensitive endpoints.
- Input validation must be performed on the backend.
- Sensitive data must not be exposed in API responses.
- Upload and download operations must validate media access permissions.

## 13. API Versioning

TrekSync uses URL-based API versioning.

Example:

```text
/api/v1/groups
/api/v1/trips
/api/v1/users
```

Breaking API changes should be introduced through a new version where necessary.

## 14. Error Handling

All services should return consistent error structures.

Common error codes include:

| Error Code              | Description                             |
| ----------------------- | --------------------------------------- |
| VALIDATION_ERROR        | Invalid input                           |
| AUTHENTICATION_REQUIRED | Missing or invalid authentication       |
| ACCESS_DENIED           | Insufficient permissions                |
| RESOURCE_NOT_FOUND      | Requested resource does not exist       |
| RESOURCE_CONFLICT       | Operation conflicts with existing state |
| GROUP_LIMIT_REACHED     | Group has reached its member limit      |
| INVALID_INVITATION      | Invitation is invalid or expired        |
| RULE_VIOLATION          | Operation violates platform rules       |
| RATE_LIMIT_EXCEEDED     | Too many requests                       |
| INTERNAL_ERROR          | Unexpected server error                 |

## 15. API Documentation Maintenance

This document represents the planned API contract.

During implementation:

- Actual request and response schemas must be documented.
- Authentication requirements must be updated.
- New endpoints must be added.
- Deprecated endpoints must be identified.
- API changes must be reviewed before merging.
- OpenAPI specifications should be maintained for HTTP APIs.

## 16. Conclusion

The TrekSync API architecture separates application functionality across independent microservices.

Consistent API conventions, centralized routing, secure communication, event-driven processing and clear service ownership provide a maintainable foundation for the platform.

The endpoints in this document are planned contracts and will be refined as implementation decisions and detailed schemas are finalized.
