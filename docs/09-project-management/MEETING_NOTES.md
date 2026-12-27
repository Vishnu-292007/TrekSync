# TrekSync – Team Meeting Minutes

This document records important project discussions, mentor feedback, technical decisions, team responsibilities, development progress and action items for TrekSync.

## 1. Meeting Details

- **Date:** 18 December 2026
- **Meeting Type:** Team Meeting / Project Discussion
- **Meeting Mode:** Offline – College Classroom
- **Participants:** TrekSync Project Team Members
- **Mentor:** Project Mentor / Team Lead
- **Project Name:** TrekSync
- **Discussion:** Project architecture, technology selection, microservices, database design and development responsibilities.

## 2. Key Discussion Points

### 2.1 Project Architecture

- Discussed implementing TrekSync using Microservices Architecture.
- Decided to divide the backend into independent services.
- Each service will handle its own business logic and responsibilities.
- Services will communicate through APIs, gRPC and asynchronous events where appropriate.

### 2.2 Microservices and Responsibilities

The following six microservices were identified:

| Microservice         | Responsibility                                        |
| -------------------- | ----------------------------------------------------- |
| User Service         | Registration, login, authentication and user profiles |
| Group Service        | Group creation, membership and group management       |
| Trip Service         | Trip planning and trip management                     |
| Social Service       | Posts, comments, likes and group-only image sharing   |
| Location Service     | Location-related features                             |
| Notification Service | Notifications and event handling                      |

### 2.3 Technology Stack

The following technologies were discussed for the project:

| Technology     | Purpose                        |
| -------------- | ------------------------------ |
| Node.js        | Backend runtime                |
| Express.js     | Backend framework              |
| MongoDB        | Database                       |
| Docker         | Containerization               |
| Docker Compose | Managing multiple containers   |
| Apache APISIX  | API Gateway                    |
| gRPC           | Internal service communication |
| RabbitMQ       | Asynchronous messaging         |
| Valkey         | Caching                        |
| TLS / mTLS     | Secure communication           |
| React          | Frontend development           |

### 2.4 Database Design

- Discussed using a shared MongoDB server for development.
- Each microservice will have its own logical database.
- Each service will own and manage its respective collections.
- Direct access to another service's database is not allowed.
- Inter-service communication will be handled through APIs, gRPC or events.

**Planned databases:**

- `treksync_users`
- `treksync_groups`
- `treksync_trips`
- `treksync_social`
- `treksync_locations`
- `treksync_notifications`

### 2.5 Security Discussion

- Discussed JWT-based user authentication.
- Learned about JWT header, payload, signature and claims.
- Discussed HS256 and RS256 signing algorithms.
- Selected RS256 for JWT signing and verification.
- User Service will hold the private key and generate JWTs.
- Other microservices will use the shared public key to verify JWTs.
- Discussed TLS and mTLS for secure communication.
- Discussed public keys, private keys and PEM files.
- Private keys must remain confidential and must not be committed to GitHub.

### 2.6 Standardized Project Structure

- All team members should follow a common folder and file structure across microservices.
- Naming conventions should remain consistent.
- This will improve maintainability, readability and collaboration.
- Common folders include config, controllers, routes, services, models, middleware and utils.

### 2.7 Git and GitHub Workflow

- Use GitHub for source code management.
- `main` branch will contain stable code.
- `develop` branch will be used for integration.
- Each developer will work on a separate feature branch.
- Changes will be submitted through Pull Requests.
- Team members should review changes before merging into `develop`.

## 3. Team Responsibilities

| Team Member       | Assigned Responsibilities             |
| ----------------- | ------------------------------------- |
| Vishnu            | User Service                          |
| Vasanthanarayanan | Group Service and Location Service    |
| Manasa            | Trip Service and Notification Service |
| Yashvanth         | Social Service                        |

## 4. Decisions Made

| No. | Decision                                   | Reason                                      |
| --- | ------------------------------------------ | ------------------------------------------- |
| 1   | Use Microservices Architecture             | Independent development and maintenance     |
| 2   | Divide backend into six services           | Clear separation of responsibilities        |
| 3   | Use Node.js and Express.js                 | Backend development                         |
| 4   | Use MongoDB                                | Persistent data storage                     |
| 5   | Use separate logical databases per service | Data ownership and isolation                |
| 6   | Use Docker and Docker Compose              | Consistent development environments         |
| 7   | Use Apache APISIX as API Gateway           | Centralized request routing                 |
| 8   | Use gRPC for internal communication        | Structured service-to-service communication |
| 9   | Use RabbitMQ for asynchronous events       | Decoupled event handling                    |
| 10  | Use Valkey for caching                     | Improve performance                         |
| 11  | Adopt TLS/mTLS                             | Secure communication                        |
| 12  | Adopt RS256 for JWT authentication         | Public/private key-based token verification |
| 13  | Follow a standardized project structure    | Consistency across the team                 |
| 14  | Use feature branches and Pull Requests     | Collaboration and code review               |

