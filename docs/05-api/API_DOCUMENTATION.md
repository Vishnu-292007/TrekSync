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

**Responsibility:** Group creation, membership, invitations and access control.

| Method | Endpoint                                            | Description                      |
| ------ | --------------------------------------------------- | -------------------------------- |
| POST   | `/groups`                                           | Create group                     |
| GET    | `/groups`                                           | List accessible groups           |
| GET    | `/groups/:groupId`                                  | Get group details                |
| PATCH  | `/groups/:groupId`                                  | Update group                     |
| DELETE | `/groups/:groupId`                                  | Delete group                     |
| GET    | `/groups/discover`                                  | Discover public groups           |
| POST   | `/groups/:groupId/join`                             | Request to join or join directly |
| POST   | `/groups/:groupId/leave`                            | Leave group                      |
| GET    | `/groups/:groupId/members`                          | List group members               |
| DELETE | `/groups/:groupId/members/:userId`                  | Remove a member                  |
| POST   | `/groups/:groupId/invitations`                      | Create invitation                |
| POST   | `/invitations/:invitationId/accept`                 | Accept invitation                |
| POST   | `/invitations/:invitationId/decline`                | Decline invitation               |
| POST   | `/groups/:groupId/transfer-ownership`               | Transfer group ownership         |
| POST   | `/groups/:groupId/join-requests/:requestId/approve` | Approve join request             |
| POST   | `/groups/:groupId/join-requests/:requestId/reject`  | Reject join request              |

### Example: Create Group

**Request**

```json
{
  "name": "Weekend Travelers",
  "description": "Travel and explore together",
  "visibility": "private",
  "joinPolicy": "approval",
  "minMembers": 2,
  "maxMembers": 10
}
```

**Response**

```json
{
  "success": true,
  "message": "Group created successfully",
  "data": {
    "groupId": "grp_123",
    "name": "Weekend Travelers",
    "visibility": "private",
    "ownerId": "usr_123"
  }
}
```

The backend must enforce platform-configured limits and group permissions.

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

**Responsibility:** Notification delivery and event processing.

The Notification Service primarily consumes events from RabbitMQ.

Notification delivery may use:

- In-app notifications.
- Web push notifications.
- Other supported notification channels.

The service should maintain notification status where required, including read and unread states.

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
