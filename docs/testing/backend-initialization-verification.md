# Backend Initialization Verification Report — Phase 1, Step 4

**Date:** 2026-12-01
**Spring Boot Version:** `4.1.3`
**Java Target / Runtime:** Target `17` (`maven.compiler.release=17`), Runtime `21.0.11 LTS`
**Maven Wrapper:** `Apache Maven 3.10.2`
**Active Profiles Tested:** `test` (Surefire), `bootstrap` (packaged JAR on port `8080`)

---

## 1. Automated Test Results (`.\mvnw.cmd clean verify`)

| Test Suite | Tests Run | Failures | Errors | Skipped | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `BackendApplicationTests` | 1 | 0 | 0 | 0 | **PASS** |
| `HealthControllerTest` | 8 | 0 | 0 | 0 | **PASS** |
| **Total** | **9** | **0** | **0** | **0** | **PASS** |

* **Build Artifact:** `backend/target/backend-0.1.0-SNAPSHOT.jar` (`BUILD SUCCESS` in `53.477 s`)

---

## 2. Live Packaged JAR Verification (`--spring.profiles.active=bootstrap`)

| # | Check | Expected | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `GET /api/v1/health` | `200` + `status=UP` | `HTTP/1.1 200`, `success:true`, `status:"UP"` | **PASS** |
| 2 | `GET /actuator/health` | `200` + `status=UP` | `HTTP/1.1 200`, `{"groups":["liveness","readiness"],"status":"UP"}` | **PASS** |
| 3 | `GET /api/v1/private` | `403` | `HTTP/1.1 403` | **PASS** |
| 4 | Approved CORS (`http://localhost:5173`) | `200` + `Access-Control-Allow-Origin` | `HTTP/1.1 200`, `Access-Control-Allow-Origin: http://localhost:5173` | **PASS** |
| 5 | Unapproved CORS (`https://untrusted.example`) | `403` | `HTTP/1.1 403`, `Invalid CORS request` | **PASS** |
| 6 | CORS Preflight (`OPTIONS`) | `200` + CORS headers | `HTTP/1.1 200`, `Access-Control-Allow-Origin: http://localhost:5173`, `GET,OPTIONS` | **PASS** |
| 7 | `GET /actuator/env` | `403` / inaccessible | `HTTP/1.1 403` | **PASS** |

> **Note:** Database connectivity (`dev` profile / MySQL / Flyway) is **DEFERRED** to Phase 1, Step 5.
