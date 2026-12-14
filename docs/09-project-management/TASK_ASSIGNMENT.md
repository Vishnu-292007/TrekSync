# TrekSync – Task Assignment

## 1. Introduction

This document defines the task allocation and responsibilities of the four developers working on TrekSync.

The team will follow a **Full-Stack Feature Ownership Model**.

Each developer will be responsible for implementing their assigned features across the frontend and backend, including API integration and testing.

This approach allows every developer to gain experience in both React frontend development and Node.js backend development.

## 2. Project Team

| Team Member            | Role                     | GitHub Username |
| ---------------------- | ------------------------ | --------------- |
| Vishnu V.              | Project Lead & Developer | Vishnu-292007   |
| Vasanthanarayanan M.S. | Developer                | Vasanth2126     |
| Manasa P.              | Developer                | manasaperumal   |
| Yashvanth P.M.         | Developer                | Yashzz-006      |

**Project Mentor:** Satheesh

## 3. Development Approach

Each developer will own a particular feature area.

Feature ownership includes:

1. Understanding the assigned requirements.
2. Designing the necessary frontend pages.
3. Implementing the backend functionality.
4. Designing and implementing required APIs.
5. Integrating frontend and backend.
6. Performing unit and integration testing.
7. Fixing identified defects.
8. Updating relevant documentation.
9. Submitting changes through GitHub Pull Requests.

Developers may assist one another whenever a feature requires additional support.

## 4. Primary Feature Allocation

### 4.1 Vishnu V. – Project Lead & Developer

**Primary Ownership:** User Service

**Backend Responsibilities:**

- User registration.
- User login and authentication.
- Phone number and OTP verification.
- User profile management.
- Account settings.
- Authentication and authorization integration.

**Frontend Responsibilities:**

- Registration page.
- Login page.
- OTP verification page.
- User profile page.
- Account settings page.

**Additional Responsibilities:**

- Coordinate the overall project.
- Maintain the development schedule.
- Coordinate API contracts.
- Coordinate initial API Gateway configuration.
- Review Pull Requests.
- Coordinate service integration.
- Communicate with the mentor.
- Maintain technical decisions and project documentation.

### 4.2 Vasanthanarayanan M.S. – Developer

**Primary Ownership:** Group Service

**Backend Responsibilities:**

- Group creation.
- Public and private group management.
- Group invitations.
- Join requests and approval.
- Member management.
- Group ownership and permissions.
- Group size restrictions.

**Frontend Responsibilities:**

- Group listing page.
- Create group page.
- Group details page.
- Group members page.
- Invitation management page.
- Join request interface.
- Group settings page.

**Additional Responsibilities:**

- Coordinate group-related API contracts.
- Test group membership permissions.
- Coordinate Group Service integration with other services.
- Maintain Group Service documentation.

### 4.3 Manasa P. – Developer

**Primary Ownership:** Trip Service

**Backend Responsibilities:**

- Trip creation and management.
- Trip details.
- Trip participants.
- Event creation and management.
- Event RSVP functionality.
- Expense creation.
- Expense splitting.
- Settlement tracking and confirmation.

**Frontend Responsibilities:**

- Trip listing page.
- Create trip page.
- Trip details page.
- Event management page.
- Create event page.
- Expense listing page.
- Add expense page.
- Settlement details page.

**Additional Responsibilities:**

- Coordinate Trip Service API contracts.
- Test expense calculations.
- Verify trip and event workflows.
- Coordinate Trip Service integration with Group Service.
- Maintain Trip Service documentation.

### 4.4 Yashvanth P.M. – Developer

**Primary Ownership:** Social Service

**Backend Responsibilities:**

- Group messaging.
- Message history.
- Group image-sharing workflows.
- Shared album functionality.
- Audio/video call management.
- Call participation and permissions.

**Frontend Responsibilities:**

- Group chat page.
- Chat interface.
- Shared images page.
- Group album page.
- Group call interface.
- Call participant interface.

**Additional Responsibilities:**

- Coordinate Social Service API contracts.
- Work on WebRTC integration.
- Coordinate RabbitMQ event integration.
- Verify group-based access restrictions.
- Maintain Social Service documentation.

## 5. Additional Service Allocation

The initial allocation covers four primary microservices. The remaining responsibilities will be handled collaboratively.

| Component            | Initial Responsibility                        | Supporting Developers |
| -------------------- | --------------------------------------------- | --------------------- |
| Location Service     | Vishnu and Yashvanth                          | Vasanthanarayanan     |
| Notification Service | Shared implementation and integration         | All developers        |
| API Gateway          | Vishnu coordinates initial configuration      | All developers        |
| Admin Portal         | Shared frontend and backend development       | All developers        |
| Infrastructure       | Shared setup and maintenance                  | All developers        |
| Testing              | Feature owners and shared integration testing | All developers        |

