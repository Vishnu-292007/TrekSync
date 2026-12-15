# TrekSync – Database Design Documentation

## 1. Introduction

This document describes the database architecture and data organization of TrekSync.

TrekSync uses MongoDB as its primary database. The system follows a microservices architecture in which each service logically owns and manages its data.

A single MongoDB deployment will be used initially. However, each microservice must maintain clear ownership of its collections.

No service is allowed to directly access or modify another service's collections.

## 2. Database Technology

**Primary Database:** MongoDB

MongoDB is selected because:

- It supports flexible document structures.
- It works naturally with JSON-like application data.
- It supports embedded and referenced documents.
- It provides indexing for efficient queries.
- It supports horizontal scaling when required.

**Cache:** Valkey

Valkey is used for temporary and frequently accessed data. MongoDB remains the primary persistent database.

## 3. Database Architecture

The database is logically divided according to service ownership.

| Microservice         | Collections                                                        |
| -------------------- | ------------------------------------------------------------------ |
| User Service         | users, profiles, otp_records, refresh_tokens                       |
| Group Service        | groups, memberships, invitations, join_requests                    |
| Trip Service         | trips, itinerary_items, events, event_rsvps, expenses, settlements |
| Social Service       | messages, media, calls, call_participants                          |
| Location Service     | location_sessions, location_records, location_pins                 |
| Notification Service | notifications, notification_preferences                            |
| Admin functionality  | platform_rules, reports, audit_logs                                |

The Notification Service and administrative functionality must also maintain clear data ownership.

The exact database and collection deployment arrangement may be refined during implementation.

## 4. Common Database Conventions

### 4.1 Document Identification

Each MongoDB document uses the `_id` field as its unique identifier.

Example:

```json
{
  "_id": "ObjectId",
  "createdAt": "2026-12-14T10:00:00Z",
  "updatedAt": "2026-12-14T10:30:00Z"
}
```

The application may expose identifiers as strings in API responses.

### 4.2 Naming Conventions

- Collection names should use lowercase plural nouns.
- Field names should use camelCase.
- Dates should be stored using MongoDB Date types.
- Monetary amounts should use exact decimal representation.
- References should identify related documents using stable IDs.

### 4.3 Relationships

Relationships between collections are maintained using references.

For example, a trip document contains a `groupId` that identifies its parent group.

Cross-service references are identifiers only. Services must retrieve related information through approved APIs or events.

## 5. User Service Collections

### 5.1 users

Stores account and authentication-related information.

| Field         | Type     | Description                 |
| ------------- | -------- | --------------------------- |
| \_id          | ObjectId | Unique user ID              |
| name          | String   | User's name                 |
| phone         | String   | Registered phone number     |
| email         | String   | Email address, if collected |
| passwordHash  | String   | Securely hashed password    |
| dateOfBirth   | Date     | Date of birth               |
| role          | String   | User or administrator       |
| status        | String   | Account status              |
| phoneVerified | Boolean  | Phone verification status   |
| createdAt     | Date     | Account creation time       |
| updatedAt     | Date     | Last update time            |

The phone number must be unique.

### 5.2 profiles

Stores additional profile information.

| Field        | Type     | Description             |
| ------------ | -------- | ----------------------- |
| \_id         | ObjectId | Profile ID              |
| userId       | ObjectId | User ID                 |
| profileImage | String   | Profile image reference |
| bio          | String   | User biography          |
| preferences  | Object   | User preferences        |
| updatedAt    | Date     | Last update time        |

### 5.3 otp_records

Stores OTP verification records.

| Field      | Type     | Description             |
| ---------- | -------- | ----------------------- |
| \_id       | ObjectId | Record ID               |
| phone      | String   | Registered phone number |
| otpHash    | String   | Hashed OTP              |
| purpose    | String   | Verification purpose    |
| expiresAt  | Date     | Expiration time         |
| verifiedAt | Date     | Verification time       |
| attempts   | Number   | Verification attempts   |

