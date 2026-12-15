# TrekSync – Software Requirements Specification (SRS)

**Document Version:** 1.0  
**Project:** TrekSync  
**Document Status:** Initial Requirements Baseline  
**Prepared By:** TrekSync Development Team  
**Project Lead:** Vishnu V
**Project Mentor:** Satheesh

---

## 1. Introduction

### 1.1 Purpose

This document defines the functional and non-functional requirements of TrekSync. It establishes what the system must do, how users interact with it, the permissions associated with different roles, and the quality standards the application should target.

It serves as the primary reference for:

- System design and architecture.
- Frontend and backend development.
- Database design.
- API development.
- Testing and validation.
- Project acceptance and demonstration.

### 1.2 Product Overview

TrekSync is a group-oriented social and trip management platform that brings group activities together in one application.

Users can create groups, organize trips, share images and locations, communicate with group members, manage expenses, participate in events, and coordinate activities.

A separate administration portal allows authorized administrators to configure platform rules and manage users and groups.

### 1.3 Problem Statement

People currently use multiple applications to coordinate group activities. Photos, location sharing, expenses, communication, and events are managed separately.

TrekSync aims to provide a centralized platform where these activities can be managed around groups.

The platform also provides administrative controls to enforce rules such as group size, age restrictions, and feature availability.

---

## 2. Project Scope

### 2.1 Initial Release Scope

The initial release will include:

- Member web application.
- Separate administration portal.
- Backend services using a microservices architecture.
- Group and membership management.
- Trip planning and management.
- Group messaging.
- Private group image sharing.
- Live and one-time location sharing.
- Expense splitting and settlement tracking.
- Group audio and video calls.
- Event creation and reminders.
- Notifications.
- Administrative rule management.

### 2.2 Future Scope

The following are planned for future development:

- Native mobile application.
- Additional mobile-specific capabilities.
- Further scalability improvements.
- Additional integrations and platform enhancements.

**Scope adjustment:** The original company brief includes web and mobile applications. The initial TrekSync release prioritizes the web application and administration portal. Mobile development is deferred to a future phase.

---

## 3. User Roles

### 3.1 Registered User

A registered user can:

- Register and log in.
- Manage their profile.
- Discover public groups.
- Receive and respond to invitations.
- Join eligible groups.
- Participate in trips and group activities.
- Access features permitted by group membership and platform rules.

### 3.2 Group Member

A group member can:

- View group information.
- Participate in group conversations.
- Share images within the group.
- Share and view permitted locations.
- View trip information.
- Participate in group calls.
- Create and view expenses according to permissions.
- Participate in group events.
- Leave the group.

### 3.3 Group Owner

A group owner has the permissions of a group member, along with additional management permissions.

The owner can:

- Create and configure groups.
- Invite members.
- Approve or reject joining requests for approval-based public groups.
- Remove members.
- Configure minimum and maximum group membership limits.
- Transfer group ownership.
- Manage group activities.

An owner cannot leave a group while other members remain unless ownership is transferred first.

If the owner is the only member, leaving the group results in group deletion according to the agreed ownership rule.

### 3.4 Platform Administrator

An administrator can:

- Access the administration portal.
- Manage users.
- Manage groups.
- Review reports.
- Configure platform rules.
- Configure feature availability.
- Set age and group-size restrictions.
- Configure image storage limits.
- Configure call restrictions.

Administrative actions must be authorized and recorded.

---

## 4. Functional Requirements

Requirements are identified using unique IDs for development and testing traceability.

### 4.1 Authentication and User Management

**FR-AUTH-01:** The system shall allow new users to register.

**FR-AUTH-02:** The system shall collect the user's mandatory phone number during registration.

**FR-AUTH-03:** The system shall verify the phone number through OTP verification.

**FR-AUTH-04:** The system shall allow registered users to log in securely.

**FR-AUTH-05:** The system shall allow users to manage their profile information.

**FR-AUTH-06:** The system shall provide secure logout functionality.

**FR-AUTH-07:** The system shall enforce configured age restrictions during registration.

**FR-AUTH-08:** The system shall prevent unauthorized access to protected resources.

### 4.2 Group Management

**FR-GRP-01:** Users shall be able to create groups.

**FR-GRP-02:** Users shall be able to configure groups as public or private.

**FR-GRP-03:** Public groups shall be discoverable by eligible registered users.