### Location Service

Location functionality will be developed collaboratively.

Responsibilities include:

- Live location sharing.
- One-time location pins.
- Sharing duration.
- Stop-sharing functionality.
- Group member location display.
- Access validation.

### Notification Service

The Notification Service supports other services.

It will handle notifications generated by events such as:

- Group invitations.
- Join request updates.
- Group membership changes.
- Event reminders.
- Expense-related updates.
- Call notifications.

Relevant feature owners must coordinate the events that should generate notifications.

## 6. API Gateway Responsibility

Apache APISIX will act as the common entry point for frontend API requests.

One developer will coordinate the initial gateway configuration.

However, API Gateway integration is a shared responsibility.

Each microservice owner must:

1. Understand the gateway routing configuration.
2. Provide their service's API route requirements.
3. Coordinate route registration.
4. Verify requests through the gateway.
5. Test authentication and authorization behavior.
6. Communicate gateway-related changes to the team.

No microservice owner should independently introduce conflicting gateway configurations.

## 7. Admin Portal Allocation

The Admin Portal is a separate application within the initial release.

Its implementation will be divided into smaller features.

Potential page allocation:

| Admin Feature                      | Primary Developer |
| ---------------------------------- | ----------------- |
| Admin Login                        | Vishnu            |
| Dashboard                          | Manasa            |
| User Management                    | Vishnu            |
| Group Management                   | Vasanthanarayanan |
| Platform Rules and Configuration   | Vasanthanarayanan |
| Feature Management                 | Yashvanth         |
| Reports and Administrative Records | Shared            |

Backend functionality and API integration will be coordinated with the relevant service owners.

## 8. Shared Development Responsibilities

All four developers must participate in:

- React frontend development.
- Node.js backend development.
- API design and integration.
- Database design and integration.
- Unit testing.
- Integration testing.
- End-to-end testing.
- Security testing.
- Code reviews.
- Documentation.
- Debugging.
- Deployment preparation.

Each developer is responsible for the quality of their assigned features.

## 9. Feature Development Workflow

Every feature should follow this workflow:

1. Review the feature requirements.
2. Identify frontend and backend responsibilities.
3. Agree on API request and response contracts.
4. Identify database and service dependencies.
5. Create a feature branch.
6. Implement the frontend.
7. Implement the backend.
8. Integrate frontend and backend.
9. Perform relevant testing.
10. Submit a Pull Request.
11. Obtain another developer's review.
12. Merge approved changes into `develop`.

Developers should coordinate early whenever their features depend on another microservice.

## 10. Task Tracking

All development tasks should be recorded in GitHub Issues or the agreed task board.

Each task should include:

| Field              | Description              |
| ------------------ | ------------------------ |
| Task ID            | Unique identifier        |
| Task Title         | Short description        |
| Feature            | Related functionality    |
| Assigned Developer | Responsible developer    |
| Priority           | P0, P1, P2 or P3         |
| Start Date         | Planned start date       |
| Due Date           | Expected completion date |
| Status             | Current progress         |
| Dependencies       | Related tasks            |
| Review Status      | Review progress          |

### Task Status

- Backlog
- To Do
- In Progress
- In Review
- Testing
- Done
- Blocked

## 11. Coordination and Integration

Although each developer owns a feature area, microservices must work together.

Important coordination points include:

- User identity and group membership.
- Group and trip relationships.
- Group permissions and social features.
- Group membership and location access.
- Trip events and notifications.
- Expense records and settlement updates.
- Frontend API contracts.
- Shared authentication and gateway configuration.

Changes to shared interfaces should be discussed before implementation.

## 12. Workload Review

Task allocation is an initial ownership plan, not a permanent restriction.

Responsibilities may be redistributed when:

- A developer has excessive workload.
- A feature requires additional support.
- A technical dependency causes delays.
- A developer completes their assigned work early.
- Project priorities change.

The Project Lead will coordinate workload reviews with the team.

## 13. Important Rules

1. Every developer must contribute to both frontend and backend development.
2. Every developer must own at least one microservice or a clearly defined service area.
3. Every feature must be tested before requesting review.
4. API contracts must be coordinated between dependent developers.
5. No developer should make conflicting changes to shared infrastructure without discussion.
6. All code changes must follow the GitHub contribution workflow.
7. Important technical decisions must be documented.
8. All developers share responsibility for delivering the integrated application.

## 14. Conclusion

TrekSync will use a collaborative full-stack development approach.

Each developer will take ownership of assigned features while participating in frontend development, backend implementation, testing and integration.

This model encourages shared technical knowledge, balanced participation and independent feature development while maintaining coordination across the entire project.