OTP records should have expiration policies and must not store plaintext OTP values.

### 5.4 refresh_tokens

Stores refresh-token information where persistent token tracking is required.

| Field     | Type     | Description     |
| --------- | -------- | --------------- |
| \_id      | ObjectId | Token record ID |
| userId    | ObjectId | User ID         |
| tokenHash | String   | Hashed token    |
| expiresAt | Date     | Expiration time |
| revokedAt | Date     | Revocation time |
| createdAt | Date     | Creation time   |

## 6. Group Service Collections

### 6.1 groups

Stores group information.

| Field       | Type     | Description           |
| ----------- | -------- | --------------------- |
| \_id        | ObjectId | Group ID              |
| name        | String   | Group name            |
| description | String   | Group description     |
| ownerId     | String   | Owner's user ID       |
| visibility  | String   | Public or private     |
| joinPolicy  | String   | Direct or approval    |
| minMembers  | Number   | Minimum member count  |
| maxMembers  | Number   | Maximum member count  |
| image       | String   | Group image reference |
| status      | String   | Group status          |
| createdAt   | Date     | Creation time         |
| updatedAt   | Date     | Last update time      |

The owner ID refers to a user managed by the User Service.

### 6.2 memberships

Stores group membership information.

| Field    | Type     | Description        |
| -------- | -------- | ------------------ |
| \_id     | ObjectId | Membership ID      |
| groupId  | ObjectId | Group ID           |
| userId   | String   | User ID            |
| role     | String   | Owner or member    |
| status   | String   | Active or inactive |
| joinedAt | Date     | Joining time       |
| leftAt   | Date     | Leaving time       |

A user should have only one active membership record per group.

### 6.3 invitations

Stores group invitation information.

| Field              | Type     | Description                            |
| ------------------ | -------- | -------------------------------------- |
| \_id               | ObjectId | Invitation ID                          |
| groupId            | ObjectId | Group ID                               |
| invitedBy          | String   | Inviter user ID                        |
| invitee            | String   | Intended recipient                     |
| invitationCodeHash | String   | Secure invitation token reference      |
| status             | String   | Pending, accepted, declined or expired |
| expiresAt          | Date     | Expiration time                        |
| createdAt          | Date     | Creation time                          |

### 6.4 join_requests

Stores requests to join groups that require owner approval.

| Field      | Type     | Description                   |
| ---------- | -------- | ----------------------------- |
| \_id       | ObjectId | Request ID                    |
| groupId    | ObjectId | Group ID                      |
| userId     | String   | Requesting user               |
| status     | String   | Pending, approved or rejected |
| reviewedBy | String   | Owner user ID                 |
| reviewedAt | Date     | Review time                   |
| createdAt  | Date     | Request time                  |

## 7. Trip Service Collections

### 7.1 trips

Stores trip information.

| Field       | Type     | Description         |
| ----------- | -------- | ------------------- |
| \_id        | ObjectId | Trip ID             |
| groupId     | String   | Parent group ID     |
| title       | String   | Trip title          |
| description | String   | Trip description    |
| destination | Object   | Destination details |
| startDate   | Date     | Trip start          |
| endDate     | Date     | Trip end            |
| createdBy   | String   | Creator user ID     |
| status      | String   | Trip status         |
| createdAt   | Date     | Creation time       |

### 7.2 itinerary_items

Stores individual trip itinerary entries.

| Field       | Type     | Description          |
| ----------- | -------- | -------------------- |
| \_id        | ObjectId | Itinerary item ID    |
| tripId      | ObjectId | Trip ID              |
| title       | String   | Activity title       |
| description | String   | Activity details     |
| location    | Object   | Location information |
| startTime   | Date     | Start time           |
| endTime     | Date     | End time             |
| sequence    | Number   | Display order        |

### 7.3 events

Stores group or trip-related events.

