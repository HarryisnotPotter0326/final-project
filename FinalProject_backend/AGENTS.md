Project overview (backend)

CodeGraph MCP usage
- This repository is indexed by CodeGraph (`.codegraph/` exists at repo root); when locating backend code, understanding call paths, checking symbol definitions, or estimating blast radius, use the `codegraph_explore` MCP tool before falling back to `rg`, `find`, or manual file reads.
- Query by concrete symbols, files, or flows, for example `StudentService dept scope`, `TemplateController TemplateService schedule`, or `src/main/java/...`.
- If the MCP tool is unavailable, use the shell fallback `codegraph explore "<question or symbols>"`.

Layout
- src/main/java/com/neo_morpheus/template_backend/app: feature modules (Dept, User, Role, Group, Permission)
- src/main/java/com/neo_morpheus/template_backend/common: cross-cutting (ApiResponse, BaseEntity, GlobalExceptionHandler, RequestLoggingFilter)
- src/main/java/com/neo_morpheus/template_backend/config: infra config (JpaConfig, AuditorProvider, SecurityConfig)
- src/main/resources/db/changelogs: Liquibase schemas

ApiResponse contract
- Type: ApiResponse<T> with fields code (Integer, nullable), status (boolean), message (String), data (T), timestamp (epoch millis)
- Success: ApiResponse.success(data) -> status=true, code=null (not serialized), message="SUCCESS"
- Error: ApiResponse.error(...) -> status=false, code set to ErrorCode code, message set, data=null

Error handling flow
- RequestLoggingFilter logs request in/out and logs level by HTTP status (>=500 error, >=400 warn)
- GlobalExceptionHandler maps exceptions to ApiResponse errors and HTTP status:
  - BusinessException -> uses embedded ErrorCode
  - MethodArgumentNotValidException -> INVALID_PARAMETER with field details
  - ConstraintViolationException -> INVALID_PARAMETER
  - HttpMessageNotReadableException -> INVALID_PARAMETER
  - AccessDeniedException -> FORBIDDEN
  - HttpRequestMethodNotSupportedException -> INVALID_PARAMETER
  - NoHandlerFoundException / NoResourceFoundException / EntityNotFoundException -> RESOURCE_NOT_FOUND
  - DataIntegrityViolationException -> DATABASE_ERROR
  - Exception -> INTERNAL_ERROR

Auditing and BaseEntity
- BaseEntity provides created_at/created_by/updated_at/updated_by, soft delete, and SQL restriction
- AuditorProvider supplies current user id from SecurityContextUtil
- created_by/updated_by are NOT NULL in schema; requests must have a valid user id or provide a default in AuditorProvider

Dept module structure
- Entity: app/Dept/Domain/Dept.java extends BaseEntity; status is Postgres enum with @JdbcTypeCode(SqlTypes.NAMED_ENUM)
- DTOs: DeptCreateModal, DeptUpdateModal, DeptViewModal (records)
- Mapper: app/Dept/Domain/Mapper/DeptMapper.java (MapStruct)
  - componentModel="spring"
  - nullValuePropertyMappingStrategy=IGNORE (nulls do not overwrite)
  - unmappedTargetPolicy=IGNORE
  - Methods: toEntity(create), updateEntity(update, @MappingTarget), toViewModal(entity)
- Repository: DeptRepository extends JpaRepository<Dept, UUID>
- Service: DeptService
  - create/update use mapper to convert DTO <-> entity
  - create sets UUID before save
  - error handling in create/update:
    - DataIntegrityViolationException -> rethrow new DataIntegrityViolationException with message
    - ConstraintViolationException -> rethrow new ConstraintViolationException with message and violations
    - other Exception -> rethrow RuntimeException with message
  - get/list/update/delete use repository + mapper; findOrThrow throws EntityNotFoundException
- Controller: DeptController
  - /api/depts endpoints for CRUD
  - wraps responses with ApiResponse.success(...)

