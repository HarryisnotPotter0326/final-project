# Template Backend
Spring Boot 4.0.1 sample backend with PostgreSQL, Liquibase, JPA, Security, Redis (reactive), AMQP, Actuator, and OpenAPI UI.

## Requirements
- JDK 17+
- Docker & Docker Compose (recommended for DB)
- Maven Wrapper (`./mvnw`) included; no global Maven needed.

## Quick start (Docker Compose)
1) `docker compose up --build`  
   - Brings up Postgres (db `app` / user `app` / password `app`) and the backend on ports 8080 (app) and 8081 (actuator).
2) Open Swagger UI: http://localhost:8080/swagger-ui.html

## Local run (without Docker)
1) Start your own Postgres with the same credentials as above, or adjust `src/main/resources/application.yaml`.
2) Run the app: `./mvnw spring-boot:run`
   - Default profile uses `spring.jpa.hibernate.ddl-auto=create-drop`. Switch to migrations as below.

## Database migrations (Liquibase)
- Liquibase is off by default (`spring.liquibase.enabled=false` in `application.yaml`).
- Enable and apply changelog:
  - `SPRING_LIQUIBASE_ENABLED=true ./mvnw liquibase:update`
  - Main changelog location: `src/main/resources/db/changelog/` (latest: `20260129-2037-00-db-schema.xml`).

## Useful commands
- Run tests: `./mvnw test`
- Package jar: `./mvnw clean package`
- Rebuild docker image: `docker compose build backend`

## Notes
- Actuator is exposed on port 8081; metrics include Prometheus format.
- OpenAPI UI served by springdoc at `/swagger-ui.html`.
