# TrekSync – Security Threat Model

## 1. Introduction

This document identifies potential security threats to TrekSync and defines the security measures required to reduce associated risks.

TrekSync handles personal information, group membership, private images, expenses, location information and audio/video communication. Protecting this information is essential to maintaining user privacy and application reliability.

The threat model will guide security decisions throughout development and testing.

## 2. Security Objectives

The main security objectives are:

- Protect user accounts and personal information.
- Prevent unauthorized access to groups and trips.
- Restrict images and shared content to authorized group members.
- Protect live location and one-time location pins.
- Secure financial and expense-related information.
- Protect audio/video calls from unauthorized participants.
- Secure communication between microservices.
- Prevent unauthorized administrative operations.
- Maintain data integrity and service availability.

## 3. System Components and Trust Boundaries

The TrekSync architecture contains the following major components:

1. React User Application.
2. React Admin Portal.
3. Apache APISIX API Gateway.
4. User Service.
5. Group Service.
6. Trip Service.
7. Social Service.
8. Location Service.
9. Notification Service.
10. MongoDB.
11. Valkey.
12. RabbitMQ.
13. Object Storage.
14. External communication infrastructure for audio/video calls.

### Trust Boundaries

| Boundary                      | Security Concern                                 |
| ----------------------------- | ------------------------------------------------ |
| User Browser to API Gateway   | Untrusted requests and unauthorized access       |
| Admin Portal to API Gateway   | Privileged operations                            |
| API Gateway to Microservices  | Authentication and secure internal communication |
| Microservices to Database     | Data access and integrity                        |
| Microservices to RabbitMQ     | Event authenticity and access control            |
| Application to Object Storage | Unauthorized file access                         |
| Users to Group Calls          | Unauthorized call participation                  |

All incoming requests should be treated as untrusted until validated and authorized.

## 4. Potential Threats and Mitigations

### 4.1 Account Takeover

**Threat:**

An attacker may gain access to another user's account through stolen credentials, weak passwords or OTP abuse.

**Potential Impact:**

- Unauthorized account access.
- Exposure of personal information.
- Unauthorized group participation.
- Misuse of user features.

**Mitigation:**

- Secure password hashing.
- OTP verification.
- Rate limiting on login and OTP endpoints.
- OTP expiration and single-use enforcement.
- Protection against repeated OTP requests.
- Secure session or token management.
- Account recovery safeguards.

### 4.2 Unauthorized Group Access

**Threat:**

A user may attempt to access a private group without an invitation or valid membership.

**Potential Impact:**

- Exposure of group information.
- Unauthorized access to members.
- Access to private images and expenses.

**Mitigation:**

- Enforce group membership checks on the server.
- Validate invitations and joining requests.
- Apply role-based permissions.
- Verify membership before returning group resources.
- Revoke access after removal or leaving.

### 4.3 Broken Access Control

**Threat:**

A user may modify an identifier in an API request to access another user's resources.

For example, changing a group ID or expense ID in a request may expose information belonging to another group.

**Potential Impact:**

- Unauthorized data access.
- Unauthorized modification or deletion.
- Privacy violations.

**Mitigation:**

- Verify ownership and membership on every protected operation.
- Never rely only on frontend restrictions.
- Apply authorization checks inside the responsible backend service.
- Test for insecure direct object references (IDOR).
- Restrict administrative endpoints to authorized administrators.

### 4.4 Image and File Access Threats

**Threat:**

An unauthorized user may attempt to access images shared within a private group.

Malicious files may also be uploaded to exploit the application or its users.

**Potential Impact:**

- Exposure of private photographs.
- Malware distribution.
- Unauthorized downloads.
- Excessive storage consumption.

**Mitigation:**

- Verify group membership before granting access.
- Use private object storage.
- Generate short-lived access URLs where appropriate.
- Validate file types and file sizes on the server.
- Use safe file naming and storage keys.
- Prevent executable file uploads.
- Apply upload rate limits and storage quotas.
- Revoke access when membership ends.

### 4.5 Location Privacy Threats

**Threat:**

An attacker may try to access another user's live location or one-time location pin without permission.