**FR-GRP-04:** Private groups shall be accessible through invitations only.

**FR-GRP-05:** Group owners shall be able to invite users through supported invitation methods, including links, phone numbers, and email.

**FR-GRP-06:** Invited users shall be able to accept or decline invitations.

**FR-GRP-07:** Public group owners shall be able to configure direct joining or approval-based joining.

**FR-GRP-08:** Group owners shall be able to configure minimum and maximum member limits within platform restrictions.

**FR-GRP-09:** The system shall enforce group capacity during joining and invitation acceptance.

**FR-GRP-10:** Group owners shall be able to remove members.

**FR-GRP-11:** Group members shall be able to leave groups.

**FR-GRP-12:** Group owners shall be able to transfer ownership.

**FR-GRP-13:** The system shall prevent an owner from leaving while other members remain without transferring ownership.

**FR-GRP-14:** The system shall restrict group information and activities to authorized group members.

**FR-GRP-15:** The system shall revoke group access when a member leaves or is removed.

### 4.3 Trip Management

**FR-TRIP-01:** Group members with appropriate permissions shall be able to create trips within a group.

**FR-TRIP-02:** Users shall be able to provide trip details such as title, destination, dates, and description.

**FR-TRIP-03:** The system shall associate trips with their respective groups.

**FR-TRIP-04:** Users shall be able to view trips associated with groups they belong to.

**FR-TRIP-05:** A group shall be able to organize multiple trips over time.

**FR-TRIP-06:** The system shall maintain trip information and participant details.

### 4.4 Location Sharing

**FR-LOC-01:** Group members shall be able to share their live location with authorized group members.

**FR-LOC-02:** Users shall be able to select a location-sharing duration.

**FR-LOC-03:** Users shall be able to share a one-time location pin.

**FR-LOC-04:** The system shall display shared member locations on a map.

**FR-LOC-05:** Users shall be able to stop location sharing at any time.

**FR-LOC-06:** The system shall automatically stop location sharing when its selected duration expires.

**FR-LOC-07:** Location sharing shall be available after joining an eligible group, not only during an active trip.

**FR-LOC-08:** Only authorized members of the relevant group shall be able to access shared location information.

**FR-LOC-09:** The system shall enforce location-sharing permissions on the server.

### 4.5 Image Sharing and Albums

**FR-IMG-01:** Group members shall be able to upload images to their groups.

**FR-IMG-02:** The system shall provide a shared image album for each group.

**FR-IMG-03:** The system shall generate or provide image thumbnails.

**FR-IMG-04:** Authorized group members shall be able to view shared images.

**FR-IMG-05:** Authorized group members shall be able to download shared images.

**FR-IMG-06:** The system shall enforce image size restrictions.

**FR-IMG-07:** The system shall enforce storage limits configured for groups.

**FR-IMG-08:** Images shall remain private and shall not be publicly accessible without authorization.

**FR-IMG-09:** Access to group images shall be revoked when a user loses membership access.

### 4.6 Group Messaging

**FR-SOC-01:** Group members shall be able to exchange messages within their groups.

**FR-SOC-02:** Messages shall be associated with the appropriate group.

**FR-SOC-03:** The system shall provide real-time message delivery.

**FR-SOC-04:** Users shall only access conversations belonging to groups in which they have valid membership.

**FR-SOC-05:** The system shall notify relevant members about supported messaging activities.

### 4.7 Expense Management

**FR-EXP-01:** Authorized group members shall be able to add expenses.

**FR-EXP-02:** Users shall be able to specify the expense amount and relevant details.

**FR-EXP-03:** The system shall support equal expense splitting.

**FR-EXP-04:** The system shall support splitting by specified amounts.

**FR-EXP-05:** The system shall support splitting by percentages.

**FR-EXP-06:** The system shall calculate the amount owed by each member.

**FR-EXP-07:** The system shall display who owes whom.

**FR-EXP-08:** The system shall simplify debts between members.

**FR-EXP-09:** Members shall be able to mark their payments as paid.

**FR-EXP-10:** The receiver shall be able to confirm receipt of payment.

**FR-EXP-11:** The system shall maintain payment settlement status.

**FR-EXP-12:** The system shall ensure expense totals are accurate and balanced to the smallest currency unit.

**Payment decision:** The initial release will not integrate a payment gateway. Members will transfer money outside the application. TrekSync will record payment status and receiver confirmation.

