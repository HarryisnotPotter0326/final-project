# Development Guidelines

## UI & Component Library
- Use PrimeNG components for all UI work (no custom widgets unless PrimeNG is missing a feature).
- Prefer PrimeNG before rolling custom HTML controls.
- Keep new components standalone and import PrimeNG modules directly in `imports`.

## Theme Management
- Theme selection lives in `frontend/src/theme/primeng-theme.ts`.
- Switch `PRIME_NG_THEME_PRESET` to change the PrimeNG theme preset.
- If you adjust colors at runtime, wire them through `ThemeService` so PrimeNG CSS variables update too.

## Styling Rules
- Use SCSS for component styles and global styles.
- Global styles live in `frontend/src/styles.scss`.
- Keep component styles scoped; use `:host ::ng-deep` only when you must override PrimeNG internals.

## Layout & Utilities
- Prefer PrimeNG layout patterns and PrimeFlex utilities for spacing and alignment.
- Avoid re-implementing PrimeNG tokens; use PrimeNG classes or CSS variables when available.

## Forms & Inputs
- Use PrimeNG form controls (`p-inputText`, `p-select`, `p-toggleswitch`, `p-colorPicker`, etc.).
- Use Angular forms (`FormsModule` / `ReactiveFormsModule`) with PrimeNG controls.

## Assets & Icons
- Use PrimeIcons (`primeicons`) for iconography.
- Keep icon usage consistent with PrimeNG components (e.g., `icon="pi pi-..."`).

## Testing & Build
- Run `npm run test` and `npm run build` from `frontend/` when making UI changes.

## PrimeUI Community license

- For local development, use Node.js 24.15 or newer within the Node.js 24 release line. Run `npm ci --ignore-scripts`, `npm run prepare` to set up Git hooks, and `npm start`. To use your license with the development server, use browser DevTools Local Overrides for `/assets/app-config.json`. Store the override outside the repository and add the `primeUiLicense` string while preserving `apiBaseUrl`. Reload the page.
- For Docker, build the frontend with `docker build -t xiangpin-frontend .`. Set `PRIMEUI_LICENSE` in the frontend container's environment at startup, using `docker run -e PRIMEUI_LICENSE ...` to forward a value already set in your shell, or by passing it through the frontend Compose service's environment. The entrypoint writes it to `/assets/app-config.json`.
- For the Lab deployment, add `PRIMEUI_LICENSE='your-PrimeUI-key'` on its own line in the existing `G:\File\Neo Morpheus\deploy\xiangpin-academy\.env` file. The tag-triggered workflow reads this file and applies `deploy/compose.primeui.yml` to the frontend service. The browser can read the license in `/assets/app-config.json`, so reserve that file for browser configuration.
- Keep the key out of Git and chat. Automated checks can run without a key.
