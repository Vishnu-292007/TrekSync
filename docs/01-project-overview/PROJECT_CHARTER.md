# TrekSync

## Project Charter

**Document Version:** 1.0  
**Status:** Initial Draft  
**Project Deadline:** 29 December 2026  
**Project Type:** Web Application – Microservices Architecture

---

## 1. Project Overview

TrekSync is a group-based travel planning and collaboration platform designed to bring group activities together in one place.

Currently, people use different applications for group communication, location sharing, photo sharing, expense management and calls. TrekSync aims to provide a unified platform where friends and communities can organize trips, communicate and collaborate within dedicated groups.

The platform will provide a member-facing web application and a separate administration portal. Mobile application support may be considered in a future release.

## 2. Problem Statement

Planning trips and coordinating group activities across multiple applications creates a fragmented experience.

Group members need separate applications to communicate, share photos, track locations, manage expenses and organize events.

Additionally, organizations require administrative controls to enforce rules such as group size, age restrictions and feature availability.

TrekSync addresses these challenges through a centralized, group-oriented platform with configurable administrative controls.

## 3. Project Objectives

The primary objectives are:

- Provide a centralized platform for group-based travel planning.
- Allow users to create, discover and join groups.
- Support communication and collaboration among group members.
- Enable trip planning, event management and expense tracking.
- Provide secure group-based photo and location sharing.
- Support group audio and video calls.
- Provide an administration portal for managing users, groups and platform rules.
- Enforce access permissions and configurable rules at the backend level.
- Develop a maintainable and scalable system using microservices architecture.

## 4. Target Users

### 4.1 Registered Users

Users who register on TrekSync and create or discover groups.

### 4.2 Group Members

Users who participate in groups and access available group features, including trips, communication, photos, locations and expenses.

### 4.3 Group Owners

Users responsible for creating and managing groups, inviting members, configuring group settings and managing membership.

A user may own one group and participate as a regular member in another.

### 4.4 Platform Administrators

Authorized administrators who manage platform-wide configurations, users, groups and reports through the administration portal.

## 5. Project Scope

### 5.1 Initial Release – In Scope

**A. User Management**

- User registration and authentication.
- Profile management.
- Phone number verification through OTP.

**B. Group Management**

- Create and manage groups.
- Public and private groups.
- Discover public groups.
- Invite members.
- Configurable joining options: direct joining or owner approval.
- Minimum and maximum member limits.
- Membership management and ownership transfer.

**C. Trip Management**

- Create and manage trips within groups.
- Organize trip-related information and itineraries.
- Support multiple trips within the same group.

**D. Group Communication**

- Group messaging.
- Group-only photo sharing and albums.
- Group audio and video calls.

**E. Location Sharing**

- Share live location with group members for a selected duration.
- Share one-time location pins.
- View shared member locations on a map.
- Stop location sharing at any time.

**F. Expense Management**

- Create and track group expenses.
- Support equal, fixed-amount and percentage-based splits.
- Calculate outstanding balances.
- Support manual settlements outside the application.
- Allow the payer to mark a payment as paid and the receiver to confirm receipt.

**G. Event Management**

- Create group events with date, time and location.
- Support RSVP responses.
- Provide event reminders and group call notifications.

**H. Administration Portal**

- Manage users and groups.
- Configure minimum and maximum group sizes.
- Configure age restrictions.
- Enable or disable platform features.
- Configure image storage and size limits.
- Configure call participant and duration limits.
- Manage reports and administrative rules.

### 5.2 Future Scope

- Dedicated mobile applications.
- Additional capabilities based on user feedback and future requirements.

## 6. Key Design Decisions

The following decisions guide the initial implementation:

1. **Web-first development:** The initial release will focus on the web application and administration portal.
2. **Independent groups and trips:** Groups can exist without a planned trip. A group may organize multiple trips over time.
3. **Public and private groups:** Public groups can be discovered; private groups require invitations.
4. **Configurable joining:** Public group owners can choose between direct joining and approval-based joining.
5. **Manual expense settlement:** No payment gateway will be integrated in the initial release.
6. **Group-only access:** Group communication, photos, calls and shared locations will be accessible only to authorized group members.
7. **Microservices architecture:** The backend will be organized into independently responsible services.
8. **Server-side enforcement:** Important permissions and administrative rules must be enforced by backend services.

## 7. Technology Direction

| Layer                     | Selected Technology |
| ------------------------- | ------------------- |
| Frontend                  | React               |
| Backend                   | Node.js             |
| Architecture              | Microservices       |
| API Gateway               | Apache APISIX       |
| Internal Communication    | gRPC                |
| Database                  | MongoDB             |
| Caching                   | Valkey              |
| Event Broker              | RabbitMQ            |
| Containerization          | Docker              |
| Development Orchestration | Docker Compose      |
| Security                  | TLS/mTLS            |

Object storage and other supporting infrastructure will be finalized in the architecture documentation.

## 8. Non-Functional Objectives

The system should prioritize:

- **Security:** Authentication, authorization and protected group resources.
- **Scalability:** Architecture that supports increasing users and activity.
- **Performance:** Responsive group operations, location updates and communication.
- **Reliability:** Consistent data handling and dependable service communication.
- **Maintainability:** Clearly separated services and documented development practices.
- **Data integrity:** Accurate expense calculations and consistent membership information.

The performance targets from the original problem statement will be tracked and validated through testing. They are not considered achieved merely by selecting a scalable architecture.

## 9. Project Team

| Member                 | Responsibility         |
| ---------------------- | ---------------------- |
| Vishnu V.              | Project Lead,Developer |
| Vasanthanarayanan M.S. | Developer              |
| Manasa P.              | Developer              |
| Yashvanth P.M.         | Developer              |

**Project Mentor:** Satheesh

Detailed task allocation will be maintained separately in the project management documentation.

## 10. Project Deliverables

The expected deliverables include:

- Project documentation and requirements specifications.
- System architecture and design documentation.
- Working member web application.
- Working administration portal.
- Backend microservices and supporting infrastructure.
- API and database documentation.
- Automated tests and testing reports.
- Deployment and operational documentation.
- Final working demonstration.

## 11. Project Constraints

- The initial implementation is limited to a web application and administration portal.
- The project must be completed by 29 December 2026.
- Development is handled by a four-member team.
- The initial release will not include payment gateway integration.
- Technical performance and security targets must be validated through testing.

## 12. Success Criteria

The project will be considered successful when:

- Users can register and manage their accounts.
- Users can create, discover and join groups according to configured permissions.
- Group members can organize trips and events.
- Group members can communicate and share authorized content.
- Location sharing works according to user-selected permissions and duration.
- Expenses are calculated accurately and settlements can be tracked.
- Group calls function within the configured constraints.
- Administrators can manage users, groups and platform rules.
- Backend services consistently enforce permissions and administrative configurations.
- The system passes the planned functional, security and performance tests.

## 13. Document Maintenance

This Project Charter establishes the high-level direction of TrekSync.

Detailed functional requirements, technical architecture, API contracts, database structures, testing procedures and sprint plans will be maintained in separate documents under the repository's `docs/` directory.

This document will be updated whenever approved changes materially affect the project's objectives, scope or constraints.

---

**End of Document**
