# TrekSync – Development Guidelines

## 1. Introduction

This document defines the development standards and practices followed by the TrekSync development team.

The purpose is to maintain consistent code quality, improve collaboration, reduce integration issues and make the project easier to maintain.

All developers must follow these guidelines while contributing to the project.

## 2. Technology Stack

The initial development stack is:

| Area                   | Technology     |
| ---------------------- | -------------- |
| Frontend               | React          |
| Backend                | Node.js        |
| Architecture           | Microservices  |
| API Gateway            | Apache APISIX  |
| Internal Communication | gRPC           |
| Event Broker           | RabbitMQ       |
| Database               | MongoDB        |
| Cache                  | Valkey         |
| Containerization       | Docker         |
| Local Orchestration    | Docker Compose |
| Security               | TLS / mTLS     |

Additional libraries and tools will be selected based on project requirements.

## 3. Repository Structure

The repository should maintain a clear separation between frontend applications, backend services, infrastructure and documentation.

Proposed structure:

```text
TrekSync/
│
├── apps/
│   ├── web/
│   └── admin/
│
├── services/
│   ├── user-service/
│   ├── group-service/
│   ├── trip-service/
│   ├── social-service/
│   ├── location-service/
│   └── notification-service/
│
├── infrastructure/
│   ├── apisix/
│   ├── docker/
│   ├── rabbitmq/
│   └── database/
│
├── docs/
│
├── scripts/
│
├── .gitignore
├── README.md
└── docker-compose.yml
```

This is the planned repository structure. Additional directories may be introduced when required.

## 4. Coding Standards

### 4.1 General Rules

All developers should:

- Write readable and maintainable code.
- Use meaningful variable and function names.
- Avoid unnecessary code duplication.
- Keep functions focused on a single responsibility.
- Remove unused code and dependencies.
- Handle errors properly.
- Avoid hardcoding secrets and environment-specific values.
- Follow consistent formatting.

### 4.2 JavaScript Naming Conventions

| Element          | Convention        | Example               |
| ---------------- | ----------------- | --------------------- |
| Variables        | camelCase         | `userName`            |
| Functions        | camelCase         | `createGroup()`       |
| Constants        | UPPER_SNAKE_CASE  | `MAX_MEMBERS`         |
| React Components | PascalCase        | `GroupCard`           |
| Classes          | PascalCase        | `GroupService`        |
| Files            | Consistent naming | `group.controller.js` |

The team should agree on a consistent naming convention before implementation begins.

### 4.3 Comments

Comments should explain complex logic or important decisions.

Avoid unnecessary comments that simply repeat what the code already expresses.

### 4.4 Error Handling

- Validate incoming data.
- Handle expected errors explicitly.
- Return consistent error responses.
- Avoid exposing internal stack traces to clients.
- Log useful information for debugging.

## 5. Frontend Development Guidelines

The frontend consists of two separate applications:

- User Web Application.
- Admin Portal.

Both applications are developed using React.

### Guidelines

- Use reusable React components.
- Separate page components from reusable UI components.
- Keep API communication separate from presentation logic.
- Use consistent form validation.
- Display loading, empty, success and error states.
- Protect routes based on authentication and permissions.
- Make layouts responsive.
- Avoid duplicating components across screens.

### Suggested Frontend Structure

```text
src/
├── assets/
├── components/
├── pages/
├── layouts/
├── services/
├── hooks/
├── context/
├── routes/
├── utils/
└── App.jsx
```

The final structure may vary depending on frontend requirements.

## 6. Backend Development Guidelines

Each microservice must maintain clear responsibility for its own business functionality.

### Guidelines

- Keep controllers focused on HTTP request and response handling.
- Keep business logic inside appropriate service modules.
- Separate database operations from business logic.
- Validate all incoming requests.
- Use environment variables for configuration.
- Implement proper authentication and authorization.
- Avoid direct database access across service boundaries.
- Document service APIs and internal communication contracts.

### Suggested Backend Structure

```text
user-service/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── services/
│   ├── repositories/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── validators/
│   └── utils/
│
├── tests/
├── .env.example
├── Dockerfile
└── package.json
```

The same general organization should be followed by other services, with adjustments where necessary.

## 7. Microservice Development Rules

- Each service must have a clearly defined responsibility.
- Services must expose only the interfaces needed by other services.
- Synchronous internal communication should use gRPC where appropriate.
- Asynchronous event communication should use RabbitMQ.
- Each service owns its database collections.
- Services must not directly modify another service's data.
- Service failures must be handled without unnecessarily affecting unrelated services.
- Service configuration must be independent.

## 8. Database Development Guidelines

MongoDB is the primary database.

Developers must:

- Follow the agreed collection naming conventions.
- Use consistent field names.
- Add indexes based on query requirements.
- Validate data before database operations.
- Avoid unnecessary duplication.
- Use appropriate transactions when operations require atomicity.
- Respect microservice data ownership.
- Never commit real database credentials.

Valkey should be used for suitable temporary and frequently accessed data, not as a replacement for persistent business records.

## 9. API Development Guidelines

All HTTP APIs should follow consistent conventions.