**Potential Impact:**

- Exposure of sensitive location information.
- Unauthorized tracking.
- Personal safety and privacy risks.

**Mitigation:**

- Allow location sharing only with authorized group members.
- Require explicit user action to start sharing.
- Enforce sharing duration and expiration.
- Allow users to stop sharing at any time.
- Restrict one-time pins to authorized recipients.
- Do not expose location information through public APIs.
- Avoid unnecessary location retention.
- Protect location data in transit and at rest.

### 4.6 Expense and Settlement Manipulation

**Threat:**

A user may attempt to modify expense amounts, payment status or settlement confirmation without authorization.

**Potential Impact:**

- Incorrect expense records.
- False settlement confirmation.
- Financial disputes between group members.

**Mitigation:**

- Validate expense ownership and permissions.
- Perform calculations on the server.
- Maintain an audit history of important expense changes.
- Restrict settlement confirmation to the intended receiver.
- Prevent unauthorized changes to confirmed records.
- Validate all monetary inputs.

Payments are handled outside the application in the initial release. TrekSync records payment status and confirmation; it does not directly process bank transactions.

### 4.7 Unauthorized Group Call Access

**Threat:**

An unauthorized user may attempt to join a private group call.

**Potential Impact:**

- Unwanted participants.
- Exposure of private conversations.
- Disruption of group communication.

**Mitigation:**

- Verify group membership before granting call access.
- Use authenticated call-room access.
- Generate short-lived call access tokens.
- Validate permissions during call joining.
- Support participant removal and call termination by authorized users.
- Protect signalling communication.

### 4.8 API Abuse and Denial of Service

**Threat:**

Attackers may send excessive requests to overload application services.

**Potential Impact:**

- Slow API responses.
- Service unavailability.
- Increased infrastructure consumption.

**Mitigation:**

- Configure rate limiting through Apache APISIX.
- Validate request sizes.
- Apply request timeouts.
- Limit expensive operations.
- Monitor unusual traffic patterns.
- Protect authentication and OTP endpoints with stricter limits.
- Use resource limits for containers and services.

### 4.9 Injection Attacks

**Threat:**

An attacker may submit malicious input to manipulate database queries or application behavior.

**Potential Impact:**

- Unauthorized data access.
- Data modification.
- Application errors or compromise.

**Mitigation:**

- Validate and sanitize inputs.
- Use safe database query construction.
- Avoid unsafe dynamic query execution.
- Validate request schemas.
- Handle errors without exposing internal details.

### 4.10 Microservice Communication Attacks

**Threat:**

An attacker may attempt to intercept or impersonate communication between internal services.

**Potential Impact:**

- Exposure of internal data.
- Unauthorized service requests.
- Manipulation of exchanged information.

**Mitigation:**

- Use TLS for communication.
- Use mutual TLS (mTLS) for internal service authentication where configured.
- Apply service-level authorization.
- Restrict internal network access.
- Secure RabbitMQ connections and credentials.
- Validate incoming events.

### 4.11 Administrative Privilege Abuse

**Threat:**

An unauthorized person may access the admin portal or misuse administrative permissions.

**Potential Impact:**

- Unauthorized user management.
- Modification of platform rules.
- Exposure of sensitive information.
- Disruption of platform operations.

**Mitigation:**

- Use separate administrative roles and permissions.
- Enforce server-side authorization.
- Apply stronger authentication for administrators.
- Restrict sensitive operations.
- Record administrative actions in audit logs.
- Protect administrative credentials and sessions.

### 4.12 Secrets and Configuration Exposure

**Threat:**

Passwords, API keys, database credentials or tokens may accidentally be exposed through source code or logs.

**Potential Impact:**

- Unauthorized infrastructure access.
- Data exposure.
- Service compromise.

**Mitigation:**

- Store secrets in environment variables or an appropriate secrets-management solution.
- Never commit `.env` files or credentials.
- Maintain an example environment file without real secrets.
- Rotate exposed credentials immediately.
- Avoid logging passwords, tokens, OTPs or private data.
- Restrict access to configuration and deployment files.

## 5. Authentication and Authorization Strategy

