# Architecture Guidelines

## Stack choices to preserve

- React, TypeScript strict, Vite, TanStack Router/Start, TanStack Query, Tailwind CSS v4, shadcn/Radix-style primitives.
- File-based routes in `src/routes`.
- Generated OpenAPI client and React Query helpers in `src/client`; do not hand-edit generated files.
- Internal domain mapping in `src/data/internal` to avoid leaking API DTOs into UI components.
- Reusable app libraries in `src/lib`, shared hooks in `src/hooks`, shared UI in `src/components`: primitives in `ui`, cross-feature components in `common`, plus `typography` and `icons`.

## Feature slicing

Prefer feature/domain boundaries over broad flat additions.

- New cohesive product areas belong in `src/features/<feature-name>` when they have their own pages, components, hooks, API helpers, or workflows.
- `src/components` holds only shared UI; there are no per-domain folders there. Domain UI lives in its feature slice. Large areas group their slices under one folder with a `common` sub-folder (`admin`, `partner`, `search`).
- A component, hook or helper that a second feature needs moves to the shared layer (`src/components/common`, `src/hooks/common`, `src/lib`); do not import it from another feature or copy it.
- Keep route files thin: route setup, loaders/head metadata, params/search parsing, and composition. Put substantial UI/workflow logic in components/features/hooks.
- Put API-to-domain conversion in `src/data/internal/**`, not inline in rendering components.
- Place tests close to implementation in `__tests__` directories following current patterns.

Suggested feature layout, only adding folders that are needed:

```text
src/features/<feature-name>/
  api/
  components/
  hooks/
  lib/
  pages/
  config/
  server/
```

## Data fetching and SSR

- Prefer TanStack Router loaders for SSR-friendly prefetch when route-level data is needed before render or directly route-dependent.
- Use TanStack Query for cache, mutation, and client interaction patterns.
- To stop stale responses from overwriting a confirmed write, cancel with `cancelRefetches` (`src/lib/query/cancelRefetches.ts`), not a broad `queryClient.cancelQueries`/`resetQueries`. Cancelling or resetting a query on its first load rejects the route loader (`ensureQueryData`) or `useSuspenseQuery` awaiting it, so navigating to that page fails.
- Respect authenticated vs unauthenticated cache behavior. Do not cache personalized data as shared public data.
- Parse language via existing language utilities and currency/preferences via existing preference helpers.
- Server code runs on Cloudflare Workers (workerd), whose `fetch` and `Request` support only `redirect: "follow"` and `"manual"` and throw a `TypeError` for `"error"` before anything is sent; the generated client returns that as a failed result with no response. Use `"manual"` and treat an unexpected redirect status as a failure. Browser-only code may use `"error"`.
- Keep route `validateSearch` output URL-safe (strings, numbers, booleans, and arrays). Product search uses `validateSearchUrlParams` for route state and `validateSearchParams` to map date strings to domain `Date` values at the page boundary. Returning `Date` objects from route validation can cause repeated canonical URL redirects.

## Provider directory

- `/{lng}/providers` (`src/routes/$lng.providers.index.tsx`) is a thin route over
  `src/features/provider-directory` (`pages/ProviderDirectoryPage.tsx`). The URL holds the name
  search `q` (at most 256 characters, the API's limit), the `country` (an ISO code) and `after`,
  the continuation a crawlable "Show more dealers" link starts from; `validateProviderDirectorySearch`
  drops anything else, so a stray parameter never reaches the API as a `400`.
- The loader prefetches the coverage snapshot, the country names, the first page of dealers and the
  region names of that page's location lines (`subdivisionNamesQueryOptions`, only the codes on the
  page, so SSR does not dehydrate the whole region table). Prefetches never throw: a failed part
  renders its own error state and the rest of the page renders.
