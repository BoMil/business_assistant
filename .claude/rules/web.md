---
paths:
  - "apps/web/**"
---

## Web — Angular workspace (`apps/web`)

Plan, decisions and phase status: `docs/web-dashboards-plan.md`. Read it before starting a phase.

Run Node via the version in `apps/web/.nvmrc`; all commands from `apps/web` (`npx ng ...`).

### Projects

| Project | Type | Purpose |
|---|---|---|
| `shared` | library | Code used by both apps: `core` (auth, interceptors, config), `api` (typed clients + DTOs), `ui` (shell, components, theme) |
| `super_admin_dashboard` | application | Platform owner — tenants |
| `tenant_admin_dashboard` | application | Tenant Owner/Admin — users, settings, entities, statistics |

Something used by only one app stays in that app. Move it to `shared` only when the second app needs it.

### Angular style
- Standalone components only, no NgModules. Zoneless. `ChangeDetectionStrategy.OnPush` everywhere.
- State in signals (`signal`, `computed`, `input()`, `output()`, `model()`); `inject()`, not constructor injection.
- Server data through `httpResource` / `resource` or a feature service exposing signals. No global store.
- Built-in control flow (`@if`, `@for` with `track`, `@switch`). Charts and other heavy blocks behind `@defer`.
- Routes lazy: each feature has `<feature>.routes.ts` loaded with `loadChildren`, pages with `loadComponent`.
- Feature folder layout: `src/app/features/<feature>/{pages,components,data}/`, plus `<feature>.routes.ts`.
- Forms: typed reactive forms (`FormGroup<...>`, `nonNullable`).
- Filters/pagination/date ranges live in URL query params, so a view can be linked and reloaded.

### UI
- Angular Material (M3) components; never re-implement one Material already has.
- Colors, spacing, radius, typography only through the design tokens (CSS variables) in `shared/ui` theme — no hardcoded colors in component styles. Tenant branding overrides the primary/accent tokens at runtime.
- Charts: ECharts through the shared chart wrapper only.
- Light and dark theme must both work.

### i18n
- Transloco. Serbian (`sr`, Cyrillic, same as mobile `app_sr.arb`) is the default, English (`en`) second.
- Every user-facing string goes into **both** translation files. No literal text in templates.
- Numbers, dates and money formatted for the active locale; currency from the tenant config.

### API
- One base URL — the Gateway. Paths keep the `/identity` or `/business` prefix.
- DTO interfaces mirror the backend response exactly (names, nullability); enums are strings.
- Auth header and token refresh only in the shared interceptors — never in a feature.
- A feature needing an endpoint that does not exist: stop and describe it (method, path, request, response) for `backend-dev`. Do not mock around it.

### Tests
- Vitest (`npx ng test <project>`). Test services, guards, interceptors and non-trivial computed logic (e.g. statistics mapping). No snapshot tests.
- Before reporting: `npx ng lint <project>`, `npx ng build <project>`, `npx ng test <project> --watch=false` for every touched project — all clean.