### Authentication

Authentication verifies the identity of a user.

TrekSync will use:

- Phone number verification through OTP.
- Secure password handling where passwords are used.
- Secure session or token-based authentication.
- Expiration and revocation mechanisms.

### Authorization

Authorization determines what an authenticated user is allowed to access.

Authorization must be enforced by backend services.

Examples:

| User Role     | Allowed Operations                                           |
| ------------- | ------------------------------------------------------------ |
| Group Owner   | Manage group settings and members                            |
| Group Member  | Access permitted group features                              |
| Non-Member    | Access only public information and permitted joining options |
| Administrator | Perform authorized platform management operations            |

Frontend visibility alone must never be considered sufficient authorization.

## 6. Data Protection

Sensitive information should be protected throughout its lifecycle.

| Data                  | Protection                                      |
| --------------------- | ----------------------------------------------- |
| Passwords             | Secure password hashing                         |
| OTPs                  | Short expiration and single-use enforcement     |
| Authentication Tokens | Secure storage and expiration                   |
| Personal Information  | Access control and encryption where appropriate |
| Location Data         | Restricted access and limited retention         |
| Group Images          | Private object storage and authorized access    |
| Expense Records       | Authorization and audit history                 |
| Service Credentials   | Secure secrets management                       |

TLS should protect data in transit.

Encryption at rest should be applied to databases, backups and object storage according to the deployment environment and sensitivity of the data.

## 7. Security Logging and Monitoring

Security-related activities should be recorded to support investigation and monitoring.

Important events include:

- Failed login attempts.
- OTP verification failures.
- Repeated unauthorized requests.
- Group membership changes.
- Administrative actions.
- Location-sharing start and stop events.
- Suspicious file uploads.
- Repeated API rate-limit violations.
- Service authentication failures.

Logs must not contain passwords, authentication tokens, OTP values or unnecessary sensitive location information.

## 8. Security Testing Plan

The following checks should be performed during development and before submission.

| Test                                         | Expected Result         |
| -------------------------------------------- | ----------------------- |
| Access private group without membership      | Access denied           |
| Access another user's expense                | Access denied           |
| Access group images without permission       | Access denied           |
| Use expired OTP                              | Verification rejected   |
| Reuse an already-used OTP                    | Verification rejected   |
| Submit invalid API input                     | Request rejected safely |
| Exceed configured rate limit                 | Request restricted      |
| Access admin endpoint as normal user         | Access denied           |
| Join a call without authorization            | Access denied           |
| Access location after sharing expires        | Access denied           |
| Attempt unauthorized settlement confirmation | Request rejected        |

Security test results should be recorded, and identified vulnerabilities should be resolved or documented.

## 9. Security Responsibilities

| Role         | Responsibility                                       |
| ------------ | ---------------------------------------------------- |
| Project Lead | Coordinate security requirements and review findings |
| Developers   | Implement secure coding and authorization checks     |
| Reviewers    | Review changes for security issues                   |
| Team Members | Perform security tests and report vulnerabilities    |
| Mentor       | Provide guidance on security decisions               |

All developers share responsibility for protecting application data.

## 10. Incident Response

If a security issue is discovered:

1. Report it to the Project Lead immediately.
2. Identify the affected component.
3. Assess the possible impact.
4. Restrict or disable the affected functionality if necessary.
5. Fix the vulnerability.
6. Rotate exposed credentials where required.
7. Test the correction.
8. Record the incident and resolution.

Security issues should not be ignored or left undocumented.

## 11. Security Limitations and Future Improvements

The following improvements may be considered as the application evolves:

- Automated dependency vulnerability scanning.
- Centralized secrets management.
- Advanced anomaly detection.
- Automated security testing in CI/CD.
- Periodic penetration testing.
- Security audit dashboards.
- Formal data retention and deletion policies.
- Independent security assessment before production deployment.

## 12. Conclusion

Security is a shared responsibility across all TrekSync components.

Authentication, authorization, secure communication, privacy protection, input validation and continuous testing must be considered throughout development.

This threat model provides an initial security baseline. It should be reviewed and updated whenever architecture, features or data flows change.
