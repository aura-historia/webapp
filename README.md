
<h1 align="center">Aura Historia — Webapp</h1>

<p align="center">
  <strong>The refined global discovery platform for art, antiques and design objects.</strong>
</p>

<p align="center">
  Search across dealers, auction houses, shops, and marketplaces in one considered experience.
</p>


---

## Overview

Aura Historia brings together art, antiques and design objects from a global network of dealers, auction houses, shops, and marketplaces. It gives collectors and market professionals a single place to discover objects, compare sources, and follow opportunities across languages and currencies.

The webapp supports:

- Search and discovery for objects and shops, with a landing hero that answers example queries with real listings.
- Multilingual, localized browsing and SEO in German, English, Spanish, French, and Italian.
- Accounts with watchlists, saved searches, notifications, and matching.
- Partner tools for shop onboarding, product ingestion, access tokens, and OAuth integrations.
- Administrative workflows and privacy-aware account experiences.

## Technology

| Area | Tools |
| --- | --- |
| Application | React 19, TypeScript, Vite |
| Routing & data | TanStack Start, Router, Query, Table |
| Styling | Tailwind CSS v4, shadcn/ui, Radix UI |
| Identity | AWS Amplify and Amazon Cognito |
| Internationalization | i18next and react-i18next |
| Quality | Vitest, Playwright, Testing Library, Biome, SonarCloud |
| Deployment | Cloudflare Workers |

## Getting started

### Prerequisites

- Node.js 24
- pnpm 12.23.0 (the version pinned by this repository)

### Install and run

```sh
pnpm install
pnpm dev
```