- The route has no `loaderDeps`: it reads the search from `location`, and `head` decides `noindex`
  from `match.search`. With search in the match identity, every name or country change would be a
  new match and show the route's pending skeleton in place of the page while the reader types.
  The list's query follows the URL instead and keeps the previous cards dimmed
  (`keepPreviousData`) until the new page arrives; a background reload (`cause: "stay"`) does not
  wait. A `4xx` from the list (a continuation that no longer fits its search) is not retried.
- The list always sends `ingested=true` and `type=DEALER`; loader and page build the filters with
  `providerDirectoryFilters`, so they share one cache entry. "Show more dealers" is a real link to
  `?after=…`, which crawlers follow and which, clicked, appends the next page in place.
- Country links (the map, "Dealers by country") lead to the country's page,
  `/{lng}/providers/in/{country slug}` (`providerCountryHref`).
- Place pages, `/{lng}/providers/in/{country}/{region}/…` (`src/routes/$lng.providers.in.$.tsx`, a
  splat route over `pages/ProviderPlacePage.tsx`), share one template for a country and every
  subdivision ISO 3166-2 nests in it. The loader resolves the path's slugs exactly, in the page
  language, from the generated place tables (`parsePlaceSegments`, `resolveCountrySlug`,
  `resolveRegionSlugs` in `lib/placeDirectory.ts`): each region must lie in the one before it, so
  every place has one URL. Another language's slugs for a place redirect permanently (301,
  replacing the history entry, the search kept) to the page language's
  (`localizedPlacePath` in `lib/placeSlugRedirect.ts`): the language switch swaps only the
  language prefix (`/de/providers/in/germany/lower-saxony` → `/de/providers/in/deutschland/niedersachsen`),
  and links get shared across languages. An unknown slug, a place at the wrong level in every
  language (`/france/paris` for Paris, which lies in Île-de-France) or an empty segment throws
  `notFound()` (HTTP 404) before any API request. The URL's search holds `q` and `after` only
  (`validateProviderPlaceSearch`); the path fixes the country and region. `/providers/in` alone
  redirects (301) to the directory.
