# MindfulStep AI

**An AI-Powered Web-Based Digital Detox, Gamification, and Career Guidance System**

MindfulStep AI is a full-stack web platform supported by a Chrome Manifest V3 browser extension. It helps users reduce unproductive digital consumption, build focus habits through gamification, and follow personalized, AI-guided career learning roadmaps.

---

## Problem Statement

Students and knowledge workers frequently experience fragmented attention due to excessive, untracked browsing and social media consumption, while simultaneously struggling to translate their free time into structured career skill development. Existing screen-time tools only block sites without offering adaptive behavioral coaching or actionable career progression.

## Project Objectives

1. **Consent-First Digital Awareness:** Track domain-level browsing activity only with explicit user consent via a Chrome Manifest V3 extension.
2. **Adaptive Digital Detox:** Analyze behavioral patterns to recommend personalized focus limits, break schedules, and distraction nudges.
3. **Habit Gamification:** Reinforce productive routines with XP, streaks, focus challenges, and milestones.
4. **AI Career Guidance & Roadmaps:** Combine Scikit-learn behavioral/skill modeling with Gemini-powered career mentoring and structured learning roadmaps.
5. **Privacy & Security by Design:** Keep all AI/Gemini keys server-side, minimize collected data, and enforce JWT-based role authorization.

---

## Core Modules

| # | Module | Status |
| :--- | :--- | :--- |
| 1 | Landing Page | Planned |
| 2 | Authentication & User Onboarding | Planned |
| 3 | User Dashboard | Planned |
| 4 | Browser Activity Monitoring (Chrome MV3) | Implemented (Step 10 + Step 11 integration) |
| 5 | Adaptive Digital Detox | Planned |
| 6 | Gamification | Planned |
| 7 | AI Career Guidance | Planned |
| 8 | Personalized Learning Roadmaps | Planned |
| 9 | AI Chatbot | Planned |
| 10 | Focus Timer & Productivity Management | Planned |
| 11 | Analytics & Reports | Implemented (measured browser reporting plus separate manual entries) |
| 12 | Admin Dashboard | Planned |
| 13 | Privacy & Consent Management | Implemented (extension consent, pause, exclusions and deletion) |

---

## Finalized Technology Stack

* **Frontend:** React.js, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts
* **Backend:** Java 17+, Spring Boot, Maven, Spring Data JPA / Hibernate, Spring Security & JWT
* **Database & Migrations:** MySQL, Flyway (`backend/src/main/resources/db/migration/`)
* **AI/ML Service:** Python, FastAPI, Scikit-learn, Gemini API (server-side)
* **Browser Extension:** Chrome Manifest V3
* **Tooling & Testing:** Git & GitHub, Postman, VS Code, Eclipse

---

## High-Level System Architecture

MindfulStep AI uses a **monorepo** containing four primary runtime components:

1. **React Frontend (`frontend/`)** — Communicates exclusively with the Spring Boot backend via REST APIs.
2. **Spring Boot Modular Monolith (`backend/`)** — Owns authentication, authorization, business logic, MySQL persistence, and orchestrates calls to the AI service.
3. **Python FastAPI AI/ML Service (`ai-service/`)** — Provides authenticated health and metadata to Spring Boot and optional Gemini generation for Mochi. See the [Mochi setup](docs/api/mochi-gemini.md).
4. **Chrome Manifest V3 Extension (`browser-extension/`)** — Links to a MindfulStep account, synchronizes consent-based domain activity with Spring Boot, and displays database-backed usage reports. See the [Chrome installation guide](browser-extension/README.md) and [activity API](docs/api/browser-extension.md).

For full details and diagrams, see [System Architecture](docs/architecture/system-architecture.md) and [Architecture Decisions](docs/architecture/architecture-decisions.md).

---

## Repository Structure

```text
MindfulStep-AI/
├── frontend/             # React + TypeScript + Vite + Tailwind + shadcn/ui prototype
├── backend/              # Java Spring Boot modular monolith (to be scaffolded)
├── ai-service/           # Python FastAPI service
├── browser-extension/    # Chrome Manifest V3 extension
├── database/             # Administrative SQL scripts, seed data, and DB docs
│   ├── migrations/
│   └── seed/
├── docs/                 # Architecture, API, requirements, testing, security, deployment docs
│   ├── architecture/
│   ├── api/
│   ├── requirements/
│   ├── testing/
│   ├── security/
│   └── deployment/
├── scripts/              # Utility and automation scripts
├── infrastructure/       # Deployment and containerization configs
├── .github/workflows/    # CI/CD workflows
├── .gitignore
├── .gitattributes
├── .editorconfig
├── README.md
├── CONTRIBUTING.md
└── SECURITY.md
```

