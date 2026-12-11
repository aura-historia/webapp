# Aura Historia

Refined global discovery for art, antiques, design objects, dealers, and auction houses. Tone: precise, calm, trusted; no hype.

## Rules

- Use `pnpm` only. Do not run E2E tests unless asked.
- Name branches `<type>/<issue>-<short-slug>`, with `type` the conventional-commit type of the
  change (`feat`, `fix`, `chore`, `docs`, `refactor`, `test`), e.g.
  `fix/1330-search-filter-source-names`. Without an issue, use `<type>/<short-slug>`. This rule
  replaces any generated default branch name (such as `claude/...`); create the branch from
  `develop` and push to it.
- When a session works on a GitHub issue, rename the session to `#<number> <issue title>` (the
  issue's exact title) with the session-title tool as soon as you have read the issue, e.g.
  `#1334 Highlight browser focus on sign-in/sign-up flow and check correct tab element order`.
- Never hand-edit generated code: `src/routeTree.gen.ts`, `src/client/**`,
  `src/data/internal/geography/reference/*.gen.ts`, `mcp/mcp-tools.json`.
- Add every user-facing string to all locales: `de`, `en`, `es`, `fr`, `it`.
- Update relevant docs when a change affects their guidance, contracts, or described behaviour.
- Keep UI in sync with the design file and design system. For components you are asked to work on:
  implement them from the design; if the design is missing or a change is requested, update the design
  file first, built from the design system. Leave other components alone. See `docs/design-guidelines.md`.
- Never use a native `<select>` (or any other unstyled dropdown): its option list ignores the theme.
  Use the themed `PreferencePicker` (popover from 768px, bottom sheet below, optional search), or
  `PreferenceField` in forms; the restyled `select` primitive only for a short list in a toolbar
  (sort). See `docs/shared-components.md`.
- Keep routes thin. Put durable workflows in `src/features/`; reuse existing UI and hooks first.
- Before writing or changing markup, CSS, forms, overlays, images or client-side JavaScript, look up
  the practice with `pnpm web-guidance search "<capability>"` and follow the browser-support policy.
  See `docs/web-platform-guidelines.md`.
- Map generated API DTOs before deep UI use.
- Use route loaders for first-paint or SEO data. Do not prerender dynamic, personalised, or authenticated routes.
- Keep server-rendered markup deterministic: no browser APIs, client auth, current dates, random values, or client locale/currency during render.
- Keep the search ranking disclosure (`search.ranking.*`, `SearchRankingInfo`) true to the backend's actual ranking and sort modes; it is legally required (§ 5b Abs. 2 UWG). See "Search ranking disclosure" in `docs/design-guidelines.md`.
- Treat tokens, OAuth, account, partner, admin, consent, storage, tracking, and payments as sensitive. Do not log, expose, or publicly cache private data.

## Read When Needed

- UI: `docs/design-guidelines.md`
- Shared components, hooks and class strings to reuse before writing your own: `docs/shared-components.md`
- HTML, CSS, accessibility, browser support or the `modern-web-guidance` skill: `docs/web-platform-guidelines.md`
- Product copy: `docs/product-context.md`
- User data: `docs/privacy-policy-alignment.md`
- Feature, route, or data design: `docs/architecture-guidelines.md`
- API client generation, backend contract changes, or DTO mapping: `docs/api-contracts.md`
- Partner integration guide, API reference, or product-sync copy: `docs/partner-integration.md`
- SSR or browser-only work: `docs/hydration-guidelines.md`
- OAuth: `docs/oauth-protocol-guidelines.md`
- Admin authorization: `docs/admin-authorization-guidelines.md`
- Admin application review or partnership management: `docs/admin-workflows.md`
- Landing-page prerendering: `docs/landing-page-prerendering-guidelines.md`
- `llms.txt`, agent discovery documents (`/.well-known/…`, `/auth.md`) or WebMCP: `docs/architecture-guidelines.md`
- DNS agent discovery (DNS-AID) or DNSSEC: `docs/dns-aid.md`
- Terms, imprint, or privacy translations: `docs/legal-content-guidelines.md`

## Validation

- Docs only: usually none.
- Code: run the narrowest relevant test, then `pnpm lint` or `pnpm check` run `tsc --noEmit` for a type check.
- Routes, SSR, i18n, or hydration: also run `pnpm build`.