- Provider pages are `/{lng}/providers/{slug}` (`src/routes/$lng.providers.$shopSlugId.index.tsx`).
  The reserved segment `in` keeps them apart from place pages; the backend never gives a provider
  that slug ([backend#3337](https://github.com/aura-historia/backend/issues/3337)). Former URLs
  redirect permanently (#1488): `/shops/{slug}` to the provider page with its `q`;
  `/providers/{country}/{region}/…` (`src/routes/$lng.providers.$.tsx`) and a one-segment
  `/providers/{country}` that no provider holds (the provider loader's 404 path, on the server only:
  old links arrive as document requests, so client navigations load no slug tables) to the place
  under `/in/`, in any language's slugs (`legacyPlacePath`), each with its search; `/partners/shop-access` to
  `/partners/providers`.
  The provider loader maps the profile with its `location` (`mapPublicListingSourceProfile`) and
  prefetches the location line's places (`prefetchLocationPlaces` with `locationPlacesQueryOptions`
  in `src/features/geography/api/locationPlaceQueries.ts`: only the resolved country and region
  names and paths, never the place tables): awaited on the server so it renders the line, started
  without waiting on a client navigation so the page never waits for the slug tables. The listing
  loader does the same for the places of the provider's location line, from the listing's `geography`
  (`listingGeographyPlace`).
- The place loader waits for the coverage snapshot (shared with the directory, cached five
  minutes), because it decides whether the page is indexed, and prefetches the first page of the
  place's dealers (`providerDirectoryFilters(search, scope)`: `ingested=true`, `type=DEALER`, the
  country and the region's code) with the region names of its location lines. It skips the list
  when the snapshot shows the place lists no dealer of its own. It returns the trail
  (`PlaceTrail`: the country and the regions, each with code, name and slug), `indexable` and, on
  the server only, `alternates`: the page's path in each language, from all five slug tables,
  for hreflang (a client navigation does not load them; only crawlers read the head). It also
  returns the place's `locative` ("in der Schweiz") and its dealer count, which the head's title
  ("Kunst- und Antiquitätenhändler in der Schweiz | Aura Historia") and description use.
- Counts on place pages come from the snapshot (`buildPlaceDirectory`): a region counts its own
  dealers plus those of every place nested in it, while the API's `subdivision` filter is exact.
  A region page's A–Z list therefore holds the region's own dealers, and says that dealers of the
  places listed above it are on their pages.
- Server markup is deterministic: figures and dates come from the snapshot (dates in UTC), names
  from the generated place tables, and lists are ordered by counts and folded names
  (`compareNames`), never with `localeCompare` or `Intl.Collator`. The Dealers | Auction houses
  switch and the map's panel are the only parts that change after hydration.

## Generated code

- `src/routeTree.gen.ts` is generated by TanStack Router tooling.
- `src/client/**` is generated by OpenAPI tooling.
- If generated types/hooks are wrong, update the source spec/generator and run `pnpm openapi-ts`; do not patch generated output manually.
- `mcp/mcp-tools.json` is synced from the backend's MCP tool snapshot by `scripts/sync_mcp_tools.py` (see `docs/api-contracts.md#mcp-tool-snapshot`).
- The client and partner API reference share the pinned contract at `openapi/swagger.yaml`. Replace that capture deliberately before adopting backend changes, then regenerate both artifacts. See `docs/api-contracts.md` for the adoption checklist, known gaps and DTO mapping rules.

## Forms

- Prefer `react-hook-form` with Zod validation for new/refactored forms unless an existing feature deliberately uses another pattern.

## Effects and state

- Derive values during render when possible.
- Use effects only for external synchronization: browser APIs, subscriptions, analytics, third-party widgets, or imperative integrations.
- Use the `react-useeffect` or `writing-react-effects` skills when touching non-trivial effects.

## Pre-rendering

Exclude any routes that are only accessible through authentication or contain highly personalized content from pre-rendering and indexing.

- Pre-rendering is enabled by default, only apply it to routes where it makes sense
- Use `noIndex: true` in route metadata
- Edit `src/lib/seo/staticPages.ts` to add or remove prerendered pages; `vite.config.ts` reads it

## Indexing (`robots.txt`, sitemap)

- Keep a page out of search results with a `noindex` robots tag, never with a `Disallow` rule: a
  disallowed page cannot be fetched, so its `noindex` goes unseen and it can still be indexed from
  external links. `public/robots.txt` disallows only non-page endpoints (`/api/`).
- Legal pages (imprint, privacy, terms), login, consent settings and every authenticated area are
  `noindex`. Prerendered `noindex` pages set `indexable: false` in `src/lib/seo/staticPages.ts`, which
  leaves them out of `sitemap.xml`.
- robots.txt rules are path-prefix matches and every page carries a language prefix, so a rule that
  must match pages needs one (`/*/…`).
- Search result pages (`/search`) are `noindex, follow` (`followLinks: true`): their
  filter combinations are endless, but crawlers should follow their links to listings and sources.
- The provider directory (`/providers`) is server-rendered on every request, never prerendered, and
  indexable with a canonical URL and hreflang. Its narrowed or paged views (`?q=`, `?country=`,
  `?after=`) are `noindex, follow`, so crawlers reach every provider page through the directory
  without indexing each combination. It is not in `sitemap.xml`, which lists prerendered pages
  only; the footer links it on every page.
- Place pages (`/providers/in/{country}/{region}/…`) are server-rendered, never prerendered, and
  indexable while the place has monitored dealers, with the bare place path as canonical URL and
  hreflang to each language's own slugs (`/de/providers/in/deutschland/bayern`,
  `/en/providers/in/germany/bavaria`; `generateLocalizedHreflangLinks`). A place without dealers,
  a page whose snapshot could not be read, and a narrowed or paged list (`?q=`, `?after=`) are
  `noindex, follow` without hreflang. Every place page carries a BreadcrumbList with the items of
  its visible breadcrumb (`placeHeadMeta.ts`). The directory's country list and map, the region
  lists and the sibling chips link them, so crawlers reach every place with dealers.
- `src/lib/seo/__tests__/robotsTxt.test.ts` keeps robots.txt, the sitemap and route `noindex`
  settings consistent.

### Canonical URLs and trailing slashes

Every page URL has a language prefix and no trailing slash: `/de`, `/de/about-us`,
`/de/products/…`. Canonical, hreflang, `og:url`, sitemap and `llms.txt` URLs use that form, so each
one answers `200` without a redirect.

- Prerendered pages are written as `/de/about-us/index.html`. `assets.htmlHandling` in
  `cloudflare.config.ts` is `drop-trailing-slash`, which serves them at `/de/about-us` and redirects
  `/de/about-us/` there. Do not switch it back to the default (`auto-trailing-slash`), which
  redirects the other way and turns every canonical URL into a redirect.
- `localizedStaticPagePath` in `src/lib/seo/staticPages.ts` names prerendered pages, the language
  root without a slash.
- The domain root `/` redirects each visitor to their language (302); `x-default` hreflang points to
  the English page.

### Sitemaps

`/sitemap.xml` is written at build time from `src/lib/seo/staticPages.ts` (indexable pages only)
and is the only sitemap. Listing pages and source profiles are not in a sitemap: a partial list
(such as the newest listings) does not help at catalogue scale, and a complete one needs a backend
feed (proposal: #1256, aura-historia/backend#2820). Crawlers find listings through links (similar
items, source pages). Source profiles stay out until a public source feed exists (see
`docs/landing-page-prerendering-guidelines.md#public-listing-source-discovery`).

### Structured data (JSON-LD)

Structured data repeats what the page shows; nothing is only machine-readable. Serialize it with
`jsonLdScript` / `serializeJsonLd` from `src/lib/seo/jsonLd.ts`: the router writes script children as
raw HTML, and the helper escapes `<` so listing or source text cannot close the script element.

- Home: Organization and WebSite (which names the site in Google results), the page, and the
  visible FAQ (`src/features/landing/lib/landingStructuredData.ts`). The Organization node lives in
  `src/features/app-shell/lib/siteStructuredData.ts`; the about page reuses it.
- Listing pages (`src/features/product/detail/lib/seo/productJsonLd.ts`): always a Product. It
  has an Offer whenever the listing has a monetary price above zero that can be stated truthfully:
  the current asking price (with the listing's availability), the price it sold at (`SoldOut`), or
  a withdrawn listing's last asking price (`Discontinued`). An asking price stated as a range
  becomes an AggregateOffer with `lowPrice` and `highPrice` instead (none when its lower bound is
  zero); Google accepts it for product snippets, not for merchant listings. The offer names the
  source as `seller` (linked to its profile page) and points to the listing page. `sku` is the source's own listing ID
  when it has 1–50 characters (Google's limit); `productID` is ours. A listing priced on request
  has no offer, so Google reports it as an invalid product snippet; that is accurate and does not
  affect ranking.
- The listing data has no brand, GTIN, condition, ratings, reviews or return policy, so none are
  published; Search Console reports them as optional. Shipping stays out of structured data:
  advertised rates are per item, lot or shipment rather than a delivery price for one order, and
  the viewer's assessment is private (see Listing detail in `docs/design-guidelines.md`).
- Source profiles: a CollectionPage about the source, from its allowlisted public fields.
- Provider directory place pages: a BreadcrumbList with the visible breadcrumb's items, from the
  directory down to the place, each with its URL (`placeBreadcrumbJsonLd`).
- About: see its builder in `src/features/about`. Comparison pages: one generic builder,
  `buildComparisonStructuredData` in `src/features/comparison/lib/comparisonStructuredData.ts`,
  fed by each page's definition (Article plus FAQPage from the visible strings).

### Content Signals

`public/robots.txt` tells every crawler how it may use the site's content, as
[Content Signals](https://contentsignals.org) in the `User-agent: *` group:
`search=yes, ai-input=yes, ai-train=no`. Search engines and AI answers may use the site; AI
training may not, because listing texts and images belong to dealers and auction houses. The file
carries the standard Content Signals policy text, which makes `no` an express reservation of rights
under Article 4 of the EU copyright directive (2019/790).

- Every HTML page repeats the value in a `Content-Signal` response header: Worker-rendered pages get
  it in `src/server.ts`, prerendered pages from `public/_headers`. Cloudflare's Markdown for Agents
  keeps that header on the Markdown it converts a page to; without it, Cloudflare adds a default
  that allows AI training.
- `CONTENT_SIGNAL` in `src/lib/seo/contentSignals.ts` is the value; tests keep robots.txt and
  `public/_headers` equal to it. Change them together, and only as a product and legal decision.
- robots.txt states preferences; Cloudflare enforces them. AI Crawl Control blocks AI training
  crawlers at the edge and must allow search and user-driven agent crawlers, such as `ChatGPT-User`,
  `Claude-User` and `Claude-SearchBot`.
- Keep Cloudflare's managed robots.txt (Bot Preference Sync) off. It prepends its own content signals
  and `Disallow` groups, so this file would stop being the only source.

## Agent discovery

### `llms.txt`

`public/llms.txt` follows the [llms.txt specification](https://llmstxt.org): one H1, a blockquote
summary, unheaded guidance, then H2 sections that contain only `- [name](url): notes` link lists,
with secondary links in a final `## Optional` section. It is served as a static asset with UTF-8
plain-text headers from `public/_headers`, announced by a `rel="describedby"` link in the root route
head and by a comment in `public/robots.txt`.

- Update it when public routes, the public URL patterns it describes, the REST API or MCP endpoints,
  API documentation URLs or partner integration listings change. An MCP host change also needs the
  DNS-AID record in the Cloudflare zone updated (`docs/dns-aid.md`).
- Use absolute HTTPS URLs that avoid redirects where possible; page URLs have no trailing slash
  (see [Canonical URLs](#canonical-urls-and-trailing-slashes)). Prefer Markdown sources (such as `https://docs.api.aura-historia.com/*.md`) over HTML.
- List only public content; never link account, partner, admin or OAuth pages, and keep claims as
  restrained as product copy.
- `src/lib/seo/__tests__/llmsTxt.test.ts` checks the structure and shared links.

### Discovery documents

The backend writes every agent discovery document; the webapp only decides which website paths
publish them. Never write or edit discovery content here. The backend's
[agent discovery contract](https://github.com/aura-historia/backend/blob/develop/docs/agent-discovery.md)
owns the bodies, media types and the environment's URLs.

| Website path | Backend source |
|---|---|
| `/.well-known/mcp/server-card.json` | MCP host, same path |
| `/.well-known/api-catalog` | API host, same path |
| `/.well-known/oauth-authorization-server` | API host, same path; never cached here |
| `/.well-known/ai-catalog.json` and `/.well-known/ard.json` | API `/v1/site-discovery/ai-catalog.json` |
| `/.well-known/poppy.json` | API `/v1/site-discovery/poppy.json` |
| `/.well-known/agent-skills/index.json` and `/.well-known/agent-skills/{name}/SKILL.md` | API `/v1/site-discovery/agent-skills/…` |
| `/auth.md` | API `/v1/site-discovery/auth.md` |

- The table lives in `src/features/agent-discovery/server/agentDiscoveryRoutes.ts`. `src/server.ts`
  answers these paths before TanStack Start, so the root route never locale-redirects them or
  renders HTML. Other paths below `/.well-known/agent-skills/` are a JSON `404` without a backend
  call; skill names must match the Agent Skills name rules.
- `src/worker.ts`, the Worker's `entrypoint` in `cloudflare.config.ts`, must re-export `src/server.ts`. Re-exporting
  `@tanstack/react-start/server-entry` there instead serves TanStack Start's default entry and
  silently skips the forwarding table and the site-wide headers (`src/__tests__/server.test.ts`).
- Deliberately not published: `/.well-known/openid-configuration` (Aura is no OpenID provider for
  agents), `/.well-known/oauth-protected-resource*` (website pages are no protected resources) and
  `/.well-known/acp.json`.
- Forwarding (`agentDiscoveryForwarding.ts`) accepts `GET` and `HEAD` only and sends the backend a
  fresh `GET` without the query or any client header, so cookies and `Authorization` never leave.
  It passes the status, `Content-Type` with its parameters, `Access-Control-Allow-Origin` and, on the
  API catalog, `Link` through unchanged, and the body byte for byte: the skills index pins each
  `SKILL.md` by its `sha256` digest, so never decode, re-encode or reformat a body.
- A backend that is unreachable, times out, redirects or answers `5xx` gets a JSON `502` (`503` when
  the backend answered `503`), never the app's HTML. Backend `4xx` pass through, uncached.
- A `200` is kept in the Workers Cache API for `AGENT_DISCOVERY_EDGE_CACHE_TTL_SECONDS` (300 s, the
  backend's shared TTL), keyed by website path. Every cached document uses the same TTL, so the
  skills index and each `SKILL.md` agree on digests again shortly after a backend release. Clients get
  `public, max-age=0`. The OAuth metadata is never cached here; its `no-store` passes through.
- The API origin is `VITE_API_URL`; the MCP origin is `VITE_MCP_URL` or, by default, the API host's
  `mcp.` sibling (`getMcpBaseUrl` in `src/lib/apiBaseUrl.ts`), so staging and Worker Previews built
  against the stage API use the stage MCP host.
- Every HTML page names the API catalog in a `Link: </.well-known/api-catalog>; rel="api-catalog"`
  header (RFC 9727 §3): `src/server.ts` adds it to rendered pages and `public/_headers` to
  prerendered pages, one rule per language. The root route head links the AI catalog with
  `rel="ai-catalog"`, and `public/llms.txt` links the server card, API catalog, skills index and
  `auth.md`. Add a language's `_headers` rule with the language.
- A new website document needs a row here, a table entry and tests in
  `src/features/agent-discovery/`, and the backend's route. The optional DNS records that point to the
  AI catalog are in `docs/dns-aid.md`.

### WebMCP

Browser agents with [WebMCP](https://webmachinelearning.github.io/webmcp/) get the site's tools on
every page. It is the only discovery piece that runs in the browser. The backend's MCP server owns
the catalogue tools, and the webapp copies none of their definitions by hand. The code lives in
`src/features/agent-discovery/webmcp/`.

- **Registration:** `startWebMcp` looks for `document.modelContext`. Without it, and on the server,
  it does nothing; the older `navigator.modelContext` and `unregisterTool` are not supported. The
  API types come from `webmcp-types`, never from hand-written interfaces. Otherwise it lazy-loads
  `registerWebMcpTools.ts` and registers the tools once per document; aborting its `AbortSignal`
  unregisters them. `getRouter` (`src/router.tsx`) calls it when the client creates the router,
  before hydration. Agents and scanners look for tools on page load, and hydration finishes after
  the `load` event, so a root-layout effect would register them too late. For the same reason the
  site does not use the `use-webmcp-tool` React hook, which registers in an effect. Never register
  tools per route: the navigation tools and the catalogue tools work the same on every page, so
  there is no page context to scope them to. Nothing is rendered, so server markup does not change.
- **Failures:** `registerWebMcpTools` wraps every tool's `execute` once. A browser turns a rejected
  call into a generic failure, so a failed call resolves with `{ error, code }` instead: `error` is
  the message, and `code` is `invalid-arguments`, `not-found`, `failed`, `unavailable` (no valid
  response from the MCP server), or the backend's own error code, such as `NOT_FOUND`, for an
  `isError` result. Any other error gets the generic message "The tool failed" with code `failed`,
  so internal error text never reaches the agent. Only a call the agent cancelled still rejects,
  with the abort reason, whatever error the tool threw.
- **Catalogue tools:** registered from the synced snapshot `mcp/mcp-tools.json` (see
  [API contracts](api-contracts.md#mcp-tool-snapshot)). Every tool whose
  `_meta["aura.historia/access"]` is `public` keeps the server's `name`, `description`,
  `inputSchema` and `readOnlyHint`, and gets `untrustedContentHint: true`, because listing text comes
  from third-party providers and can carry prompt injection. Signed-in tools come later
  ([#1245](https://github.com/aura-historia/webapp/issues/1245)): the MCP server rejects the
  website's Cognito JWTs. Never call `tools/list` at runtime. It is a POST the CDN cannot cache, so
  every page view in a WebMCP browser would invoke the MCP Lambda and use up its small reserved
  concurrency.
- **Calls:** a request goes out only when an agent executes a tool. `callMcpTool` sends one
  anonymous JSON-RPC `tools/call` to `{MCP origin}/v1` under revision `2026-07-28`:
  - There is no `initialize` step. `params._meta` carries the protocol version, client info and
    capabilities.
  - The `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers must match the body; a mismatch
    returns `-32020`.
  - Requests send no cookies or credentials. The agent's cancellation signal aborts the request.

  `callMcpTool` resolves with the result's `structuredContent` and rejects with one of these
  errors, which the agent receives as a failure (see above):
  - `McpToolError`: an `isError` result, with the tool's error code such as `NOT_FOUND` (the first
    text block) and, for `NOT_FOUND` and `CONFLICT`, the backend's explanation as `detail`.
  - `McpInvalidParamsError`: `-32602`, an unknown tool or invalid arguments, usually a backend
    change this repo has not synced yet.
  - `McpProtocolError`: any other JSON-RPC error.
  - `McpTransportError`: no valid JSON-RPC response arrived (a network, CORS or HTTP failure, or
    a malformed answer). The request accepts JSON and event streams, as Streamable HTTP requires,
    but the server answers tool calls with JSON only.
- **Origins:** the MCP server checks `Origin` itself, in addition to gateway CORS. Production admits
  `https://aura-historia.com`; stage admits `https://stage.aura-historia.com` and
  `http://localhost:3000`. On any other page origin, such as a Worker Preview, only the navigation
  tools are registered (`mcpPageOrigins.ts`; keep it in line with the backend's front-door origins).
  A self-hosted MCP server set through `VITE_MCP_URL` is expected to admit the page itself.
- **Navigation tools:** the webapp's own tools are UI actions:
  - `openProductListingPage` (`productListingTitleSlugId`)
  - `openProductListingSearch` (`query`)
  - `openListingSourcePage` (`listingSourceSlugId`)

  They navigate with the router and keep the current language. A full page load would destroy the
  document and the pending call. They resolve with the opened page's absolute URL. They fail
  (`invalid-arguments`, `not-found` or `failed`) on a blank argument, when the page is not found or
  fails to load, or when a later navigation replaced it, and reject when the agent cancels. Their
  descriptions say what the tool does and returns; what an argument is belongs in its schema. `registerTool` rejects duplicate names, so their names start with `open`, a prefix the
  snapshot sync refuses for backend tools.
- Tool descriptions address agents and are written in English, like the backend's, so they are not
  translated. The tools have no `title`.
- To verify a deployment, scan [isitagentready.com](https://isitagentready.com/aura-historia.com)
  and check that `checks.discovery.webMcp` passes.

## Validation

Start with the narrowest relevant checks, then broaden when useful:

- Unit/component tests close to changed code: `pnpm test -- <pattern>` when supported by Vitest.
- Lint/check changed code: `pnpm lint` or `pnpm check` when appropriate.
- Build after routing/SSR/i18n changes: `pnpm build`.
- Ignore E2E tests for now unless the user explicitly asks for them.