---

## Local Service Ports

| Component | Port |
| :--- | :--- |
| React Frontend (Vite) | `5173` |
| Spring Boot Backend | `8080` |
| Python FastAPI AI Service | `8000` |

The local diagnostics call FastAPI through Spring Boot. Configure both servers with the same `AI_SERVICE_API_KEY` and keep it out of the React environment. See the [AI integration guide](docs/api/ai-service-integration.md).
| MySQL Server | `3306` |

---

## Development Prerequisites

* **Java:** JDK 17 LTS (or JDK 21 LTS targeting Java 17)
* **Maven:** 3.9.x (or Maven Wrapper)
* **Node.js & npm:** Node 24 LTS & bundled npm
* **Python & pip:** Python 3.11+ / 3.12.x
* **Database:** MySQL Server 8.0+ & MySQL Workbench
* **Version Control:** Git 2.x
* **Browsers & Tools:** Google Chrome, Postman, VS Code / Eclipse

---

## Privacy & Security Principles

* **Explicit Consent First:** Browser activity tracking is disabled until the user explicitly grants consent.
* **Domain-Level Minimization:** Telemetry aggregates domain-level usage rather than full page contents.
* **Server-Side AI Keys:** Gemini API credentials never leave the server environment.
* **No Secrets in Git:** `.env` files, API keys, certificates, and raw user datasets are excluded via `.gitignore`.

---

## Database Configuration Overview

* **Database Engine:** MySQL (`8.0.46` local / `8.4 LTS` compatible)
* **Database Name:** `mindfulstep_db` (`utf8mb4` / `utf8mb4_unicode_ci`, InnoDB)
* **Local Host & Port:** `localhost:3306`
* **Least-Privilege Accounts:**
  * `mindfulstep_user` — Runtime DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE` on `mindfulstep_db.*`)
  * `mindfulstep_migrator` — Flyway DDL/DML (`CREATE`, `ALTER`, `DROP`, `INDEX`, `REFERENCES`, plus DML on `mindfulstep_db.*`)
* **Setup & Administration Guide:** [database/README.md](database/README.md)

---

## Backend Overview (`backend/`)

* **Framework:** Spring Boot `4.1.3` (Java 17 bytecode target, Maven Wrapper `3.10.2`)
* **Port:** `8080`
* **Profiles:** `dev` connects to MySQL and enables account registration and sign-in. `bootstrap` starts without MySQL and supports the demo.
* **Health Endpoints:**
  * `GET http://localhost:8080/api/v1/health`
  * `GET http://localhost:8080/actuator/health`
* **Startup command after configuring the MySQL environment variables:**
  ```powershell
  cd "D:\Mindful AI\MindfulStep-AI\backend"
  .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
  ```
  Use the `bootstrap` profile for demo mode. See the [backend setup](backend/README.md) for the required environment variables.
* **Documentation:** [backend/README.md](backend/README.md) | [docs/architecture/backend-architecture.md](docs/architecture/backend-architecture.md)

---

## Frontend Overview (`frontend/`)

* **Framework:** React `19.3.x`, TypeScript `5.9.x` (strict), Vite `8.4.x`
* **Port:** `5173` (`npm run preview` on `4173`)
* **Startup Command:**
  ```powershell
  cd "D:\Mindful AI\MindfulStep-AI\frontend"
  npm.cmd run dev
  ```
  Open [http://localhost:5173](http://localhost:5173). For real accounts, run the backend with the `dev` profile. The frontend defaults to `http://localhost:8080/api/v1` in development.
* **Documentation:** [frontend/README.md](frontend/README.md) | [docs/architecture/frontend-architecture.md](docs/architecture/frontend-architecture.md)

---

## Current Development Status

* **Phase 1, Steps 1–5:** Completed. MySQL, Flyway `V1`, and the Spring Boot `dev` profile were verified in Step 5.
* **Phase 1, Step 6:** The frontend foundation is committed as `aa91c0d`. Its TypeScript, lint, format, 22 tests, build, and local servers were verified.
* **Phase 1, Step 7:** The interactive frontend prototype includes cohort-based onboarding, wellness tools, scripted interventions, rewards, career roadmaps, and sample analytics. See the [design system](docs/architecture/design-system.md) and [Step 7 verification](docs/testing/design-system-verification.md).
* **Phase 1, Step 8:** Spring Boot exposes liveness and development readiness. React shows API connectivity in Dashboard Settings, with opt-in development diagnostics. See the [local startup and architecture guide](docs/architecture/frontend-backend-integration.md) and [verification checklist](docs/testing/integration-verification.md).
* **Deferred:** Authentication, browser monitoring, and external AI.