- Use meaningful resource-based URLs.
- Follow appropriate HTTP methods.
- Maintain API versioning.
- Use consistent JSON responses.
- Return appropriate HTTP status codes.
- Validate request parameters and bodies.
- Enforce authentication and authorization.
- Document new endpoints.
- Avoid exposing sensitive information.

Example:

```text
GET    /api/v1/groups
POST   /api/v1/groups
GET    /api/v1/groups/:groupId
PATCH  /api/v1/groups/:groupId
DELETE /api/v1/groups/:groupId
```

## 10. Security Guidelines

Security must be considered throughout development.

- Use secure password hashing.
- Protect authentication tokens.
- Validate user input.
- Apply role-based permissions.
- Enforce group membership checks.
- Use HTTPS for production client communication.
- Use mTLS for protected internal service communication.
- Apply rate limiting to sensitive endpoints.
- Protect uploaded files and private media.
- Never commit secrets, passwords or API keys.
- Record important administrative actions.

## 11. Git and GitHub Workflow

GitHub is used for source-code management and collaboration.

### 11.1 Main Branches

| Branch    | Purpose                               |
| --------- | ------------------------------------- |
| `main`    | Stable and release-ready code         |
| `develop` | Integration branch for completed work |

### 11.2 Working Branches

Developers must create separate branches for their work.

Examples:

```text
feature/user-registration
feature/group-creation
feature/trip-management
feature/location-sharing
feature/group-chat
bugfix/expense-calculation
docs/api-documentation
```

### 11.3 Development Workflow

1. Start from the latest `develop` branch.
2. Create a feature or bug-fix branch.
3. Implement the assigned task.
4. Test the changes locally.
5. Commit the changes with a meaningful message.
6. Push the branch to GitHub.
7. Create a Pull Request targeting `develop`.
8. Request review from another developer.
9. Resolve review comments.
10. Merge after approval.

Developers must not directly push unfinished work to `main` or `develop`.

### 11.4 Commit Message Convention

Use clear, descriptive commit messages.

Examples:

```text
feat: add user registration
feat: implement group creation
fix: correct expense calculation
docs: update API documentation
refactor: simplify authentication logic
test: add group service tests
```

Common prefixes:

| Prefix     | Purpose            |
| ---------- | ------------------ |
| `feat`     | New functionality  |
| `fix`      | Bug fixes          |
| `docs`     | Documentation      |
| `refactor` | Code restructuring |
| `test`     | Tests              |
| `chore`    | Maintenance        |

### 11.5 Pull Request Rules

Every Pull Request should include:

- Clear title.
- Description of the changes.
- Related issue or task reference.
- Testing performed.
- Screenshots when relevant for UI changes.

At least one other developer must review and approve a Pull Request before merging.

The author must not approve their own Pull Request.

Until repository-level branch protection is available, the team must enforce this process manually.

## 12. Code Review Guidelines

Reviewers should verify:

- Code correctness.
- Requirement alignment.
- Security implications.
- Error handling.
- Readability and maintainability.
- Database ownership boundaries.
- API consistency.
- Test coverage.

Review comments should be specific and constructive.

Developers must address important review comments before merging.

## 13. Testing Guidelines

Testing is part of every development task.

Developers should perform:

- Unit testing.
- API testing.
- Integration testing.
- Frontend testing.
- Regression testing where applicable.

New features should include appropriate tests before their Pull Requests are considered complete.

Detailed testing standards will be maintained in the testing documentation.

## 14. Environment and Configuration Management

Environment-specific values must be stored outside source code.

Examples include:

- Database connection strings.
- JWT secrets.
- OTP provider credentials.
- Object storage credentials.
- External API keys.

A `.env.example` file should document required environment variables without containing real secret values.

Actual `.env` files must be excluded from Git using `.gitignore`.

## 15. Docker Development Guidelines

- Each backend service should have an appropriate Dockerfile.
- Use consistent container configuration.
- Keep images reasonably small.
- Use suitable base images.
- Avoid storing secrets in Docker images.
- Use Docker Compose for local multi-service development.
- Ensure services can be started and stopped consistently.

## 16. Documentation Requirements

Developers must update documentation when changing:

- API endpoints.
- Database schemas.
- Service responsibilities.
- Environment variables.
- Configuration.
- Important architectural decisions.

Documentation should remain consistent with the implemented system.

## 17. Team Collaboration

The development team consists of four developers.

The team follows these practices:

- Work is divided into clearly defined tasks.
- Every task has an assigned owner.
- Progress is communicated regularly.
- Blockers are raised early.
- Pull Requests are reviewed by another developer.
- Technical decisions are documented.
- Friday mentor meetings are used to review progress and clarify technical questions.

The Project Lead coordinates task allocation, integration, reviews and communication while also contributing to development.

## 18. Definition of Done

A task is considered complete when:

1. The required functionality is implemented.
2. The code follows development standards.
3. Relevant tests pass.
4. Errors and validation are handled.
5. Documentation is updated where necessary.
6. Changes are pushed through a Pull Request.
7. Required review comments are resolved.
8. The Pull Request is approved and merged.

## 19. Conclusion

These development guidelines establish a consistent workflow for the TrekSync team.

Following common coding standards, Git practices, security rules, testing procedures and review processes will help the team develop a reliable and maintainable application collaboratively.
