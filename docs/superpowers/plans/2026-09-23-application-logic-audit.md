# Application Logic Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Find and fix reproducible non-calculation logic defects across frontend and backend without changing scheduling, salary-raise, or fee formulas.

**Architecture:** Use static inventories and existing automated tests to select concrete defects, then repair each defect with a focused regression test. Treat calculation modules as black boxes: only orchestration, validation, access, error propagation, and cache lifecycle may change.

**Tech Stack:** Angular 21, TypeScript, Vitest, Spring Boot, JPA, Redis Cache, JUnit 5, Mockito

**Spec:** `docs/superpowers/specs/2026-09-23-security-and-logic-audit-design.md`

## Global Constraints

- Do not alter numeric formulas or scheduling decisions in course scheduling, raises, tuition, bills, or fees.
- Fix only behavior supported by a failing test, compiler/build failure, or a documented contradictory code path.
- Preserve API response shapes and valid user workflows.
- Avoid unrelated refactors and new dependencies.

## Review Focus

- Empty, null, malformed, and boundary input must produce a controlled validation error instead of a 500 response.
- Create/update failures must not be wrapped so broadly that `SecurityException` or `EntityNotFoundException` becomes an internal error.
- Cache-backed master data must reflect create/update/delete immediately.
- Page/filter changes must not retain stale results or issue a request with an invalid page index.
- Duplicate submissions and slow responses must not apply stale data or create the same record twice.

---

### Task 1: Build and classify the logic evidence backlog

**Files:**
- Create: `docs/quality/logic-audit.md`

**Interfaces:**
- Consumes: baseline test/build output, exception handlers, service catch blocks, cache annotations, frontend subscriptions, and form submission guards.
- Produces: findings with severity, reproduction, owner file, protected-formula status, and disposition.

- [ ] **Step 1: Run the full baseline**

Run: `npm run test:once && npm run build`

Run: `cd FinalProject_backend && ./mvnw test`

- [ ] **Step 2: Inventory high-risk patterns**

Run: `rg -n 'catch \(Exception|catch \(RuntimeException|\.subscribe\(|@Cache(Evict|Put|able)|findAll\(|findById\(' src FinalProject_backend/src/main/java`

Classify each candidate as confirmed defect, safe existing behavior, or protected calculation. A confirmed defect must include exact reproduction or a contradictory pair of code paths.

- [ ] **Step 3: Write the backlog**

For each confirmed finding record severity, observed behavior, expected behavior, file/method, proposed test, and whether runtime verification is required. Explicitly list inspected protected calculation files as `NO FORMULA CHANGE`.

- [ ] **Step 4: Commit**

```bash
git add docs/quality/logic-audit.md
git commit -m "docs(quality): record logic audit"
```

### Task 2: Repair backend exception semantics

**Files:**
- Modify: service files whose broad catch is a confirmed finding in `docs/quality/logic-audit.md`
- Test: the existing or newly created service test under `FinalProject_backend/src/test/java/com/neo_morpheus/template_backend/app/` for every service named by the audit evidence

**Interfaces:**
- Consumes: existing `GlobalExceptionHandler` mappings.
- Produces: domain, validation, security, and not-found exceptions that reach their intended handler unchanged.

- [ ] **Step 1: Write failing exception tests**

For each confirmed service, make its mocked dependency throw `SecurityException`, `EntityNotFoundException`, and the module's validation/business exception. Assert the service preserves the exception type and message.

- [ ] **Step 2: Verify failure**

Run: `cd FinalProject_backend && ./mvnw test`

Expected: FAIL where a broad catch currently converts the exception to `RuntimeException`.

- [ ] **Step 3: Narrow the catch clauses**

Move scope/entity validation before persistence try/catch or rethrow recognized domain/security/not-found exceptions unchanged. Keep business-friendly wrapping only for documented database constraint failures.

- [ ] **Step 4: Run the focused test and update evidence**

Run the backend suite again; expected PASS. Add the passing test class and method names to the evidence row.