The development server runs at [http://localhost:3000](http://localhost:3000).

### Environment

The application has sensible local defaults. To enable authenticated and API-backed flows, create a local `.env` file with the values provided for your environment:

```dotenv
VITE_API_URL=https://api.example.com
VITE_APP_URL=http://localhost:3000
VITE_USER_POOL_ID=your-cognito-user-pool-id
VITE_USER_POOL_CLIENT_ID=your-cognito-user-pool-client-id
```

The website publishes the backend's agent discovery documents (`/.well-known/…`, `/auth.md`) from the API host and the MCP host, and its WebMCP tools call the MCP host from the browser. The MCP origin defaults to the API host's `mcp.` sibling (`https://api.stage.aura-historia.com` → `https://mcp.stage.aura-historia.com`); set it explicitly for a backend without that naming. See [`docs/architecture-guidelines.md`](docs/architecture-guidelines.md#agent-discovery).

```dotenv
VITE_MCP_URL=https://mcp.example.com
```

Native sign-up writes the optional marketing choice to the immutable `custom:marketing_consent` attribute, so the user pool must define it and the app client must be allowed to write it; otherwise Cognito rejects every native sign-up.

Federated sign-in (e.g. Google) uses the Cognito OAuth domain and redirect URLs. They default to production; locally, set the redirects to a URL registered on the Cognito app client exactly (no added or removed trailing slash):

```dotenv
VITE_COGNITO_DOMAIN=auth.aura-historia.com
VITE_COGNITO_REDIRECT_SIGN_IN=http://localhost:3000
VITE_COGNITO_REDIRECT_SIGN_OUT=http://localhost:3000
```

After a federated redirect, the app reads email, names and the `identities` claim from the ID token, so the `openid email profile` scopes suffice; it does not call `fetchUserAttributes`, which would also need `aws.cognito.signin.user.admin`.

Provider pages show a Google Maps embed of the provider's business premises once the visitor allows external maps. It needs a Maps Embed API key: a browser key, restricted in Google Cloud to the Maps Embed API and to origin-level referrer patterns (`https://aura-historia.com/*`, plus the staging and local origins), since the page sends Google only its origin as referrer. Without it the page shows the location line but no map. CI reads it from the `VITE_GOOGLE_MAPS_EMBED_KEY` secret of the `staging` and `production` GitHub environments.

```dotenv
VITE_GOOGLE_MAPS_EMBED_KEY=
```

The WooCommerce OAuth broker (the plugin's endpoints under `/api/oauth/client/redirect-broker/woocommerce`, the consent page's under `/api/oauth/broker/woocommerce/*`) also needs the registered client's secret, a Worker secret in deployed environments. `pnpm dev` runs its Durable Object transaction store and rate limiter locally; with `VITE_APP_URL` on loopback HTTP it also accepts a local WordPress on loopback HTTP. See [`docs/oauth-protocol-guidelines.md`](docs/oauth-protocol-guidelines.md).

```dotenv
OAUTH_CLIENT_REDIRECT_BROKER_WOOCOMMERCE_CLIENT_SECRET=your-client-secret
```

Do not commit credentials, tokens, or production configuration.

## Quality

Continuous integration checks formatting, linting, type safety, unit tests, build output, and SonarCloud analysis. End-to-end tests run separately on changes to `main`.

<p>
  <a href="https://github.com/aura-historia/webapp/actions/workflows/ci.yml"><img src="https://github.com/aura-historia/webapp/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/aura-historia/webapp/actions/workflows/e2e.yml"><img src="https://github.com/aura-historia/webapp/actions/workflows/e2e.yml/badge.svg" alt="End-to-end tests" /></a>
  <a href="https://sonarcloud.io/summary/new_code?id=aura-historia_webapp"><img src="https://sonarcloud.io/api/project_badges/measure?project=aura-historia_webapp&metric=alert_status" alt="SonarCloud Quality Gate" /></a>
  <a href="https://sonarcloud.io/summary/new_code?id=aura-historia_webapp"><img src="https://sonarcloud.io/api/project_badges/measure?project=aura-historia_webapp&metric=coverage" alt="SonarCloud Coverage" /></a>
  <a href="https://sonarcloud.io/summary/new_code?id=aura-historia_webapp"><img src="https://sonarcloud.io/api/project_badges/measure?project=aura-historia_webapp&metric=ncloc" alt="Lines of code" /></a>
</p>

## Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the Vite development server on port 3000. |
| `pnpm build` | Create a production build. |
| `pnpm preview` | Serve the production build locally. |
| `pnpm test` | Run the Vitest test suite. |
| `pnpm test:e2e` | Run Playwright end-to-end tests. |
| `pnpm lint` | Run Biome linting. |
| `pnpm check` | Run Biome’s full check. |
| `pnpm format:fix` | Format supported files with Biome. |
| `pnpm exec tsc --noEmit` | Type-check without emitting files. |
| `pnpm openapi-ts` | Regenerate the OpenAPI client and partner-products spec. |
| `pnpm web-guidance search "<query>"` | Look up web platform guidance; see [`docs/web-platform-guidelines.md`](docs/web-platform-guidelines.md). |

Install Playwright browsers before running end-to-end tests locally:

```sh
pnpm exec playwright install
```

## Project structure

```text
src/
├── routes/       # TanStack file routes, loaders, heads, and API routes
├── features/     # Product feature slices
├── components/   # Shared and domain UI components
├── data/         # Internal domain types and API mappings
├── hooks/        # Shared and domain hooks
├── i18n/         # Language setup and locale dictionaries
├── lib/          # Shared libraries, server helpers, and validation
└── client/       # Generated OpenAPI client — do not edit by hand

docs/             # Product, design, privacy, architecture, and hydration guidance
public/           # Static assets and public specifications
```

## Development notes

- Use pnpm; do not use npm or Yarn for project commands.
- `src/client/**` and `src/routeTree.gen.ts` are generated. Change their source configuration, then regenerate them.
- User-facing changes require coverage for all supported locales: `de`, `en`, `es`, `fr`, and `it`.
- Follow the project guidance in [`AGENTS.md`](AGENTS.md) and the topic-specific documents in [`docs/`](docs/).

## APIs and integrations

Partner and integration endpoints are documented in the OpenAPI reference.

<p>
  <a href="https://docs.api.aura-historia.com/"><img src="https://img.shields.io/badge/OpenAPI-Docs-85EA2D?style=flat&logo=swagger&logoColor=white" alt="OpenAPI Docs" /></a>
</p>

## Deployment

The application deploys to Cloudflare Workers after CI succeeds:

| Source | Environment | URL |
| --- | --- | --- |
| `develop` | Staging | [stage.aura-historia.com](https://stage.aura-historia.com) |
| Protected `YYYYMMDD-HHMM` release tag from `develop` history | Production | [aura-historia.com](https://aura-historia.com) |

Release timestamps use UTC. Production deployment is CI-only: create and push a protected, immutable release tag after the corresponding `develop` commit has passed CI. CI validates the tag timestamp and that its commit belongs to `develop` history, builds it in the `release` mode, uploads it to Cloudflare with the same version tag and deploys that version. This supports re-deploying or rolling back to a named release in Cloudflare.

To redeploy a previous release, run the **Redeploy production release** workflow from GitHub Actions and provide its release tag. The workflow requires the same production-environment protections and promotes the already-uploaded Cloudflare Worker version without rebuilding it.

The Worker's runtime configuration (entry point, bindings, Durable Objects, static asset handling, observability) lives in `cloudflare.config.ts`, which the Cloudflare Vite plugin and the `cf` CLI read; Wrangler does not read it, and the repository has no Wrangler configuration file. One definition names two Workers by mode: staging (`aura-historia-staging`) is the default, so a bare `cf build` or `cf deploy` never touches production, and production (`aura-historia`) is selected by `--mode release`, which only the release workflow passes. The **Redeploy production release** workflow is the one place that still runs Wrangler, because `cf` has no option to deploy an uploaded version by its tag.

Cloudflare's Workers Builds (branch builds and Previews of `aura-historia-staging`) keeps its commands in the Cloudflare dashboard (Worker → Settings → Build), not in this repository. They must use `cf`, since Wrangler cannot build from `cloudflare.config.ts`: build command `npx cf build`, deploy command `npx cf deploy --prebuilt`, Preview command `npx cf previews deploy`. The build-time `VITE_*` variables stay as they are.

Durable Objects, such as the WooCommerce OAuth broker's transaction store, are declared in `exports` in `cloudflare.config.ts` rather than as `migrations`, and code reaches them through `exports` from `cloudflare:workers` rather than a `durable_objects` binding. Version uploads, which production releases and Cloudflare's branch builds use, refuse pending migrations and bindings to a class that is not provisioned yet; declarative exports are provisioned when the version is deployed, so releases need no extra step.

<p>
  <a href="https://aura-historia.com"><img src="https://img.shields.io/badge/aura--historia.com-Visit%20Website-8B4513?style=flat" alt="Aura Historia website" /></a>
</p>

Manual staging deployments require `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`:

```sh
# Staging
pnpm deploy:staging
```

## License

This project is licensed under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](LICENSE) (CC BY-NC-SA 4.0).

<p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey?style=flat" alt="License: CC BY-NC-SA 4.0" /></a>
</p>

---

<p align="center">
  <img src="https://assets.aura-historia.com/branding/banner_twitter_slogan.png" alt="Aura Historia — Where antiques find their story" />
</p>
