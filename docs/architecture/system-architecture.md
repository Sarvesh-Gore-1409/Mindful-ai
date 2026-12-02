# System Architecture — MindfulStep AI

## 1. Architecture Overview

MindfulStep AI is designed as a **monorepo** housing four loosely coupled runtime components backed by a relational MySQL database:

1. **Web Frontend (`frontend/`)** — React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts
2. **Backend Core (`backend/`)** — Java Spring Boot modular monolith (`com.mindfulstep.backend`)
3. **AI/ML Service (`ai-service/`)** — Python FastAPI, Scikit-learn, and server-side Gemini API integration
4. **Browser Extension (`browser-extension/`)** — Chrome Manifest V3 extension

The Step 8 foundation uses versioned JSON REST for live health checks from React to Spring Boot. The [live integration diagram and sequence](frontend-backend-integration.md) describe the current system. The following system diagram includes planned modules and authentication.

---

## 2. Mermaid System Architecture Diagram

```mermaid
flowchart LR
    User["User Browser (React + Vite :5173)"] -->|"REST + JWT"| Backend["Spring Boot Backend (:8080)"]
    Ext["Chrome Extension (Manifest V3)"] -->|"Consent-Gated REST + JWT"| Backend
    Backend -->|"JPA / Hibernate / Flyway"| DB[("MySQL Server :3306")]
    Backend -->|"Internal REST"| AI["Python FastAPI AI Service (:8000)"]
    AI -->|"Scikit-learn"| ML["ML Models & Pipelines"]
    AI -->|"Server-Side API Key"| Gemini["Gemini API"]
```

---

## 3. Component Responsibilities

* **React Frontend (`frontend/`):** Presentation layer, client routing, state management, Recharts visualizations, and user interaction. Communicates *only* with the Spring Boot backend.
* **Spring Boot Backend (`backend/`):** Modular monolith owning authentication/JWT, RBAC, business rules, Flyway schema migrations, MySQL persistence, and orchestration of AI/ML requests.
* **Python FastAPI AI Service (`ai-service/`):** Independent service for behavioral analysis, detox recommendations, Scikit-learn training/inference, career guidance, roadmap generation, and Gemini-powered chatbot responses.
* **Chrome Extension (`browser-extension/`):** Manifest V3 extension for consent-gated active-tab tracking, idle detection, and domain-level usage aggregation sent to authorized backend endpoints.
* **Database (`database/` + `backend/src/main/resources/db/migration/`):** Flyway migrations inside `backend/` are the authoritative schema source; `database/` holds administrative scripts, seed data, and documentation.

---

## 4. Monorepo & Modular Monolith Rationale

* **Monorepo:** Simplifies cross-component contract alignment, shared documentation, unified CI/CD, and atomic commits during early-to-mid development.
* **Modular Monolithic Backend:** Organizes Spring Boot by feature package (`auth`, `activity`, `detox`, `gamification`, `career`, `roadmap`, `chatbot`, `productivity`, `analytics`, `consent`, `admin`) without premature microservices network overhead.
* **Separate AI/ML Service:** Isolates Python's ML ecosystem (Scikit-learn, NumPy/Pandas) and Gemini API SDK from the JVM runtime, allowing independent scaling and deployment.

---

## 5. Target Component Folder Structures

### A. Frontend (`frontend/`)

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── ui/
│   │   ├── common/
│   │   └── layout/
│   ├── pages/
│   │   ├── landing/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   └── admin/
│   ├── features/
│   │   ├── onboarding/
│   │   ├── activity/
│   │   ├── detox/
│   │   ├── gamification/
│   │   ├── career/
│   │   ├── roadmap/
│   │   ├── chatbot/
│   │   ├── productivity/
│   │   ├── analytics/
│   │   └── consent/
│   ├── hooks/
│   ├── services/
│   ├── store/
│   ├── types/
│   ├── lib/
│   ├── utils/
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── tests/
├── package.json
├── vite.config.ts
└── .env.example
```

### B. Backend (`backend/`, Namespace: `com.mindfulstep.backend`)

```text
backend/
├── src/
│   ├── main/
│   │   ├── java/com/mindfulstep/backend/
│   │   │   ├── BackendApplication.java
│   │   │   ├── config/
│   │   │   ├── security/
│   │   │   ├── common/
│   │   │   ├── exception/
│   │   │   ├── auth/
│   │   │   ├── user/
│   │   │   ├── onboarding/
│   │   │   ├── activity/
│   │   │   ├── detox/
│   │   │   ├── gamification/
│   │   │   ├── career/
│   │   │   ├── roadmap/
│   │   │   ├── chatbot/
│   │   │   ├── productivity/
│   │   │   ├── analytics/
│   │   │   ├── consent/
│   │   │   ├── admin/
│   │   │   └── integration/
│   │   └── resources/
│   │       ├── application.properties
│   │       └── db/migration/
│   └── test/
├── pom.xml
├── mvnw
└── mvnw.cmd
```

Each feature module may contain Controller, Service, Repository, Entity, DTO, Mapper, Validation, and feature-specific exceptions.

### C. AI/ML Service (`ai-service/`)

```text
ai-service/
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── config.py
│   ├── routers/
│   ├── schemas/
│   ├── services/
│   │   ├── behavioral_analysis/
│   │   ├── detox_recommendation/
│   │   ├── career_guidance/
│   │   ├── roadmap_generation/
│   │   └── chatbot/
│   ├── ml/
│   │   ├── preprocessing/
│   │   ├── training/
│   │   ├── prediction/
│   │   └── evaluation/
│   └── utils/
├── models/
├── datasets/
├── tests/
├── requirements.txt
└── .env.example
```

### D. Browser Extension (`browser-extension/`)

```text
browser-extension/
├── manifest.json
├── background/
│   └── service-worker.js
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── options/
├── services/
│   ├── api.js
│   ├── activity-tracker.js
│   └── storage.js
├── utils/
├── assets/
│   └── icons/
└── tests/
```

---

## 6. Trust Boundaries & High-Level Data Flow

1. **Browser / Extension Boundary:** Untrusted client input; all requests to `:8080` must carry valid JWTs and pass Spring Security + Bean Validation. Extension telemetry is gated by explicit user consent.
2. **Backend -> AI Service Boundary:** Internal service-to-service REST calls (`:8080` -> `:8000`). The frontend and extension never call `ai-service` or Gemini directly.
3. **Database Boundary:** Only the Spring Boot backend connects to MySQL (`:3306`).
4. **External AI Boundary:** Only `ai-service` holds the Gemini API key and communicates with Google's Gemini API.

---

## 7. Architectural Limitations & Future Scalability

* **Current Limitations:** Single MySQL instance; synchronous REST between Spring Boot and FastAPI; local filesystem model artifacts during initial development.
* **Future Scalability:**
  * Feature modules in `backend/` can be extracted into standalone services if traffic demands it.
  * `ai-service` can scale horizontally behind a load balancer or offload heavy training jobs to async workers.
  * Read replicas or Redis caching can be added for analytics and gamification leaderboards.