| Field       | Type     | Description                       |
| ----------- | -------- | --------------------------------- |
| \_id        | ObjectId | Event ID                          |
| tripId      | String   | Associated trip ID, if applicable |
| groupId     | String   | Associated group ID               |
| title       | String   | Event title                       |
| description | String   | Event description                 |
| location    | Object   | Event location                    |
| startTime   | Date     | Event start                       |
| createdBy   | String   | Creator user ID                   |
| status      | String   | Event status                      |
| createdAt   | Date     | Creation time                     |

### 7.4 event_rsvps

Stores participant responses.

| Field       | Type     | Description      |
| ----------- | -------- | ---------------- |
| \_id        | ObjectId | RSVP ID          |
| eventId     | ObjectId | Event ID         |
| userId      | String   | User ID          |
| response    | String   | Yes, no or maybe |
| respondedAt | Date     | Response time    |

A unique index should prevent duplicate active RSVP records for the same event and user.

### 7.5 expenses

Stores trip expenses.

| Field        | Type       | Description                 |
| ------------ | ---------- | --------------------------- |
| \_id         | ObjectId   | Expense ID                  |
| tripId       | String     | Trip ID                     |
| description  | String     | Expense description         |
| amount       | Decimal128 | Total expense amount        |
| paidBy       | String     | Payer user ID               |
| splitType    | String     | Equal, amount or percentage |
| participants | Array      | Expense participant details |
| createdAt    | Date       | Creation time               |
| updatedAt    | Date       | Last update                 |

Each participant entry should contain:

- userId
- shareAmount
- paidStatus

The backend must validate that participant shares equal the total expense amount.

### 7.6 settlements

Stores manual settlement records.

| Field        | Type       | Description                                 |
| ------------ | ---------- | ------------------------------------------- |
| \_id         | ObjectId   | Settlement ID                               |
| tripId       | String     | Trip ID                                     |
| fromUserId   | String     | Paying user                                 |
| toUserId     | String     | Receiving user                              |
| amount       | Decimal128 | Settlement amount                           |
| status       | String     | Pending confirmation, confirmed or disputed |
| markedPaidAt | Date       | Time marked as paid                         |
| confirmedAt  | Date       | Receiver confirmation time                  |
| createdAt    | Date       | Creation time                               |

The application records settlement status. Actual money transfers happen outside the application.

## 8. Social Service Collections

### 8.1 messages

Stores group messages.

| Field       | Type     | Description              |
| ----------- | -------- | ------------------------ |
| \_id        | ObjectId | Message ID               |
| groupId     | String   | Group ID                 |
| senderId    | String   | Sender user ID           |
| messageType | String   | Text or media            |
| content     | String   | Message content          |
| mediaId     | String   | Optional media reference |
| createdAt   | Date     | Message time             |
| updatedAt   | Date     | Last update              |

### 8.2 media

Stores metadata for uploaded group images.

| Field        | Type     | Description           |
| ------------ | -------- | --------------------- |
| \_id         | ObjectId | Media ID              |
| groupId      | String   | Group ID              |
| uploadedBy   | String   | Uploader user ID      |
| storageKey   | String   | Object storage key    |
| originalName | String   | Original filename     |
| mimeType     | String   | File type             |
| sizeBytes    | Number   | File size             |
| thumbnailKey | String   | Thumbnail storage key |
| createdAt    | Date     | Upload time           |

Actual image files are stored in object storage, not inside MongoDB documents.

### 8.3 calls

Stores group call information.

| Field       | Type     | Description     |
| ----------- | -------- | --------------- |
| \_id        | ObjectId | Call ID         |
| groupId     | String   | Group ID        |
| initiatedBy | String   | Initiating user |
| callType    | String   | Audio or video  |
| status      | String   | Active or ended |
| startedAt   | Date     | Start time      |
| endedAt     | Date     | End time        |

### 8.4 call_participants

Stores call participant information.

