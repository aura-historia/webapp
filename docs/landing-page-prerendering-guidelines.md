# Landing-Page Prerendering Guidelines

Public landing pages may be prerendered, with these exceptions.

## Hero Catalogue Wall

- Keep the catalogue wall client-only. Its listings change hourly, so no listing, image or price goes into prerendered or build-time HTML. The prerendered hero is the copy and the search on the grain and hairline grid.
- Load the showcase (`getHeroShowcase`) after hydration, never in a route loader. The server function fetches listing data only and keeps it at the edge per language, currency and query list (an hour when complete, a minute when a step or the countries are missing); images load from the provider in the browser.
- Reserve the wall's room in the prerendered HTML: from 768px the hero keeps the same bottom padding with or without the wall, which is positioned behind the copy; on phones a skeleton holds the row's and the control's height until the row arrives. Only Save-Data or a failed load collapses the phone row, as a failed read collapses the stat line.
- Keep only titles in the page language (`selectHeroShowcaseListings`), so a listing whose translation is still pending never shows an original-language title.

## Catalogue Statistics

- Keep the hero stat line client-only. The public overview counts are recalculated every few hours, so they never go into prerendered or build-time HTML.
- Prerender the line's skeleton to reserve its height, and load the counts after mount.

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