### 4.8 Audio and Video Calling

**FR-CALL-01:** Group members shall be able to initiate group audio calls.

**FR-CALL-02:** Group members shall be able to initiate group video calls.

**FR-CALL-03:** Members shall be able to join and leave calls.

**FR-CALL-04:** Members shall be able to mute and unmute their audio.

**FR-CALL-05:** The system shall provide ringing or call notifications to relevant group members.

**FR-CALL-06:** The system shall enforce the maximum call participant limit configured by administrators.

**FR-CALL-07:** The system shall enforce the configured maximum call duration.

**FR-CALL-08:** Calls shall be restricted to authorized group members.

**FR-CALL-09:** The initial design shall support group calls, not one-to-one calling.

**FR-CALL-10:** The initial call-duration policy shall be limited to 30 minutes for both audio and video calls.

### 4.9 Event Management

**FR-EVT-01:** Authorized group members shall be able to create events.

**FR-EVT-02:** Users shall be able to provide event title, date, time, and location.

**FR-EVT-03:** Group members shall be able to view group events.

**FR-EVT-04:** Members shall be able to respond to events using Yes, No, or Maybe.

**FR-EVT-05:** The system shall maintain event RSVP information.

**FR-EVT-06:** The system shall send event reminders.

**FR-EVT-07:** The system shall allow members to be notified about an event call or initiate a group call for the event.

### 4.10 Notification Management

**FR-NOT-01:** The system shall notify users about group invitations.

**FR-NOT-02:** The system shall notify owners about joining requests.

**FR-NOT-03:** The system shall notify members about relevant group activities.

**FR-NOT-04:** The system shall provide notifications for call invitations.

**FR-NOT-05:** The system shall provide event reminders.

**FR-NOT-06:** Notifications shall be delivered only to relevant authorized users.

### 4.11 Administration Portal

**FR-ADM-01:** The system shall provide a separate administration portal.

**FR-ADM-02:** Only authorized administrators shall access administrative functions.

**FR-ADM-03:** Administrators shall be able to manage users.

**FR-ADM-04:** Administrators shall be able to manage groups.

**FR-ADM-05:** Administrators shall be able to review reports.

**FR-ADM-06:** Administrators shall be able to configure minimum and maximum group sizes.

**FR-ADM-07:** Administrators shall be able to configure minimum and maximum age restrictions.

**FR-ADM-08:** Administrators shall be able to enable or disable platform features.

**FR-ADM-09:** Administrators shall be able to configure image size limits.

**FR-ADM-10:** Administrators shall be able to configure storage limits per group.

**FR-ADM-11:** Administrators shall be able to configure maximum call participants.

**FR-ADM-12:** Administrators shall be able to configure maximum call duration.

**FR-ADM-13:** The system shall support rules that differ by configured region or organization where applicable.

**FR-ADM-14:** Changes to administrative rules shall take effect without requiring a new application release.

**FR-ADM-15:** The system shall enforce administrative rules on the backend.

---

## 5. Non-Functional Requirements

### 5.1 Performance

**NFR-PERF-01:** Group joining and invitation operations should take effect in under 2 seconds.

**NFR-PERF-02:** Live location updates should reach other members' screens with a p95 latency below 3 seconds.

**NFR-PERF-03:** Group call connection time should be under 5 seconds on typical networks.

**NFR-PERF-04:** The system shall target support for at least 8 participants per call with stable audio.

**NFR-PERF-05:** A 10 MB image should be shared in under 5 seconds on a 4G connection under suitable network and infrastructure conditions.

### 5.2 Scalability

**NFR-SCALE-01:** The original company target is 5,000 concurrent users.

**NFR-SCALE-02:** The original company target is 500 simultaneously active calls.

**NFR-SCALE-03:** The system architecture should support independent scaling of services.

**NFR-SCALE-04:** The system should support increasing numbers of groups, users, images, messages, and trips.

These are target requirements and must be validated through load testing. They are not assumed to be achieved merely by selecting a microservices architecture.

### 5.3 Security

**NFR-SEC-01:** The system shall use secure authentication.

**NFR-SEC-02:** The system shall enforce role-based access control.

**NFR-SEC-03:** The backend shall validate permissions for every protected operation.

**NFR-SEC-04:** Age restrictions and group-size restrictions shall be enforced server-side.

