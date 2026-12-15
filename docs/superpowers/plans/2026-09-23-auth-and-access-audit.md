# Authentication and Access Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make authentication, permission checks, and department scoping fail closed and remain correct across token refresh, role changes, and concurrent requests.

**Architecture:** Spring Security remains the enforcement boundary. Angular guards and access configuration provide navigation and UX only; backend aspects and scoped service queries enforce permissions and department ownership. Tests pin the security context lifecycle before production changes.

**Tech Stack:** Angular 21, RxJS 7, Vitest 4, Spring Boot, Spring Security, JUnit 5, Mockito

**Spec:** `docs/superpowers/specs/2026-09-23-security-and-logic-audit-design.md`

## Global Constraints

- Do not modify scheduling, salary-raise, tuition, bill, or fee calculation formulas.
- Never weaken backend authorization to match frontend visibility.
- Preserve the existing `ApiResponse` contract and successful API behavior.
- Do not log tokens, passwords, personal data, or complete permission objects.
- Preserve unrelated user changes.

## Review Focus

- Simultaneous 401 responses must trigger one refresh request and retry every waiting request with the same new token.
- A failed refresh must clear credentials once and terminate waiting requests without a refresh loop.
- A token or current-role change must invalidate frontend access configuration before another page is authorized.
- Missing role or empty department scope must deny access rather than query unrestricted data.
- A department-owned record requested by ID outside the active scope must be rejected even when the caller has the module permission.

---

### Task 1: Establish the security baseline and endpoint matrix

**Files:**
- Create: `docs/security/endpoint-access-matrix.md`
- Create: `scripts/audit-controller-access.sh`
- Test: `scripts/audit-controller-access.sh`

**Interfaces:**
- Consumes: controller mappings, `@RequirePermission`, `@DeptRequire`, Angular routes, and API endpoint declarations.
- Produces: a reproducible controller inventory and a reviewed matrix used by Tasks 4 and 5.

- [ ] **Step 1: Add the inventory script**

```bash
#!/usr/bin/env bash
set -euo pipefail
rg -n '@(Get|Post|Put|Patch|Delete)Mapping|@RequirePermission|@DeptRequire' \
  FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app \
  -g '*Controller.java'
```

- [ ] **Step 2: Run the script and record every endpoint**

Run: `bash scripts/audit-controller-access.sh`

Expected: output lists each mapped controller method together with nearby permission and department annotations.

- [ ] **Step 3: Write the matrix**

For every mapping, record controller, method/path, permission code, whether the data is department-owned, whether `@DeptRequire` applies, and the service method enforcing scoped lookup. Mark a row `GAP` only when the endpoint or service lacks a required enforcement layer.

- [ ] **Step 4: Run baseline verification**

Run: `npm run test:once && npm run build`

Run: `cd FinalProject_backend && ./mvnw test`

Expected: record the exact pre-existing pass/fail result at the top of the matrix; do not attribute baseline failures to later changes.

- [ ] **Step 5: Commit**

```bash
git add scripts/audit-controller-access.sh docs/security/endpoint-access-matrix.md
git commit -m "docs(security): map endpoint access"
```

### Task 2: Serialize frontend token refresh

**Files:**
- Modify: `src/shared/security/auth-session.service.ts`
- Modify: `src/shared/security/auth.interceptor.ts`
- Create: `src/shared/security/auth-session.service.spec.ts`
- Create: `src/shared/security/auth.interceptor.spec.ts`

**Interfaces:**
- Consumes: `AuthSessionService.refreshAccessToken(): Observable<string | null>`.
- Produces: the same public signature, backed by one shared in-flight refresh observable.

- [ ] **Step 1: Write failing concurrent-refresh tests**

Create tests using `HttpTestingController` that subscribe twice to `refreshAccessToken()`, assert `httpMock.match(refreshEndpoint).length === 1`, flush one successful response, and expect both subscribers to receive the same access token. Add a failure case that flushes 401 and expects both subscribers to receive `null` and stored tokens to be empty.

