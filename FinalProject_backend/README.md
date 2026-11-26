# Template Backend

Spring Boot 4.0.1 sample backend with PostgreSQL, Liquibase, JPA, Security, Redis (reactive), AMQP, Actuator, and OpenAPI UI.

## Requirements

- JDK 17+
- Docker & Docker Compose (recommended for DB)
- Maven Wrapper (`./mvnw`) included; no global Maven needed.

## Quick start (Docker Compose)

1. From `FinalProject_backend`, run `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d`. Stop any manually started backend first if it occupies ports 8080 or 8081.
   - Starts PostgreSQL (db `app` / user `app` / password `app`), Redis, and the backend on ports 8080 (app) and 8081 (actuator). This uses the local Compose database. Confirm your manually started backend uses the same database before switching.
   - Compose runs `./mvnw spring-boot:run` inside the backend container. Follow startup with `docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f backend`.
2. Open Swagger UI: http://localhost:8080/swagger-ui.html

## Local run (without Docker)

1. Start your own Postgres with the same credentials as above, or adjust `src/main/resources/application.yaml`.
2. Run the app: `./mvnw spring-boot:run`
   - The default configuration uses Liquibase and leaves Hibernate schema generation disabled.

## Database migrations (Liquibase)

- Liquibase runs at app startup using `src/main/resources/db/master.xml`.

## Useful commands

- Run tests: `./mvnw test`
- Package jar: `./mvnw clean package`
- Restart the development backend after editing its source: `docker compose -f docker-compose.yml -f docker-compose.dev.yml restart backend`

## Notes

- Actuator is exposed on port 8081; metrics include Prometheus format.
- OpenAPI UI served by springdoc at `/swagger-ui.html`.
