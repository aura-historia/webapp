---
name: add-feature
description: Workflow for adding or extending a feature in the Aura Historia webapp. Use it whenever the task is to build a new page, route, flow, dashboard section, dialog or form, to add a capability to an existing area (search, watchlist, account, partner, admin, notifications, shop, product detail, …), or to implement a GitHub issue that asks for new behaviour — even if the request only says "add X" or "show Y on the Z page". Not for pure bug fixes, copy changes, dependency updates, or redesigning an existing page (use `redesign-page` for that).
---

# Add Feature

`AGENTS.md` holds the project rules and is already loaded; this skill does not repeat them. It gives
the order of work and the decisions that are specific to adding a feature. Most problems in past
features came from skipping steps 2 and 3: UI rebuilt per feature instead of reused, and UI built
before it was designed.

## 1. Understand the request

- Read the issue and its comments. Note what is asked, what is explicitly out of scope, and any
  linked backend issue or contract change.
- Read the docs the feature touches. Always `docs/architecture-guidelines.md`; then by topic:

  | The feature touches | Read |
  |---|---|
  | Any UI | `docs/design-guidelines.md`, `docs/web-platform-guidelines.md` |
  | User-facing text | `docs/product-context.md` |
  | Routes, SSR, browser APIs, dates, preferences | `docs/hydration-guidelines.md` |
  | Backend calls, new endpoints, DTOs | `docs/api-contracts.md` |
  | User data, auth, consent, tracking, storage, payments | `docs/privacy-policy-alignment.md` |
  | Admin pages | `docs/admin-authorization-guidelines.md`, `docs/admin-workflows.md` |
  | Landing or other prerendered pages | `docs/landing-page-prerendering-guidelines.md` |
  | OAuth, partner integration, legal text, agent discovery | the matching doc listed in `AGENTS.md` |

## 2. Find what already exists

Do this before designing or planning. The goal is to know what to reuse, so the plan names existing
pieces instead of inventing new ones.

- **Shared layer:** read `docs/shared-components.md`, the catalogue of shared components, hooks and
  class strings (`Button`, the `focus-ring` utility, `SectionHeading`, `PAGE_COLUMN_CLASS`, …), then
  search `src/components/ui`, `src/components/common`, `src/hooks/common`, `src/lib` and `src/lib/ui`
  for anything it does not list.
- **The feature's neighbours:** the slice you extend, its `common` folder if the area has one (for
  example `src/features/admin/common`, `src/features/search/common`), and one or two features with a
  similar shape (a list with filters, a settings form, a detail page).
- **Data:** existing query hooks in the feature's `api` folder and mappers in
  `src/data/internal/<domain>`.

Rules that follow from it:

- Reuse or extend what exists. If something you need lives inside another feature, move it to the
  shared layer in the same change instead of importing across features or copying it.
- Do not create a per-feature styles file or new `*_CLASS` constants for buttons, fields, focus
  rings, labels, alerts or page columns: use `Button`, `focus-ring` and `PAGE_COLUMN_CLASS`. The
  existing `*Styles.ts` files are legacy
  ([#1424](https://github.com/aura-historia/webapp/issues/1424)); do not add to them or copy from
  them. If the shared layer lacks an element in the style you need, add or extend the shared
  component after checking the design system, and list it in `docs/shared-components.md`.

## 3. Design before code

New or changed UI goes into the design file first, built from the design system, and the code is
then implemented from that design (see "Design sync" in `docs/design-guidelines.md`). If the request
already comes with a design, implement that. Do not build UI straight from a text description.

For each interactive or structural part (dialog, form, table, tabs, carousel, sticky bar, scroller),
look up how to build it with `pnpm web-guidance search "<capability>"` and the `modern-web-guidance`
skill. The design decides how it looks; the guide decides semantics, focus, keyboard, reduced motion
and fallbacks.

## 4. Decide the route behaviour

Answer these for every new or changed route, and state the answers in the plan:

- **Where does first-paint data come from?** A route loader when the data is needed for the first
  render or for SEO; a client query otherwise. Loader and component must use the same query key,
  including language and currency.
- **Is it public or signed-in?** Signed-in routes live under `$lng._auth…`. Personalised or private
  data is never prerendered and never cached as public data.
- **Is it prerendered and indexed?** Only static public pages. Add or remove them in
  `src/lib/seo/staticPages.ts`; signed-in and personalised routes set `noIndex: true`.
- **What is in the URL?** `validateSearch` returns URL-safe values only (strings, numbers, booleans,
  arrays). A parameter that can carry personal data or a secret must be added to `FORBIDDEN_PARAMS`
  in `src/lib/tracking/googleAnalytics.ts`. Never put addresses or coordinates in URLs.
- **What differs between server and browser?** List the hydration-sensitive values (language,
  currency, time zone, dates, auth, consent, browser APIs, random IDs) and how each is made
  deterministic.

## 5. Place the code

```text
src/routes/…                      route setup only: loader, head, params/search parsing, composition
src/features/<feature>/
  pages/                          page components the route renders
  components/                     feature UI
  api/                            query and mutation hooks around the generated client
  lib/                            pure helpers, validation, formatting
  hooks/                          feature hooks that are not data fetching
  config/, server/                only where needed (static config, server handlers)
  **/__tests__/                   tests next to the code they cover
src/data/internal/<domain>/       API DTO → internal type mappers
```

- Extend an existing slice when the work belongs to it. Create a new slice only for a product area
  with its own pages or workflow. Large areas group slices under one folder with a `common`
  sub-folder (`admin`, `partner`, `search`).
- Add only the folders you need.
- Never hand-edit generated code. A wrong or missing type means updating the pinned contract and
  running `pnpm openapi-ts` (see `docs/api-contracts.md`).

## 6. Build

- **Data:** map DTOs to internal types in `src/data/internal` before they reach components. Use the
  generated query options through the feature's `api` hooks. For mutations, follow an existing hook
  in a neighbouring feature for invalidation and error handling.
- **Forms:** `react-hook-form` with Zod, built from the field kit (`Field`, `Input`, `Textarea` in
  `src/components/ui/field.tsx`) and `Button` with `pending`; follow the `react-hook-form-writer` skill.
- **Effects:** only for external systems. Load `react-useeffect` or `writing-react-effects` before
  writing a non-trivial one.
- **States:** every data-driven view needs loading, empty, error and (for mutations) pending states,
  built from the shared state components.
- **Copy:** write user-facing text with the `product-copywriter` skill and add every string to `de`,
  `en`, `es`, `fr` and `it`. Delete keys you stop using.
- **Sensitive areas:** when the feature touches user data, auth, consent, tracking, storage or
  payments, run the `privacy-alignment-check` skill. A change to search ranking or sort modes must
  keep the ranking disclosure (`search.ranking.*`, `SearchRankingInfo`) accurate.

## 7. Verify

Run the narrowest check first, then widen:

1. The tests for what you changed, plus `pnpm vitest run src/i18n` whenever translations changed (it
   fails on orphan keys and on a value changed in only some locales).
2. `pnpm check` and `pnpm exec tsc --noEmit`.
3. `pnpm build` when routes, SSR, i18n, prerendering or hydration-sensitive code changed.
4. No E2E tests unless asked.

For UI, also look at the result in the running app at phone and desktop width, with the keyboard
only, and in a second language.

## 8. Close out

- Update the docs whose guidance, contracts or described behaviour changed. A new shared component
  or a changed design pattern belongs in `docs/design-guidelines.md`.
- Report what was built, which checks ran and their result, and anything left open or not verified.
