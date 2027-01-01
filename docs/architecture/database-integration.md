# Database Integration Architecture — MindfulStep AI

## 1. Overview
The Spring Boot backend (`4.1.3`) integrates with **MySQL (`8.0.46`)** using **Spring Data JPA**, **Hibernate ORM (`7.4.15.Final`)**, **HikariCP (`7.0.2`)**, **MySQL Connector/J (`26.10.0`)**, and **Flyway (`12.4.0`)**.

```mermaid
flowchart LR
    App["Spring Boot Backend (:8080)"] -->|"Runtime DML (mindfulstep_user)"| Pool["HikariCP (MindfulStepHikariPool)"]
    Pool -->|"JPA / Hibernate (validate, UTC)"| MySQL[("MySQL 8 mindfulstep_db (:3306)")]
    App -->|"Startup DDL (mindfulstep_migrator)"| Flyway["Flyway (classpath:db/migration)"]
    Flyway -->|"V1..Vn + flyway_schema_history"| MySQL
    Actuator["/actuator/health (show-details=never)"] -.->|"DataSourceHealthIndicator"| Pool
```

---

## 2. Core Integration Components

* **Datasource & HikariCP:** `MindfulStepHikariPool` manages runtime connections (`maximum-pool-size=10`, `minimum-idle=2`, `connection-timeout=30s`, `idle-timeout=10m`, `max-lifetime=30m`, `validation-timeout=5s`).
* **Hibernate & JPA:** Configured with `ddl-auto=validate`, `open-in-view=false`, and `hibernate.jdbc.time_zone=UTC`. Schema evolution is strictly owned by Flyway—never `create` or `update`.
* **Flyway Lifecycle:** Runs at startup in `dev` (and explicitly in `prod`) using `mindfulstep_migrator`, `default-schema=mindfulstep_db`, `validate-on-migrate=true`, `baseline-on-migrate=false`, `clean-disabled=true`, `out-of-order=false`.
* **Account Separation:**
  * `mindfulstep_user`: Application runtime DML (`SELECT, INSERT, UPDATE, DELETE` on `mindfulstep_db.*`).
  * `mindfulstep_migrator`: Flyway DDL/DML (`CREATE, ALTER, DROP, INDEX, REFERENCES` + DML on `mindfulstep_db.*`).
  * *Phase 2 Security Note:* Database-wide DML (`mindfulstep_db.*`) technically allows `mindfulstep_user` to modify `flyway_schema_history`; in Phase 2, once business tables are created, tighten runtime grants to business tables only and deny write access to `flyway_schema_history`.
* **Health Distinction:**
  * `GET /api/v1/health`: Application liveness (does not depend on DB).
  * `GET /actuator/health`: Overall readiness including `DataSourceHealthIndicator` when datasource is active (`show-details=never` keeps DB internals private).
* **Transaction Management:** Managed at future `@Service` boundaries (`@Transactional`), with sanitized error responses in `GlobalExceptionHandler` (`503` for connection/timeout failures, `409` for integrity violations, `500` for other persistence errors).
