# Repository Guidelines

## CodeGraph MCP Usage
This repository is indexed by CodeGraph (`.codegraph/` exists at repo root). When locating frontend code, understanding component/service relationships, tracing routing or API usage, or estimating blast radius, use the `codegraph_explore` MCP tool before falling back to `rg`, `find`, or manual file reads. Query by concrete symbols, files, or flows, for example `StudentQueryPageComponent api usage`, `app.routes authGuard`, or `src/shared/ui`. If the MCP tool is unavailable, use the shell fallback `codegraph explore "<question or symbols>"`.

## Project Structure & Module Organization
This repository is an Angular 21 frontend. Routes, feature pages, and API services live in `src/app/`, mainly under `src/app/pages/` and `src/app/apis/`. Shared UI, layout, auth, mock API, and config live in `src/shared/`. Global styles are in `src/styles.scss`, theme setup is in `src/theme/`, assets are in `src/assets/`, and deploy-time static files are in `public/`. Do not edit `dist/` manually.

## Pages Architecture
Design pages by domain under `src/app/pages/<feature>/`, following `student/` and `assistant/`. Each feature should prefer two page types: `*-query-page` for list, filter, pagination, and actions; `*-form-page` for create, view, and edit. Reuse one form page across modes and drive behavior from router `data.mode` such as `create`, `view`, or `edit`.

Register routes in `src/app/app.routes.ts`. Keep secured business pages under `LayoutComponent` with `authGuard`, and lazy-load feature pages with `loadComponent()`. Page components should handle orchestration only: route params, API calls, state, and navigation. Move reusable presentation to `src/shared/ui/`, such as `PageTitleComponent`, `QueryFilterComponent`, `DataListComponent`, and `FormPageShellComponent`.

When adding a new feature, keep the pattern consistent:
`src/app/pages/course/course-query/course-query-page.component.ts`
`src/app/pages/course/course-form/course-form-page.component.ts`
Use query pages for search + table actions, and form pages for CRUD detail screens.

## Build, Test, and Development Commands
Use `npm start` to run the dev server with `proxy.conf.json`. Use `npm run build` for a production build and `npm run watch` for an incremental development build. Use `npm test` for the Angular unit-test runner and `npm run test:once` for a single Vitest run in CI-style workflows. When formatting staged changes, Husky and `lint-staged` run Prettier automatically.

## Coding Style & Naming Conventions
Follow `.editorconfig`: UTF-8, spaces, and 2-space indentation. Prettier is the active formatter, with `printWidth: 100` and single quotes for TypeScript. Prefer Angular standalone components and keep feature code grouped by domain. Use `*.component.ts` for components, `*.service.ts` for services, `*.model.ts` for models, and `*.util.ts` for utilities. Keep exported barrel files limited to stable shared entry points such as `src/shared/index.ts`.

For page naming, keep the full suffix in the filename and class name, for example `student-query-page.component.ts` with `StudentQueryPageComponent`. Route paths should use plural resources such as `/students`, `/students/new`, `/students/:id/edit`, and nested paths such as `/students/:studentId/bills/:billId`.

## Testing Guidelines
There are currently no committed `*.spec.ts` or `*.test.ts` files, so new work should add focused tests alongside the code it changes. Prefer `feature-name.component.spec.ts` or `feature-name.service.spec.ts` in the same feature folder. Cover business logic in `utils/`, facades, guards, and interceptors before relying on manual UI checks. Run `npm test` locally before opening a PR.

## Commit & Pull Request Guidelines
Recent history uses short, imperative commit messages such as `fix bill page` and `fetch(student form page...)`. Keep commits small, scoped, and descriptive; prefer `fix login validation` over vague date-based messages. PRs should include a short summary, linked issue or task, testing notes, and screenshots for UI changes. Call out config changes explicitly when touching `proxy.conf.json`, runtime config, or auth-related code.

## Security & Configuration Tips
Do not commit secrets. Review changes under `src/shared/security/`, `src/shared/config/`, and `src/assets/app-config.json` carefully because they affect authentication and runtime behavior.
