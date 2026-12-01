# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **MindfulStep AI**, please report it responsibly to the project maintainers through the repository's private security advisory or direct maintainer channel rather than opening a public issue. Include:

* A clear description of the vulnerability and affected component (`frontend`, `backend`, `ai-service`, `browser-extension`, or `database`)
* Steps to reproduce or a minimal proof-of-concept
* Potential impact assessment

## Secret Management

* All credentials (MySQL passwords, JWT signing keys, Gemini API keys, service-to-service tokens) must be stored in environment variables or a secure secret manager—**never** hardcoded in source files or committed to Git.
* `.env` files, `*.pem`, `*.key`, and credential JSON files are excluded by `.gitignore`.

## Authentication & Authorization

* Authentication and authorization are centralized in the Spring Boot backend using **Spring Security** and **JWT**.
* Role-based access control (RBAC) separates standard user endpoints from administrative endpoints (`/admin`).
* The Chrome extension authenticates only against authorized backend endpoints using user-scoped tokens.

## Data Minimization & Consent-Based Monitoring

* **Explicit Consent Required:** The Chrome Manifest V3 extension must not collect or transmit browsing activity unless the user has explicitly opted in via consent management.
* **Domain-Level Aggregation:** Activity tracking focuses on domain-level durations and idle states rather than full URLs, query parameters, or page content.
* **User Control:** Users can pause tracking, revoke consent, or request data deletion.

## Dependency Security

* Keep Maven, npm, and pip dependencies updated to patched stable releases.
* Review dependency advisories before releasing new versions.

## Planned Security Testing

* Input validation and SQL injection prevention via parameterized JPA queries
* JWT expiration, signature, and RBAC enforcement tests
* CORS and CSRF/header hardening verification
* Extension permission minimization review (Manifest V3)
