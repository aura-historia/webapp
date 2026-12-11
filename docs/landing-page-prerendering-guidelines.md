# Landing-Page Prerendering Guidelines

Public landing pages may be prerendered, with these exceptions.

## Recently Added Products

- Keep recently added products client-only. Do not embed this frequently changing inventory in prerendered or build-time HTML.
- Prerender a matching skeleton or stable placeholder to reserve layout and avoid layout shift.
- Load current products after mount. Do not turn this exception into a route loader merely to improve first paint.
- Show only listings created at least 24 hours ago (`created[max]`, rounded down to the hour). Translation and embedding run in batches that can take that long, so newer listings may still show original-language text. Keep `useRecentlyAddedProducts` on this cutoff (`LISTING_ENRICHMENT_LAG_MS`, shared with the listing page's translation note) until the backend offers an enrichment-aware listing feed.

## Catalogue Statistics

- Keep the hero stat strip client-only. The public overview counts are recalculated every few hours, so they never go into prerendered or build-time HTML.
- Prerender the strip's skeleton to reserve its height, and load the counts after mount.

## Coverage Chapter

- Keep the coverage chapter's figures and map colours client-only. The coverage snapshot (`providerCoverageQueryOptions`, shared with the provider directory) changes independently of a deployment, so no monitored count or colour goes into prerendered or build-time HTML, and the lead names no figure.
- Prerender the text, the figures' skeleton and the map's outlines (build-time SVG paths). `CoverageSection` reads the snapshot only after hydration (`useHydrated`), so the browser's first render matches the prerendered HTML even when the cache already holds a snapshot.
- Reserve the figures' row (a figure and two label lines) and the teaser footnote's line, so the figures and colours arrive without a layout shift. A failed read leaves the figures out and the outlines plain.

## Public Listing-Source Discovery

- `/$lng/search/shops` only redirects (301) to the provider directory, `/$lng/providers`, keeping `q`; the directory is server-rendered on every request, never prerendered.
- Keep `/$lng/providers/$shopSlugId` as request-time SSR with the exact public slug lookup; `/$lng/shops/$shopSlugId` and the place URLs from before `/providers/in/` only redirect (301). The source set is dynamic and the public API does not provide a build-time sitemap feed.
- Keep those dynamic profiles out of the static sitemap until a public source sitemap is available. Never enumerate sources through admin search to build public pages.
- Do not render source totals, dealer or auction classifications, partner status, addresses, or private operator details; they are absent from the public source contract.

## Review

- Confirm prerendered HTML contains no product inventory that must wait for the next deployment to refresh.
- Keep the client result and prerendered placeholder structurally compatible.