| Field    | Type     | Description           |
| -------- | -------- | --------------------- |
| \_id     | ObjectId | Participant record ID |
| callId   | ObjectId | Call ID               |
| userId   | String   | User ID               |
| joinedAt | Date     | Joining time          |
| leftAt   | Date     | Leaving time          |
| muted    | Boolean  | Mute status           |

## 9. Location Service Collections

### 9.1 location_sessions

Stores active and historical location-sharing sessions.

| Field     | Type     | Description       |
| --------- | -------- | ----------------- |
| \_id      | ObjectId | Session ID        |
| groupId   | String   | Group ID          |
| userId    | String   | Sharing user      |
| status    | String   | Active or stopped |
| startedAt | Date     | Start time        |
| expiresAt | Date     | Expiration time   |
| stoppedAt | Date     | Stop time         |

### 9.2 location_records

Stores location updates associated with sharing sessions.

| Field       | Type     | Description            |
| ----------- | -------- | ---------------------- |
| \_id        | ObjectId | Location record ID     |
| sessionId   | ObjectId | Session ID             |
| userId      | String   | User ID                |
| coordinates | Object   | Longitude and latitude |
| recordedAt  | Date     | Update time            |

A geospatial index may be used when location-based queries require it.

Retention policies should be established to avoid keeping unnecessary historical location information.

### 9.3 location_pins

Stores one-time location pins.

| Field       | Type     | Description            |
| ----------- | -------- | ---------------------- |
| \_id        | ObjectId | Pin ID                 |
| groupId     | String   | Group ID               |
| userId      | String   | Sharing user           |
| coordinates | Object   | Longitude and latitude |
| createdAt   | Date     | Creation time          |
| expiresAt   | Date     | Expiration time        |

## 10. Notification Service Collections

### 10.1 notifications

Stores notification records.

| Field       | Type     | Description          |
| ----------- | -------- | -------------------- |
| \_id        | ObjectId | Notification ID      |
| userId      | String   | Recipient user ID    |
| type        | String   | Notification type    |
| title       | String   | Notification title   |
| message     | String   | Notification message |
| referenceId | String   | Related resource ID  |
| isRead      | Boolean  | Read status          |
| createdAt   | Date     | Creation time        |

### 10.2 notification_preferences

Stores user notification preferences.

| Field          | Type     | Description                    |
| -------------- | -------- | ------------------------------ |
| \_id           | ObjectId | Preference ID                  |
| userId         | String   | User ID                        |
| inAppEnabled   | Boolean  | In-app notification preference |
| webPushEnabled | Boolean  | Web push preference            |
| updatedAt      | Date     | Last update                    |

## 11. Administrative Data

Administrative functionality is logically separated from user-facing business data.

### 11.1 platform_rules

Stores configurable platform rules.

| Field     | Type     | Description                    |
| --------- | -------- | ------------------------------ |
| \_id      | ObjectId | Rule ID                        |
| ruleKey   | String   | Rule identifier                |
| value     | Mixed    | Configured value               |
| scope     | String   | Global, region or organization |
| enabled   | Boolean  | Rule status                    |
| updatedBy | String   | Administrator ID               |
| updatedAt | Date     | Last update                    |

### 11.2 reports

Stores user-submitted reports.

| Field       | Type     | Description                    |
| ----------- | -------- | ------------------------------ |
| \_id        | ObjectId | Report ID                      |
| reportedBy  | String   | Reporting user                 |
| targetType  | String   | User or group                  |
| targetId    | String   | Reported resource              |
| reason      | String   | Report reason                  |
| description | String   | Additional details             |
| status      | String   | Pending, reviewing or resolved |
| createdAt   | Date     | Report time                    |

### 11.3 audit_logs

Stores important administrative activities.

| Field      | Type     | Description            |
| ---------- | -------- | ---------------------- |
| \_id       | ObjectId | Log ID                 |
| adminId    | String   | Administrator ID       |
| action     | String   | Performed action       |
| targetType | String   | Affected resource type |
| targetId   | String   | Affected resource ID   |
| details    | Object   | Additional information |
| createdAt  | Date     | Action time            |

