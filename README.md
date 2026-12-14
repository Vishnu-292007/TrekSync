# TrekSync

**A Group-First Trip Planning and Social Platform**

TrekSync is a platform designed to help people plan trips, coordinate with groups, share experiences and manage group activities in one place.

The platform brings together group management, trip planning, real-time location sharing, shared photos, group communication, events and expense management.

## Project Overview

TrekSync follows a microservices architecture to keep its major features modular, maintainable and independently manageable.

### Key Features

- **User Management:** Registration, login, OTP verification and profile management.
- **Group Management:** Create public or private groups, invite members and manage membership.
- **Trip Planning:** Create trips, organize trip details and coordinate participants.
- **Location Sharing:** Share live locations for a selected duration or send a one-time location pin.
- **Shared Photos:** Upload, view and download images within groups.
- **Group Communication:** Group chat and audio/video calling.
- **Expense Management:** Split expenses and track settlements between members.
- **Events and Notifications:** Organize group events, manage RSVPs and receive notifications.
- **Admin Portal:** Manage users, groups, platform rules and feature settings.

## Technology Stack

| Area                   | Technology     |
| ---------------------- | -------------- |
| Frontend               | React          |
| Backend                | Node.js        |
| Architecture           | Microservices  |
| API Gateway            | Apache APISIX  |
| Internal Communication | gRPC           |
| Event Messaging        | RabbitMQ       |
| Database               | MongoDB        |
| Caching                | Valkey         |
| Containerization       | Docker         |
| Container Management   | Docker Compose |
| Security               | TLS / mTLS     |

_The technology stack may be refined during implementation._

## Architecture Overview

The system is organized into the following core services:

1. User Service
2. Group Service
3. Trip Service
4. Social Service
5. Location Service

A supporting Notification Service handles notification delivery.

Infrastructure components such as the API Gateway, Event Broker, database and cache support communication and data management across the services.

For detailed architecture, refer to [`docs/03-architecture/SYSTEM_ARCHITECTURE.md`](docs/03-architecture/SYSTEM_ARCHITECTURE.md).

## Repository Structure

```text
TrekSync/
│
├── docs/
│   ├── 01-project-overview/
│   ├── 02-requirements/
│   ├── 03-architecture/
│   ├── 04-design/
│   ├── 05-api/
│   ├── 06-database/
│   ├── 07-development/
│   ├── 08-testing/
│   └── 09-project-management/
│
├── CONTRIBUTING.md
└── README.md
```

The repository structure will expand as application services, frontend applications, infrastructure and tests are implemented.

## Project Documentation

| Document                                                                | Description                                |
| ----------------------------------------------------------------------- | ------------------------------------------ |
| [Project Charter](docs/01-project-overview/PROJECT_CHARTER.md)          | Project purpose, objectives and team       |
| [Requirements](docs/02-requirements/REQUIREMENTS.md)                    | Functional and non-functional requirements |
| [System Architecture](docs/03-architecture/SYSTEM_ARCHITECTURE.md)      | Architecture and service responsibilities  |
| [UI/UX Design](docs/04-design/UI_UX_DESIGN.md)                          | User interface and experience planning     |
| [API Documentation](docs/05-api/API_DOCUMENTATION.md)                   | Planned API endpoints and contracts        |
| [Database Design](docs/06-database/DATABASE_DESIGN.md)                  | Database collections and relationships     |
| [Development Guidelines](docs/07-development/DEVELOPMENT_GUIDELINES.md) | Coding standards and development workflow  |
| [Testing Strategy](docs/08-testing/TESTING_STRATEGY.md)                 | Testing approach and quality objectives    |
| [Security Threat Model](docs/08-testing/SECURITY_THREAT_MODEL.md)       | Security risks and mitigation strategies   |
| [Sprint Plan](docs/09-project-management/SPRINT_PLAN.md)                | Project timeline and sprint planning       |
| [Task Assignment](docs/09-project-management/TASK_ASSIGNMENT.md)        | Team responsibilities                      |
| [Meeting Notes](docs/09-project-management/MEETING_NOTES.md)            | Team and mentor meeting records            |
| [Contributing Guidelines](CONTRIBUTING.md)                              | Contribution and Git workflow              |

## Team

| Member                 | Role                     |
| ---------------------- | ------------------------ |
| Vishnu V.              | Project Lead & Developer |
| Vasanthanarayanan M.S. | Developer                |
| Manasa P.              | Developer                |
| Yashvanth P.M.         | Developer                |

**Mentor:** Satheesh

## Development Approach

The project follows an Agile development approach.

- Work is organized into sprints.
- Tasks are assigned and tracked among team members.
- Changes are developed through feature branches.
- Pull requests are reviewed before integration.
- Testing and documentation are maintained throughout development.

## Project Status

**Current Phase:** Documentation and Planning

The team is preparing the architecture, requirements, database design, API contracts and development workflow before proceeding with implementation.

## License

License details will be added when the project's distribution and licensing decisions are finalized.