**NFR-SEC-05:** Group images and location information shall be protected from unauthorized access.

**NFR-SEC-06:** Communication between services shall use appropriate transport security.

**NFR-SEC-07:** Sensitive user information shall not be exposed to unauthorized users.

**NFR-SEC-08:** Administrative operations shall require authorized administrator access.

### 5.4 Reliability

**NFR-REL-01:** The system should handle failures without unnecessarily affecting unrelated services.

**NFR-REL-02:** Important user data shall be stored reliably.

**NFR-REL-03:** The system shall handle expired invitations and invalid membership operations safely.

**NFR-REL-04:** The system should provide suitable error handling and logging.

### 5.5 Accuracy

**NFR-ACC-01:** Expense calculations shall be accurate.

**NFR-ACC-02:** Expense totals shall balance to the smallest currency unit.

**NFR-ACC-03:** Membership limits shall be enforced consistently.

**NFR-ACC-04:** Administrative rule changes shall be applied consistently across relevant operations.

### 5.6 Maintainability

**NFR-MAIN-01:** The application shall follow a modular architecture.

**NFR-MAIN-02:** Each service shall have clearly defined responsibilities.

**NFR-MAIN-03:** Source code shall follow consistent coding conventions.

**NFR-MAIN-04:** The project shall maintain technical documentation.

**NFR-MAIN-05:** Automated testing shall be included for important business operations.

### 5.7 Usability

**NFR-USE-01:** The web application shall provide a clear and consistent interface.

**NFR-USE-02:** Users shall be able to understand group membership and permission states.

**NFR-USE-03:** Important actions shall provide suitable feedback.

**NFR-USE-04:** The administration portal shall make rule configuration understandable to authorized administrators.

---

## 6. Business Rules

### 6.1 Membership Rules

1. A user must be a registered and eligible member to access protected group features.
2. Private groups require invitations.
3. Public groups can be discovered by eligible users.
4. Public group owners choose direct joining or approval-based joining.
5. Group membership must remain within configured minimum and maximum limits.
6. Only the group owner can remove members.
7. Members can leave their groups.
8. Ownership must be transferred before an owner leaves a group containing other members.
9. Group membership permissions must be checked by the backend.

### 6.2 Location Rules

1. Location sharing is controlled by the user.
2. Sharing must have a defined duration.
3. Users can stop sharing at any time.
4. One-time pins do not represent continuous live tracking.
5. Only authorized group members can view shared location information.

### 6.3 Image Rules

1. Images are shared within groups.
2. Image access requires valid group membership.
3. Administrators can configure image size and group storage limits.
4. Unauthorized users must not be able to access private group images.

### 6.4 Expense Rules

1. Expenses must be associated with the relevant group.
2. Equal, fixed-amount, and percentage splits must be supported.
3. Payment status must be tracked.
4. A payment is considered received only after receiver confirmation.
5. Actual money transfers happen outside TrekSync in the initial release.

### 6.5 Calling Rules

1. Only authorized group members can join calls.
2. Maximum participant count is configurable.
3. Maximum call duration is configurable.
4. The initial agreed call-duration policy is 30 minutes.

### 6.6 Administrative Rules

1. Administrative settings must be enforced by the backend.
2. Administrators can configure supported restrictions.
3. Rules may differ by region or organization where configured.
4. Rule changes should take effect without a new software release.

---

## 7. Access Control Matrix

| Feature                  | Registered User | Group Member | Group Owner           | Admin                     |
| ------------------------ | --------------- | ------------ | --------------------- | ------------------------- |
| Register/Login           | Yes             | Yes          | Yes                   | Authorized                |
| Discover public groups   | Yes             | Yes          | Yes                   | Yes                       |
| Create group             | Yes             | —            | Yes                   | Administrative management |
| Invite members           | —               | No           | Yes                   | As authorized             |
| Approve join requests    | —               | No           | Yes                   | As authorized             |
| Remove members           | No              | No           | Yes                   | As authorized             |
| Transfer ownership       | No              | No           | Yes                   | Not specified             |
| Leave group              | No              | Yes          | Subject to owner rule | Not applicable            |
| View group content       | No              | Yes          | Yes                   | As authorized             |
| Share group images       | No              | Yes          | Yes                   | Not applicable            |
| Share location           | No              | Yes          | Yes                   | Not applicable            |
| Manage expenses          | No              | Yes          | Yes                   | Not applicable            |
| Manage group events      | No              | Yes          | Yes                   | Not applicable            |
| Configure platform rules | No              | No           | No                    | Yes                       |
| Manage users and groups  | No              | No           | Group-scoped only     | Yes                       |