Build notes
- MapStruct dependencies in pom.xml; annotation processing includes mapstruct-processor

Post-change verification policy
- After adding or changing backend functionality, run the application locally with `./mvnw spring-boot:run` and keep it running long enough to test the affected HTTP paths.
- Call the new or changed API endpoints directly and verify successful responses, validation errors, permission/scope behavior, and any nearby APIs that may be impacted by the change.
- For file/export endpoints, verify that the response downloads a non-empty file with the expected content type and that the generated file can be opened.
- Treat `./mvnw test` as necessary but not sufficient when API behavior is affected; runtime API testing is required unless a concrete environment blocker prevents startup or authenticated calls.

CRUD implementation standard (new master data modules)
- Module folder convention under `app/<Module>`:
  - `Domain/<Entity>.java` extends `BaseEntity` with columns aligned to Liquibase schema
  - `Domain/Dto/<Module>CreateModal`, `<Module>UpdateModal`, `<Module>ViewModal` (records)
  - `Domain/Mapper/<Module>Mapper` with:
    - `componentModel = "spring"`
    - `nullValuePropertyMappingStrategy = IGNORE`
    - `unmappedTargetPolicy = IGNORE`
    - methods: `toEntity(create)`, `updateEntity(update, @MappingTarget)`, `toViewModal(entity)`
  - `<Module>Repository` extends `JpaRepository<..., UUID>` + `JpaSpecificationExecutor<...>`
  - `<Module>Service`:
    - Service input/output must use DTO only (controller never passes entity)
    - `create` uses `UuidRetryExecutor` to assign UUID
    - `create`/`update` standard exception wrapping:
      - `DataIntegrityViolationException` with business-friendly message
      - `ConstraintViolationException` with business-friendly message + violations
      - other `Exception` -> `RuntimeException` with business-friendly message
    - `get/list/update/delete` via repository + mapper, with `findOrThrow` -> `EntityNotFoundException`
    - `listSelections()` returns `List<SelectionView>` for dropdowns
  - `<Module>Controller`:
    - REST path `/api/<resource-plural>`
    - input DTO only (`@Valid @RequestBody`)
    - wrap all responses in `ApiResponse.success(...)`
    - pagination defaults (`page=0,size=10,sortBy=createdAt,direction=ASC`)

Redis cache policy (common / frequently-read data)
- Common master-like data should default to Redis-backed Spring Cache unless there is a clear reason not to cache.
- Current common frequently-read modules include `Subject`, `TeacherLevel`, `NumbersOfWeek`, `TeachingMethod`, `Grade`, and other similar selection / lookup data.
- When adding a new frequently-read module, prefer extending the cache convention in `AGENTS.md` first, then implement it consistently instead of introducing one-off cache patterns.
- Preferred implementation pattern:
  - Define cache names in `common/CacheNames`
  - Register cache names in `config/RedisCacheConfig`
  - Cache `get(id)` with `@Cacheable`
  - Cache `listSelections()` with `@Cacheable`
  - If the module has an ordered/common lookup list used by internal business flows, cache that list as well
  - On `create` / `update` / `delete`, evict or refresh all affected cache entries with `@Caching`, `@CacheEvict`, `@CachePut`
- Service-layer rule:
  - Other services should prefer calling the cached service API instead of directly querying the repository when the data is common lookup/master data, to reduce repeated DB hits and keep cache behavior centralized.
- Scope rule:
  - Use Redis cache for stable, reusable read models such as id lookup, name map, selections, ordered lists, combinations, or value maps.
  - Do not cache highly dynamic list queries with ad hoc filters/pagination by default unless there is an explicit requirement and invalidation strategy.

Dept-scoped module policy (apply when business data belongs to a dept, reference: StudentService)
- If a module's data is owned by `dept`, apply dept scope at both controller and service layers; do not rely on controller annotation alone.
- Controller rules:
  - Endpoints must add `@DeptRequire` so `DeptScopeAspect` can populate `DeptScopeContext`.
  - Continue to pair `@DeptRequire` with the module permission annotations.