## 12. Database Relationships

The major logical relationships are:

```mermaid
erDiagram
    USER ||--o{ MEMBERSHIP : joins
    GROUP ||--o{ MEMBERSHIP : contains
    GROUP ||--o{ INVITATION : creates
    GROUP ||--o{ TRIP : has
    TRIP ||--o{ ITINERARY_ITEM : contains
    TRIP ||--o{ EVENT : schedules
    EVENT ||--o{ EVENT_RSVP : receives
    TRIP ||--o{ EXPENSE : contains
    EXPENSE ||--o{ SETTLEMENT : produces
    GROUP ||--o{ MESSAGE : contains
    GROUP ||--o{ MEDIA : stores
    GROUP ||--o{ CALL : hosts
    GROUP ||--o{ LOCATION_SESSION : allows
    USER ||--o{ NOTIFICATION : receives
```

The diagram represents logical relationships. It does not imply that every relationship is enforced through MongoDB foreign keys.

## 13. Important Indexes

Indexes should be added based on actual query patterns.

Recommended indexes include:

| Collection        | Index                                       |
| ----------------- | ------------------------------------------- |
| users             | Unique index on phone                       |
| profiles          | Unique index on userId                      |
| groups            | Index on visibility and status              |
| memberships       | Unique compound index on groupId and userId |
| invitations       | Index on groupId and status                 |
| join_requests     | Index on groupId and status                 |
| trips             | Index on groupId and startDate              |
| events            | Index on groupId and startTime              |
| event_rsvps       | Unique compound index on eventId and userId |
| expenses          | Index on tripId and createdAt               |
| settlements       | Index on tripId and status                  |
| messages          | Index on groupId and createdAt              |
| media             | Index on groupId and createdAt              |
| calls             | Index on groupId and status                 |
| location_sessions | Index on userId and status                  |
| location_records  | Index on sessionId and recordedAt           |
| notifications     | Index on userId and isRead                  |

TTL indexes may be used for OTP records, expired temporary data and other records with defined retention periods.

## 14. Data Integrity and Consistency

The following rules must be enforced:

1. Phone numbers must be unique.
2. A group must have a valid owner.
3. Active group membership must not be duplicated.
4. Group member limits must be enforced.
5. Private group resources must require membership authorization.
6. A trip must belong to a valid group.
7. Expense participant shares must equal the expense total.
8. Settlement confirmation must be performed by the receiver.
9. Location updates must belong to valid sharing sessions.
10. Expired invitations and OTP records must not be accepted.
11. Media access must be checked against current group membership.

Operations involving multiple documents must use appropriate transaction or consistency strategies where required.

## 15. Data Security and Privacy

- Passwords must be stored as secure hashes.
- OTP values must not be stored in plaintext.
- Sensitive authentication information must be protected.
- Access to private group data must be validated.
- Location information must only be accessible to authorized users.
- Location retention should be limited to the required period.
- Media access must be protected through authorization checks.
- Administrative actions must be recorded.
- Database credentials must be stored securely.
- Services must not access collections owned by other services.

## 16. Database Backup and Recovery

The database must have a backup and recovery strategy.

Recommended practices:

- Scheduled database backups.
- Secure backup storage.
- Restricted backup access.
- Periodic restore testing.
- Documented recovery procedures.

Backup frequency and recovery objectives will be finalized during deployment planning.

## 17. Future Improvements

Potential future enhancements include:

- Separate database deployments for individual services.
- Read replicas where appropriate.
- Advanced sharding strategies.
- Improved database monitoring.
- Automated backup and restore processes.
- Data archival and retention automation.

## 18. Conclusion

The TrekSync database design organizes application data according to microservice ownership.

MongoDB provides the primary persistent storage, while Valkey supports caching and temporary data operations.

Clear data ownership, indexes, validation rules and security boundaries help maintain data integrity and support future scalability.

The collection structures in this document represent the initial logical design and will be refined during implementation.
