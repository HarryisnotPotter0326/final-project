# Frontend Rebrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the visible frontend to「中央補習班」and replace all displayed legacy logo imagery with the user-provided university emblem.

**Architecture:** Keep the rebrand entirely in frontend presentation and assets. A single neutral asset path supplies login, navigation, and favicon; the branded photo background is replaced by CSS so no legacy mark remains visible.

**Tech Stack:** Angular 21 templates/SCSS, static image assets, Vitest

**Spec:** `docs/superpowers/specs/2026-09-23-security-and-logic-audit-design.md`

## Global Constraints

- Do not rename backend, Maven, database, Docker, deployment, or receipt identifiers.
- Preserve the supplied emblem content; only crop transparent/white outer padding or resize for web delivery.
- Visible frontend copy uses「中央補習班」or「中央補習班內部管理系統」consistently.
- Remove legacy frontend image references and files.

## Review Focus

- Browser title, breadcrumb, login, sidebar, and favicon must all use the new identity.
- Small icon rendering must remain legible and preserve the emblem aspect ratio.
- Login at mobile and desktop widths must not reference or reveal the old background image.
- The production build must contain no reference to either legacy asset filename.
- Backend and deployment identifiers must remain unchanged.

---

### Task 1: Add the supplied emblem as a frontend asset

**Files:**
- Create: `src/assets/images/central-academy-logo.png`

**Interfaces:**
- Consumes: the emblem image attached by the user in the approved design conversation.
- Produces: `/assets/images/central-academy-logo.png` with a square canvas and preserved emblem proportions.

- [ ] **Step 1: Load the image-generation/editing instructions**

Use the `imagegen` skill because the source is a conversation attachment and must be converted into a local web asset without redrawing the emblem.

- [ ] **Step 2: Create the optimized asset**

Use the attached image as the sole reference. Preserve the emblem exactly, crop only excess outer whitespace, keep a white or transparent square canvas, and export a PNG suitable for favicon and navigation use. Do not add「中央補習班」text inside the image.

- [ ] **Step 3: Inspect the result**

Open `src/assets/images/central-academy-logo.png` and verify the characters, colors, geometry, and aspect ratio match the provided emblem and no legacy mark exists.

- [ ] **Step 4: Commit**

```bash
git add src/assets/images/central-academy-logo.png
git commit -m "feat(brand): add central academy emblem"
```

### Task 2: Replace visible frontend identity

**Files:**
- Modify: `src/index.html`
- Modify: `src/shared/config/brand.config.ts`
- Modify: `src/shared/login/login.component.html`
- Modify: `src/shared/login/login.component.scss`
- Modify: `src/shared/layout/components/menu/layout-side-menu.component.html`
- Modify: `src/shared/layout/components/header/layout-header.component.ts`
- Modify: `src/app/pages/tuition-draft/tuition-draft-content/tuition-draft-content-page.component.ts`
- Delete: `src/assets/images/xiangpin-logo.jpg`
- Delete: `src/assets/images/xiangpin-background.jpg`
- Create: `src/shared/config/brand.config.spec.ts`

**Interfaces:**
- Consumes: `/assets/images/central-academy-logo.png`.
- Produces: consistent visible name and asset references across the frontend.

- [ ] **Step 1: Write a failing brand configuration test**

Assert `BRAND.name === '中央補習班'` using the actual exported constant name in `brand.config.ts`. Add a source-level assertion that the frontend files named above do not contain the legacy Chinese name or `xiangpin` asset references.

- [ ] **Step 2: Verify failure**

Run: `npm run test:once -- src/shared/config/brand.config.spec.ts`

Expected: FAIL on the current brand name and asset references.

- [ ] **Step 3: Update names and assets**

Set the document title to `中央補習班內部管理系統`, the shared brand name to `中央補習班`, breadcrumb label to `中央補習班內部管理系統`, image alt text to `中央補習班 Logo`, and every logo/favicon/print reference to `assets/images/central-academy-logo.png` (leading slash only where the generated standalone document requires it).

- [ ] **Step 4: Replace the branded background**

Remove the old JPEG URL from login SCSS. Use the existing color tokens with a CSS-only layered gradient; preserve sufficient contrast for the login card and responsive layout.

- [ ] **Step 5: Remove old assets and run tests**

Delete both legacy JPEG files after all references are gone.

Run: `npm run test:once -- src/shared/config/brand.config.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/index.html src/shared src/app/pages/tuition-draft src/assets/images
git commit -m "feat(brand): rename frontend identity"
```

### Task 3: Verify the rebrand and whole-project result

**Files:**
- Modify: `docs/quality/logic-audit.md` if final verification reveals a presentation defect

**Interfaces:**
- Consumes: completed security, logic, and rebrand plans.
- Produces: final automated, static, and visual evidence.

- [ ] **Step 1: Scan only the frontend for legacy branding**

Run: `rg -n -i '向品|xiang[ -_]?pin' src public angular.json package.json || true`

Expected: no matches. Do not scan or rename the explicitly excluded backend/deployment identifiers for this acceptance check.

- [ ] **Step 2: Run frontend verification**

Run: `npm run test:once && npm run build`

Expected: PASS.

- [ ] **Step 3: Run backend regression**

Run: `cd FinalProject_backend && ./mvnw test`

Expected: PASS.

- [ ] **Step 4: Inspect rendered pages**

Start the frontend, inspect login at desktop and mobile widths, then inspect the authenticated sidebar/header if a working local account exists. Confirm the emblem is not stretched, text is correct, background contains no old mark, and favicon loads. If authentication infrastructure is unavailable, inspect the built login page and record the authenticated-shell limitation.

- [ ] **Step 5: Review the total diff and commit verification notes**

Confirm no protected calculation formula changed and no backend/deployment branding file changed solely for rebranding.

```bash
git add docs/quality/logic-audit.md
git commit -m "docs(quality): record final verification"
```