## 5. Action Items

| Task                                          | Assigned To       | Deadline                | Status    |
| --------------------------------------------- | ----------------- | ----------------------- | --------- |
| Set up shared MongoDB development environment | Vishnu / Team     | 17/12/2026              | Completed |
| Implement User Service authentication         | Vishnu            | 16/12/2026              | Completed |
| Complete Get User Profile integration         | Vishnu            | 19/12/2026              | Completed |
| Implement Group Service                       | Vasanthanarayanan | 21/12/2026              | Pending   |
| Implement Location Service                    | Vasanthanarayanan | To be confirmed         | Pending   |
| Implement Trip Service                        | Manasa            | 22/12/2026              | Pending   |
| Implement Notification Service                | Manasa            | To be confirmed         | Pending   |
| Implement Social Service                      | Yashvanth         | 23/12/2026              | Pending   |
| Follow common project structure               | All team members  | Throughout development  | Ongoing   |
| Review feature branch Pull Requests           | All team members  | Before merging          | Ongoing   |
| Study JWT, TLS/mTLS, Docker and gRPC          | All team members  | Before technical review | Completed |

## 6. Current Development Progress

### 6.1 User Service – Vishnu

**Implementation completed:**

- Express application setup.
- MongoDB database connection.
- User model and schema creation.
- User registration.
- Password hashing using bcrypt.
- User login and credential validation.
- JWT generation using RS256 and the private key.
- JWT authentication middleware using the public key.
- Protected Get User Profile endpoint.
- Shared JWT verification utility.
- Shared JWT verification tests.

**Testing completed:**

- MongoDB connection tested successfully.
- User registration tested.
- Duplicate user registration validation tested.
- User login tested successfully.
- RS256 JWT generation tested.
- Valid JWT verification tested.
- Invalid JWT rejection tested.
- Expired JWT rejection tested through shared utility tests.
- Protected profile endpoint tested successfully.

**Docker and Git integration:**

- User Service Dockerfile created.
- Docker Compose configuration updated.
- RSA keys mounted into the container as read-only files.
- MongoDB and User Service containers started successfully.
- User Service successfully connected to MongoDB inside Docker.
- Health endpoint tested successfully.
- Technical implementation committed and pushed to the `develop` branch.
- Commit: `0ce5836`
- Pull Request #12 previously merged into `develop`.

**Remaining work:**

- Integrate shared JWT verification into other microservices.
- Coordinate with the team for token-based authentication across services.
- Integrate User Service with the API Gateway.
- Complete remaining security and service-to-service integration tasks.

### 6.2 Group Service – Vasanthanarayanan

- Development in progress.
- Group creation, membership and management features are to be implemented.

### 6.3 Location Service – Vasanthanarayanan

- Implementation pending.
- Location-related features are to be developed.

### 6.4 Trip Service – Manasa

- Implementation pending.
- Trip planning and management features are to be developed.

### 6.5 Notification Service – Manasa

- Implementation pending.
- Notification and event-handling features are to be developed.

### 6.6 Social Service – Yashvanth

- Implementation pending.
- Posts, comments, likes and group-only image-sharing features are to be developed.

## 7. Next Meeting

- **Date:** To be confirmed.
- **Meeting Type:** Team / Mentor Review.

**Proposed Agenda:**

1. Review completed project architecture.
2. Review progress of all six microservices.
3. Discuss JWT and shared token verification.
4. Discuss TLS and mTLS implementation.
5. Review Docker and Docker Compose configuration.
6. Discuss gRPC communication.
7. Discuss API Gateway integration using Apache APISIX.
8. Review pending tasks and development deadlines.

---

**Note:** These minutes are reconstructed from the project discussions available. Exact meeting date, attendance, mentor feedback and individual task deadlines should be confirmed with the team before treating this as the official meeting record.

_Update this document whenever an important team or mentor meeting takes place._