- Entity / DTO rules:
  - Entity should persist `deptId` when the table is dept-owned.
  - Create/Update DTOs should expose `deptId` when callers may choose the dept; if omitted, service may resolve a module-specific default.
- Repository rules:
  - Extend `JpaSpecificationExecutor<...>` for scoped list queries.
  - Add scope-aware methods such as `findByIdAndDeptIdIn(...)`.
  - `listSelections()` for dept-owned data should query by manageable dept ids, for example `findSelectionsByDeptIds(...)`.
- Service rules:
  - Read manageable dept ids from `DeptScopeContext.getDeptIds()` and fail fast when empty.
  - Resolve current user's manageable scope through `@DeptRequire` + `DeptScopeAspect`; scope includes assigned depts and descendant depts from `DeptClosure`.
  - `create` must validate requested `deptId` is both existing and within manageable scope; if request omits `deptId`, service may assign a module-specific default dept and still validate it is in scope.
  - `get` / `update` / `delete` must load data inside dept scope, for example via `findByIdAndDeptIdIn(...)`; cross-dept access should throw `SecurityException`, not silently fall back to unrestricted lookup.
  - `list` must always restrict results to manageable dept ids; when API accepts `deptId` filter, only allow values inside manageable scope, otherwise throw `SecurityException`.
  - `update` must validate any changed `deptId` stays within manageable scope.
  - Keep the standard exception wrapping for `create` / `update`; allow `EntityNotFoundException` and `SecurityException` to surface for handler processing.
- Implementation note:
  - Follow `app/Student/StudentService.java` as the concrete reference implementation for dept defaulting, scoped CRUD, scoped selections, and dept-filter validation.

Template API runtime test notes
- Route: `/api/template`
- Auth: all routes require `Authorization: Bearer <jwt>` and matching `TEMPLATE:*` permissions.
- Dept scope:
  - `TemplateController` is annotated with `@DeptRequire`; reads and writes are restricted to `DeptScopeContext` manageable dept ids.
  - Create/update request bodies do not accept `deptId`; callers should not send it.
  - `TemplateService` assigns new templates to the backend default dept `fd06e7b1-cdd9-41b7-98de-3fbab7bee6ac` when it is manageable; otherwise, a role assigned to exactly one dept creates the template in that directly assigned dept. Roles directly assigned to multiple non-default depts must switch to a single-dept role before creating.
  - Updating a template keeps its existing `deptId`; the API does not allow moving a template between depts.
  - `template.dept_id` exists by migration `20260613-0000-00-add-dept-to-template-and-course.xml`; `course.dept_id` was added in the same migration and may derive from the linked template.
- Date format:
  - `startDate` and `endDate` are full ISO dates (`yyyy-MM-dd`), for example `2026-11-21`.
  - Template date ranges are concrete calendar ranges and may span across years.
- Business rule:
  - Template date ranges cannot overlap within the same `deptId`.
  - The same date range may be valid for a different manageable dept.
  - Overlap validation must report enough scheduling context for the caller to correct the request: requested range, current templates in that same dept, and current-year uncovered ranges.