- [ ] **Step 5: Commit by module**

```bash
git add FinalProject_backend/src/main FinalProject_backend/src/test docs/quality/logic-audit.md
git commit -m "fix(errors): preserve domain exceptions"
```

### Task 3: Repair confirmed cache invalidation defects

**Files:**
- Modify: `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/common/CacheNames.java` only if a confirmed finding needs a missing named cache
- Modify: confirmed module service cache annotations
- Test: matching `*CacheTest.java`

**Interfaces:**
- Consumes: existing Spring Cache names and cached service APIs.
- Produces: create/update/delete behavior that invalidates every affected by-id, selection, ordered-list, and mapping cache.

- [ ] **Step 1: Write a failing cache test**

Call the cached read twice and assert one repository call; perform the mutation; call the read again and assert a second repository call returning updated data. For delete, assert the removed ID no longer resolves.

- [ ] **Step 2: Verify failure**

Run: `cd FinalProject_backend && ./mvnw test`

Expected: FAIL only for cache paths recorded as confirmed findings.

- [ ] **Step 3: Correct the annotation set**

Use `@Caching` with explicit `@CacheEvict`/`@CachePut` for all affected cache keys and `allEntries = true` for selection or ordered-list caches whose keys cannot be enumerated safely.

- [ ] **Step 4: Run the cache test and backend suite**

Run the focused class, then `cd FinalProject_backend && ./mvnw test`.

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add FinalProject_backend/src/main FinalProject_backend/src/test docs/quality/logic-audit.md
git commit -m "fix(cache): invalidate changed lookups"
```

### Task 4: Repair confirmed frontend stale-state and submission defects

**Files:**
- Modify: only frontend components/services listed as confirmed findings in `docs/quality/logic-audit.md`
- Test: colocated `*.component.spec.ts` or `*.service.spec.ts`

**Interfaces:**
- Consumes: existing component signals/forms and API service observables.
- Produces: latest-request-wins query state and one in-flight create/update submission per form.

- [ ] **Step 1: Write a failing request-order or duplicate-submit test**

For stale queries, resolve request B before request A and assert the rendered state remains B after A completes. For submissions, call submit twice before the first response and assert the API spy was called once.

- [ ] **Step 2: Verify failure**

Run: `npm run test:once`

- [ ] **Step 3: Implement the smallest lifecycle fix**

Use the component's existing loading signal to guard submit and reset it with `finalize`. For query races, replace nested/manual overlapping subscriptions with a trigger stream and `switchMap`, or attach a monotonically increasing request ID and ignore older completions.

- [ ] **Step 4: Run focused tests and full frontend verification**

Run: `npm run test:once`

Run: `npm run test:once && npm run build`

Expected: PASS.

- [ ] **Step 5: Commit by page/service**

```bash
git add src/app src/shared docs/quality/logic-audit.md
git commit -m "fix(frontend): prevent stale operations"
```

### Task 5: Final logic regression and protected-formula review

**Files:**
- Modify: `docs/quality/logic-audit.md`

**Interfaces:**
- Consumes: all confirmed findings and fixes.
- Produces: a closed audit log with fixed, deferred, and false-positive dispositions.

- [ ] **Step 1: Inspect the final diff for protected formulas**

Run: `git diff dcc53d7 -- FinalProject_backend/src/main src/app src/shared`

Expected: no numeric formula, rate table, scheduling choice, raise rule, tuition computation, bill computation, or fee computation changed. If one changed unintentionally, revert only that hunk and rework the orchestration fix.

- [ ] **Step 2: Run all checks**

Run: `npm run test:once && npm run build`

Run: `cd FinalProject_backend && ./mvnw test`

Expected: PASS.

- [ ] **Step 3: Close the audit log and commit**

For each finding record fixed test evidence, deferred reason, or false-positive explanation.

```bash
git add docs/quality/logic-audit.md
git commit -m "docs(quality): close logic audit"
```