- [ ] **Step 2: Verify the tests fail**

Run: `npm run test:once -- src/shared/security/auth-session.service.spec.ts`

Expected: FAIL because two refresh HTTP requests are currently issued.

- [ ] **Step 3: Implement a shared refresh lifecycle**

Add `private refreshInFlight$?: Observable<string | null>;`. Build the request with `shareReplay({bufferSize: 1, refCount: false})` and `finalize(() => this.refreshInFlight$ = undefined)`. On failure call `clearTokens()` and emit `null`. Return the existing observable while it is defined.

- [ ] **Step 4: Test interceptor retry and refresh failure**

Test that two protected requests receiving 401 generate one refresh, then both retries contain `Authorization: Bearer renewed-token`. Test that refresh failure calls `redirectToLogin()` once and neither protected request retries.

- [ ] **Step 5: Run focused and full frontend tests**

Run: `npm run test:once -- src/shared/security/auth-session.service.spec.ts src/shared/security/auth.interceptor.spec.ts`

Run: `npm run test:once`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/shared/security/auth-session.service.ts src/shared/security/auth.interceptor.ts src/shared/security/*.spec.ts
git commit -m "fix(auth): serialize token refresh"
```

### Task 3: Invalidate access configuration on security-context changes

**Files:**
- Modify: `src/shared/security/frontend-access.service.ts`
- Modify: `src/shared/security/auth-session.service.ts`
- Create: `src/shared/security/frontend-access.service.spec.ts`

**Interfaces:**
- Consumes: access token identity and `AuthSessionService.clearTokens()`.
- Produces: `FrontendAccessService.clear()` and access loads keyed by the complete current access token.

- [ ] **Step 1: Write failing cache-lifecycle tests**

Test initial load, repeated load with the same token, load after token replacement, and load after logout. Assert same-token calls use one request, replacement issues a new request, and logout leaves `access()` as `null`.

- [ ] **Step 2: Verify failure**

Run: `npm run test:once -- src/shared/security/frontend-access.service.spec.ts`

Expected: the logout/access-state assertion fails because session clearing does not clear frontend access state.

- [ ] **Step 3: Decouple invalidation without a circular dependency**

Expose an auth-session change signal or observable from `AuthSessionService` that emits after `setTokens`, `setStorageMode`, and `clearTokens`. Subscribe in `FrontendAccessService` and call `clear()` when the token identity changes. Do not inject `FrontendAccessService` into `AuthSessionService`.

- [ ] **Step 4: Verify guard fail-closed behavior**

Add a test where access resolution returns an error and assert `headquartersGuard` returns a `UrlTree` to `/`, never `true`.

- [ ] **Step 5: Run tests and commit**

Run: `npm run test:once -- src/shared/security/frontend-access.service.spec.ts`

Expected: PASS.

```bash
git add src/shared/security/auth-session.service.ts src/shared/security/frontend-access.service.ts src/shared/security/frontend-access.service.spec.ts
git commit -m "fix(access): invalidate role context cache"
```

### Task 4: Harden backend permission evaluation

**Files:**
- Modify: `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/common/Annotation/Permission/PermissionAspect.java`
- Create: `FinalProject_backend/src/test/java/com/neo_morpheus/template_backend/common/Annotation/Permission/PermissionAspectTest.java`

**Interfaces:**
- Consumes: `PermissionService.fetchPermissionsByUserIdAndRoleId(UUID, UUID)`.
- Produces: a permission check that rejects missing user, missing role, null/empty permission results, and absent permission codes without printing permission data.

- [ ] **Step 1: Write failing tests**

Use mocked static `SecurityContextUtil` values and a mocked `PermissionService`. Cover null user, null role, empty permission set, matching permission, and nonmatching permission. Capture stdout in the matching case and assert it remains empty.

- [ ] **Step 2: Run the test**

Run: `cd FinalProject_backend && ./mvnw -Dtest=PermissionAspectTest test`

Expected: FAIL because a null role is forwarded and permission objects are printed to stdout.

- [ ] **Step 3: Implement fail-closed evaluation**

Reject when either ID is null, obtain the set with a bounded/blocking service contract already used by the application, treat null as empty, compare with `requiredPermission.equals(permission.getCode())`, and remove `System.out.print`.

- [ ] **Step 4: Run focused backend tests**

Run: `cd FinalProject_backend && ./mvnw -Dtest=PermissionAspectTest test`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/common/Annotation/Permission/PermissionAspect.java FinalProject_backend/src/test/java/com/neo_morpheus/template_backend/common/Annotation/Permission/PermissionAspectTest.java
git commit -m "fix(security): fail closed on missing role"
```

### Task 5: Close endpoint and department-scope gaps

**Files:**
- Modify: controller/service/repository files listed as `GAP` in `docs/security/endpoint-access-matrix.md`
- Test: matching `FinalProject_backend/src/test/java/.../*ServiceTest.java` files for each `GAP`
- Modify: `docs/security/endpoint-access-matrix.md`

**Interfaces:**
- Consumes: the Task 1 matrix and `DeptScopeContext.getDeptIds()`.
- Produces: no remaining `GAP` rows; department-owned create/list/get/update/delete operations reject empty or foreign scopes.

- [ ] **Step 1: Write one failing test per matrix gap**

For each affected service, mock `DeptScopeContext` with an empty set and with a set excluding the target record department. Assert both paths throw `SecurityException`; add a positive test for an included department. Do not assert or change any calculated schedule, raise, tuition, bill, or fee amount.

- [ ] **Step 2: Run only the new tests**

Run: `cd FinalProject_backend && ./mvnw test`

Expected: FAIL on the unscoped path documented in the matrix.

- [ ] **Step 3: Apply the minimal enforcement change**

Add the missing `@DeptRequire`, permission annotation, scoped repository method, or service validation identified by that row. A missing/empty scope must throw `SecurityException`; never fall back to `findById`, `findAll`, or an unrestricted specification.

- [ ] **Step 4: Resolve and review the matrix**

Replace each fixed `GAP` with the test class and enforcement method. Re-run `bash scripts/audit-controller-access.sh` and compare every mapping to the completed matrix.

- [ ] **Step 5: Run the backend suite and commit by module**

Run: `cd FinalProject_backend && ./mvnw test`

Expected: PASS.

After the independently fixed modules pass together:

```bash
git add FinalProject_backend/src/main FinalProject_backend/src/test docs/security/endpoint-access-matrix.md
git commit -m "fix(security): enforce department scope"
```

### Task 6: Verify authentication and authorization end to end

**Files:**
- Modify: `docs/security/endpoint-access-matrix.md`

**Interfaces:**
- Consumes: completed Tasks 1–5.
- Produces: recorded automated and runtime verification evidence.

- [ ] **Step 1: Run all automated checks**

Run: `npm run test:once && npm run build`

Run: `cd FinalProject_backend && ./mvnw test`

Expected: PASS.

- [ ] **Step 2: Start the backend and test affected APIs**

Run: `cd FinalProject_backend && ./mvnw spring-boot:run`

Exercise one endpoint from every changed permission/scope module with no token, a token lacking permission, an in-scope token, and an out-of-scope identifier. Expected statuses: unauthenticated 401/403 according to existing handler contract, unauthorized 403, in-scope success, out-of-scope 403.

- [ ] **Step 3: Record blockers or evidence and commit**

Add command, status, and response-contract results to the matrix. If database, Redis, mail, or credentials prevent runtime testing, record the exact startup/request error rather than claiming verification.

```bash
git add docs/security/endpoint-access-matrix.md
git commit -m "docs(security): record access verification"
```