- CRUD examples:
  - Create:
    ```bash
    curl -sS -X POST 'http://127.0.0.1:8080/api/template' \
      -H 'Content-Type: application/json' \
      -H 'Authorization: Bearer <jwt>' \
      -d '{"name":"Codex API Test Template","startDate":"2026-11-21","endDate":"2026-11-22","comment":"created by API test"}'
    ```
  - List:
    ```bash
    curl -sS -G 'http://127.0.0.1:8080/api/template' \
      --data-urlencode 'name=Codex API Test Template' \
      --data-urlencode 'page=0' \
      --data-urlencode 'size=10' \
      -H 'Authorization: Bearer <jwt>'
    ```
  - Get:
    ```bash
    curl -sS 'http://127.0.0.1:8080/api/template/<template-id>' \
      -H 'Authorization: Bearer <jwt>'
    ```
  - Get full weekly course schedule by template id:
    ```bash
    curl -sS 'http://127.0.0.1:8080/api/template/<template-id>/schedule' \
      -H 'Authorization: Bearer <jwt>'
    ```
    Response uses the same `CourseScheduleViewModal` shape as `GET /api/course/schedule`.
    Because a template is weekly and not tied to concrete calendar dates, each `courses[].date` is `null` and `courses[].week` is `1` through `7`.
    In this response, `courses[].course.<time-slot>.<ps1|ps2|others>[].course_id` is the template `curriculum.id`, and `courses[].tutors[].tutor_id` is the template `tutor_curriculum.id`.
  - Update:
    ```bash
    curl -sS -X PUT 'http://127.0.0.1:8080/api/template/<template-id>' \
      -H 'Content-Type: application/json' \
      -H 'Authorization: Bearer <jwt>' \
      -d '{"name":"Codex API Test Template Updated","startDate":"2026-11-23","endDate":"2026-11-24","comment":"updated by API test"}'
    ```
  - Delete:
    ```bash
    curl -sS -X DELETE 'http://127.0.0.1:8080/api/template/<template-id>' \
      -H 'Authorization: Bearer <jwt>'
    ```
- Legacy verification from 2026-06-18 (before the 2026-07-16 full-date migration):
  - Template dates used the former `MM-dd` format; current requests must use `yyyy-MM-dd`.
  - `GET /api/template/{id}`, filtered `GET /api/template`, `PUT /api/template/{id}`, and `DELETE /api/template/{id}` returned `200 SUCCESS`.
  - `GET /api/template/f7512082-996b-41f9-a4cd-4d338d7be5e5/schedule` returned `200 SUCCESS` with 7 weekly schedule rows, tutor rows, and course rows grouped into the same time-slot/program map as `/api/course/schedule`.
  - Overlapping dates return `400 INVALID_PARAMETER` with scheduling context in the message.
  - Re-verified with a fresh JWT on 2026-06-18: create returned `200 SUCCESS`, overlap returned the detailed `400 INVALID_PARAMETER`, and the created test template was deleted.

Validation rules (unified)
- Prefer reusable annotations in `common/Annotation/Validation` for regex consistency.
- Current common annotations include:
  - `@ValidEntityName`: required name, max 255, regex-limited characters
  - `@ValidComment`: optional comment, max 1000, regex-limited characters
  - Phone fields (`phone`, `phoneNumber`, including nested JSON DTO fields) should use `@ValidPhoneNumber`
  - Existing domain-specific validators (`@ValidNationId`, `@ValidPhoneNumber`, `@ValidBankAccount`)

Teacher level migration policy
- `domain.TeacherLevel` enum is deprecated and removed.
- Teacher now stores `teacher_level_id (uuid)` and references `teacher_level(id)` (DB FK).
- Teacher DTO/Service/Entity should use `teacherLevelId` and validate existence through `TeacherLevelRepository`.

Permission policy
- `系統管理員` group must always have all system permissions.
- When adding a new module/API permission set, add Liquibase records to:
  - create module permissions in `permission`
  - bind all new permissions to `系統管理員` in `group_permission`

Naming / typo handling policy
- If the user request contains a typo or naming mismatch, prefer the existing project naming and routing conventions first.
- If the intended target is still ambiguous after checking the codebase, ask the user before implementing.

Commit message policy
- Commit messages must follow the format `type(scope): adjustment`.
- Use a conventional commit `type`, such as `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, or `style`.
- Keep `scope` concise and aligned with the affected module or area, for example `course`, `attendance`, `schedule`, or `docs`.
- Keep the summary after the colon short and action-oriented.