**Note:** The table describes the intended initial permission model. Individual operations must still enforce their own authorization rules.

---

## 8. Acceptance Criteria

The following conditions will be used to validate important system capabilities.

### 8.1 Authentication

- A new user can register.
- Phone number verification is completed using OTP.
- An eligible user can log in.
- Unauthorized access is rejected.

### 8.2 Groups

- A user can create a group.
- A private group can be accessed through invitations.
- A public group can be discovered.
- A joining request can be approved or rejected.
- Group-size restrictions are enforced.
- Ownership transfer works correctly.
- Members cannot perform owner-only actions.

### 8.3 Location

- A user can share live location for a selected duration.
- Other authorized members can view the location.
- A one-time pin can be shared.
- Sharing stops when the user stops it or the duration expires.

### 8.4 Images

- A member can upload an image.
- Authorized members can view and download it.
- Unauthorized users cannot access the image.
- Image limits are enforced.

### 8.5 Expenses

- Expenses can be split using all three supported methods.
- Amounts are calculated accurately.
- Settlement status can be updated.
- Receiver confirmation is required to mark a payment as received.

### 8.6 Calls

- Authorized members can start and join group calls.
- Audio mute and unmute work.
- Members can leave calls.
- Call restrictions are enforced.

### 8.7 Events

- Members can create events.
- Members can respond with Yes, No, or Maybe.
- Reminders are delivered to relevant members.

### 8.8 Administration

- An authorized administrator can access the administration portal.
- Administrative rules can be updated.
- Updated rules are enforced by the backend without a new release.

---

## 9. Constraints and Limitations

1. The initial release is focused on web and administration portal development.
2. Native mobile development is deferred.
3. The project is being developed by a four-member team.
4. The initial development deadline is December 29, 2026.
5. Payment gateway integration is excluded from the initial release.
6. Group settlements are recorded manually.
7. The application depends on network connectivity for realtime features.
8. External infrastructure and media services may be required for scalable calling and file storage.
9. Performance targets must be validated through testing.
10. Features must comply with configured administrative restrictions.

---

## 10. Future Enhancements

The following may be considered after the initial release:

- Native Android and iOS applications.
- Mobile background location sharing.
- Additional notification channels.
- Payment gateway integration.
- Advanced trip planning features.
- More advanced reporting and analytics.
- Additional organization-level administration.
- Further performance and scalability improvements.

---

## 11. Requirements Traceability

Each requirement ID should be linked to its implementation and test case.

| Requirement Area   | ID Prefix | Main Validation                             |
| ------------------ | --------- | ------------------------------------------- |
| Authentication     | FR-AUTH   | Registration and login tests                |
| Groups             | FR-GRP    | Group and membership tests                  |
| Trips              | FR-TRIP   | Trip management tests                       |
| Location           | FR-LOC    | Location sharing tests                      |
| Images             | FR-IMG    | Upload and access tests                     |
| Messaging          | FR-SOC    | Realtime messaging tests                    |
| Expenses           | FR-EXP    | Calculation and settlement tests            |
| Calls              | FR-CALL   | Group calling tests                         |
| Events             | FR-EVT    | Event and RSVP tests                        |
| Notifications      | FR-NOT    | Notification delivery tests                 |
| Administration     | FR-ADM    | Rule configuration tests                    |
| Quality attributes | NFR       | Performance, security and reliability tests |

The development team shall maintain this traceability information as implementation progresses.

---

## 12. Requirement Status and Change Management

This document is the initial requirements baseline for TrekSync.

Requirements shall be updated when:

- A company requirement is clarified.
- A project decision changes.
- A new feature is approved.
- Testing identifies a requirement gap.
- The project scope changes.

Every significant change should be reviewed by the Project Lead and documented with its reason and impact.

---

## 13. Document Approval

| Responsibility | Name                   |
| -------------- | ---------------------- |
| Project Lead   | Vishnu V.              |
| Developer      | Vasanthanarayanan M.S. |
| Developer      | Manasa P.              |
| Developer      | Yashvanth P.M.         |
| Project Mentor | Satheesh               |

**End of Document**
