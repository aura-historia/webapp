# API Contracts

Apply this guide when generating the API client, adopting backend contract changes, or mapping
API DTOs into app models. Partner ingestion is covered in [partner integration](partner-integration.md);
admin workflows in [admin workflows](admin-workflows.md).

## Pinned contract and generation

- `pnpm openapi-ts` generates `src/client/**` and the public partner reference
  (`public/partner-products.openapi.json`) from the same pinned contract, `openapi/swagger.yaml`.
  Generation never fetches a moving contract. Never hand-edit either output.
- The pinned capture is the complete backend `docs/swagger.yaml` at `develop`
  `f284deea45ad98c370da925c326ef97eeffb8dbd` (2026-12-16; its last contract change is
  [backend#3412](https://github.com/aura-historia/backend/pull/3412)). Git blob
  `7ed5a00c993d8f27a283dd5718f9d9c7edd2ebf7`; file SHA-256
  `a19eb7da9d3182478c00375a93254053f002741724e15bac6c8acddd98602826`; canonical parsed-JSON
  SHA-256 (recorded as `x-source-contract-sha256` in the partner reference):
  `b92bfc24a6f9d1a93264002bc3170d138a8320cac030a3fb8e7be4d09aaf0eed`. It replaces the
  `d2eb0785` capture (2026-12-12).
- Every REST operation lives under `/v1/...` on `https://api.aura-historia.com` (production) and
  `https://api.stage.aura-historia.com`; `/api/v1/...` is gone without aliases
  ([backend#2216](https://github.com/aura-historia/backend/issues/2216)). The generated client and
  every hand-built backend URL (OAuth approval and the broker's authorize, token and revoke calls, the similar-listings
  `Location` check, partner examples) use `/v1`. Webapp-owned `/api/...` routes, such as
  `/api/oauth/authorize/approve`, the OAuth client redirect broker and `/api/oauth/broker/woocommerce/*`, are this app's own routes and
  keep their paths. Release this webapp only with or after a backend that serves `/v1`.
- **Similar listings `202` carries a `Location` that browsers cannot read.** The API leaves
  `Location` out of `Access-Control-Expose-Headers` (checked 2026-11-27), so `useSimilarProducts`
  sees no polling location for a listing whose embedding is still pending. It then polls by
  repeating the initial request, which is the same endpoint, and follows `Location` only when
  it can read a safe one (#1386). Exposing `Location` is a backend change.
- Without `VITE_API_URL` the app calls the production API (`getApiBaseUrl`); each deployment
  sets its environment's API URL explicitly.
- **Admin listing-source `PATCH` can change the ingestion methods.** The swagger description of
  `adminUpdateListingSource` says a replacement `ingestionConfiguration` "must match the
  ListingSource ingestion methods", but the backend does not enforce that: it derives the source's
  methods from the submitted list (checked against backend `develop` at `60ed39f`, 2026-11-15).
  It rejects a repeated method and a WooCommerce entry without a secret unless WooCommerce is
  already configured (`400`), and accepts an empty list (no methods). The edit form therefore
  adds and drops methods (`buildUpdateAdminListingSourceData` only guards those two rejections).
  Treat the sentence as stale until the backend corrects it. A duplicate Shopify domain answers
  with the same `409 CONFLICT` as a concurrent edit, so the form cannot tell them apart and
  reports both as "changed elsewhere".
- Changes against the previous pin (`d2eb0785`, 2026-12-12), with their decisions
  ([#1518](https://github.com/aura-historia/webapp/issues/1518)):
  - **Content notice decisions** ([backend#3366](https://github.com/aura-historia/backend/issues/3366)):
    new `adminDecideContentNotice` (`POST /v1/admin/content-notices/{id}/decision`, scope
    `content-notices:write`, which joins the access-token scopes in the administrator group) with
    `outcome`, `rejectionReason` (required for `REJECTED`, refused for `APPROVED`, 1–5,000
    characters after trimming) and `expectedVersion`. `ContentNoticeStateData` gains `APPROVED`
    and `REJECTED`; the search takes a `state` filter; the detail carries `decision`,
    `decisionEmail` and `removal` (`inForce`, `listingJob`), and its current source a `lifecycle`.
    The overview's notice counts gain `approved` and `rejected`. Adopted: see "Content notice
    review" in [admin workflows](admin-workflows.md#content-notice-review). The overview still shows
    the open count only.
  - **Listing-source withdrawal and reinstatement**
    ([backend#3364](https://github.com/aura-historia/backend/issues/3364)): new
    `adminWithdrawListingSource` and `adminReinstateListingSource` with `expectedVersion`; sources
    carry a required `lifecycle` (`ACTIVE`, `WITHDRAWN`), and the admin detail a `version`,
    `withdrawal` and `listingJob`; the admin search takes a `lifecycle` filter. Creating or
    approving a source whose site a withdrawn source lists answers `409 LISTING_SOURCE_WITHDRAWN`,
    which the forms report as their usual conflict. Adopted: see "Listing-source withdrawal" in
    [admin workflows](admin-workflows.md#listing-source-withdrawal).
  - **Product listing takedown** ([backend#3365](https://github.com/aura-historia/backend/issues/3365),
    [backend#3399](https://github.com/aura-historia/backend/issues/3399)): new
    `takeDownAdminProductListing` and `liftAdminProductListingTakedown`; `getAdminProductListing`
    returns `AdminProductListingInspection` with an optional `takedown`. Restoring a taken-down
    listing answers `409 PRODUCT_LISTING_TAKEN_DOWN`, and lifting or restoring a listing of a
    withdrawn source `409 LISTING_SOURCE_WITHDRAWN`. Public reads answer `404` while a takedown
    stands, which the listing page already shows as not found. Adopted: see "Product listing
    administration" in [admin workflows](admin-workflows.md#product-listing-administration).
  - **Map points for dealer provider profiles**
    ([backend#3352](https://github.com/aura-historia/backend/issues/3352)): a dealer's location
    default may return a point for a site with any role but `CORRESPONDENCE`. Adopted as is: the
    provider map already names a site without business premises ("headingSite").
  - Descriptions only: geography attribution may be met by a link in the terms (backend#3344),
    history titles are shown in normalized form (backend#3407).
- Changes against the previous pin (`f97ace92`, 2026-12-09), with their decisions
  ([#1383](https://github.com/aura-historia/webapp/issues/1383)):
  - **Listing geography on listing details**
    ([backend#3354](https://github.com/aura-historia/backend/issues/3354)): the `item` of
    `getProductListing` and `getProductListingByTitleSlug` carries an optional `geography`
    (`ListingGeographyData`: `locationId`, `basis`, `referenceRelease`, `country`, `subdivision`;
    never `point`, `precision` or `distanceKm`). Additive. Decisions: `mapToProductListingDetail`
    maps it with `mapToListingGeography` (an unknown basis or release drops it), and the listing
    page shows it under the provider name (see "Provider location" in
    [design guidelines](design-guidelines.md#listing-detail)); the route loader resolves its
    places on the server. The collection details of the watchlist, saved-search matches and the
    auction catalogue carry it too, but `mapPersonalizedProductListingDetails` leaves it unmapped,
    so their cards keep showing a place only on geographic searches.
  - **Advertised inventory at subdivision or country level**
    ([backend#3189](https://github.com/aura-historia/backend/issues/3189)): location-default
    `advertisedInventory` evidence takes an optional `granularity` (`SITE`, the default,
    `SUBDIVISION` or `COUNTRY`), and responses state it. Not adopted: see "Location-default
    granularity" under [Known gaps and decisions](#known-gaps-and-decisions). Listing geography of
    a coarser source has no point, which the result cards' facts line already handles.
  - **Newsletter confirmation sent after the request**
    ([backend#2964](https://github.com/aura-historia/backend/issues/2964)):
    `putNewsletterSubscription` answers `400 BAD_BODY_VALUE` with `source.field` `email` for an
    address the email provider cannot reach (display text, spaces, non-ASCII before the `@`),
    and no longer `503`/`500` for email provider failures. Adopted as is: the newsletter form
    shows the generic `apiErrors.BAD_BODY_VALUE` message. Account emails are returned with an
    international domain in punycode, which the account pages and navigation show in Unicode
    (`formatEmailForDisplay`); the sign-up refusals that came with it (non-ASCII before the `@`, a
    domain not in punycode, an unlinked Google sign-in) were adopted by
    [#1485](https://github.com/aura-historia/webapp/issues/1485) (`normalizeEmail`,
    `preSignUpRefusal`).
  - **Sign-up refuses disposable email addresses**
    ([backend#3360](https://github.com/aura-historia/backend/issues/3360), a Cognito pre-sign-up
    trigger change, so not in the pinned swagger): a domain, or a parent domain, on the backend's
    disposable list is refused for a native sign-up and a first Google or Facebook sign-in, with
    `disposable email addresses are not accepted` inside Cognito's `PreSignUp failed with error …`
    text. Adopted by [#1525](https://github.com/aura-historia/webapp/issues/1525):
    `preSignUpRefusal` reads it as an address refusal, so native sign-up shows
    `auth.errors.emailDisposable` on the email field and a federated sign-in returns to the
    sign-up step with `refused=disposableEmail` (`auth.federated.emailDisposable`). The form does
    not check the domain itself: the backend's list is the authority and is refreshed monthly.
  - **Provider slug `in` reserved**
    ([backend#3337](https://github.com/aura-historia/backend/issues/3337)): descriptions only; no
    provider can take the slug of the directory's `/providers/in/` routes.
- Changes against the pin before (`be4bd0a1`, 2026-12-06), with their decisions
  ([#1474](https://github.com/aura-historia/webapp/issues/1474)):
  - **Total and monitored filter for the public provider search**
    ([backend#3291](https://github.com/aura-historia/backend/issues/3291)):
    `searchPublicListingSources` accepts `ingested` and every page carries a required `total`,
    the exact number of matching sources on all pages. Additive. Decisions: the provider
    directory always sends `ingested=true`, so it lists and counts only sources with at least one
    ingestion method, like the coverage (see [Provider directory](#provider-directory));
    `mapPublicListingSourcePage` maps `total` and fails closed on a negative or non-integer one.
    The shop search, the merchant filters and the partner application source search send no
    `ingested` and do not read `total`; the public overview keeps its own rule (sources with live
    listings) and is unchanged.
  - **Public coverage** ([backend#3292](https://github.com/aura-historia/backend/issues/3292),
    [backend#3295](https://github.com/aura-historia/backend/issues/3295)): new anonymous
    `GET /v1/listing-sources/coverage` (`getPublicListingSourceCoverage`, schema
    `PublicListingSourceCoverageData`) counts the monitored sources by type, in total, per
    country and per subdivision, with `withoutCountry` and `withoutSubdivision`, from one snapshot
    at `asOf`; a country with an administrators' estimate carries `estimatedEligible` per type and
    `estimatedAt`, and is listed even without a source. Decisions: `mapToListingSourceCoverage`
    (`src/data/internal/shop/ListingSourceCoverage.ts`) maps it with counts keyed by
    `ListingSourceType` and fails closed on a missing part, a negative or non-integer count, an
    unknown code, a subdivision outside its country, codes out of order or repeated, parts that do
    not add up to their whole (countries plus `withoutCountry` to `total`, subdivisions plus
    `withoutSubdivision` to their country), an estimate without its time or the reverse, an
    estimate without an estimated type and one above 1,000,000. `estimatedCoverageShare` gives the
    share covered, unclamped (it can exceed 1), and none for an estimate of 0 or none.
  - **Administrator coverage estimates** (backend#3295): new `adminListListingSourceCoverageEstimates`,
    `adminPutListingSourceCoverageEstimate`, `adminDeleteListingSourceCoverageEstimate` and
    `adminDeleteListingSourceCoverageEstimateType`. Generated only: no admin screen maintains
    estimates yet, and the public coverage never carries the administrators' note.
  - **`PublicListingSourceData` place and type:** `type`, `country` and `subdivision`
    (backend#3185, generated only until now) are mapped by `mapPublicListingSource`. An unknown
    type, a code outside the pinned ISO release and a subdivision of another country than the one
    sent are omitted, not coerced; a subdivision without a country is kept, as the backend
    locates such sources.
  - Description-only: saved-search hard requirements
    ([backend#3288](https://github.com/aura-historia/backend/issues/3288)) on
    `createUserSearchFilter` and the match preview, and the admin saved-search overview's
    `intentTranslation`. No client change.
  - Release the provider directory with or after a backend that serves this capture: an older one
    answers `ingested` with `400` and has no coverage route.
- The MCP tool snapshot is re-synced to the same commit (see "MCP tool snapshot").
- Changes adopted with the `be4bd0a1` capture (against `b8e2e903`, 2026-12-04), with their decisions:
  - **Administrator read access to every user's search filters**
    ([backend#3263](https://github.com/aura-historia/backend/issues/3263),
    [#1460](https://github.com/aura-historia/webapp/issues/1460)): new
    `GET /v1/admin/search-filters` (`adminSearchSearchFilters`, schema `AdminSearchFilterPage`) and
    `GET /v1/admin/search-filters/{userSearchFilterId}` (`adminGetSearchFilter`), both read-only,
    administrator only (delegated tokens also need `search-filters:read`) and `no-store`. The list
    takes `userId`, `state`, `sort` (`created`, `updated`), `order`, `size` (1–100, default 21) and
    the opaque `searchAfter`, which is bound to the filters, sort and order; there is no total.
    Items are `UserSearchFilterData`. Additive. Decisions: consumed by the saved-search directory
    (see [admin workflows](admin-workflows.md#saved-search-directory)); items map through
    `mapToInternalUserSearchFilter`. The detail's `Content-Language` and `Last-Modified` headers are
    not read: the body already carries `updated`, and the saved search's language is not shown.
- The MCP tool snapshot of the `be4bd0a1` commit is unchanged (`--check` passed), so it was not
  re-synced.
- Changes adopted with the `b8e2e903` capture (against `21d23513`, 2026-12-02), with their decisions:
  - **Daily history in the admin overviews**
    ([backend#3257](https://github.com/aura-historia/backend/issues/3257),
    [#1449](https://github.com/aura-historia/webapp/issues/1449)): the five section overviews
    (`getAdminUserOverview`, `getAdminSearchFilterOverview`, `getAdminWatchlistOverview`,
    `getAdminListingSourceOverview`, `getAdminProductListingOverview`) gain a required `history`
    and accept `historyDays` (1–365, default 30; anything else is `400
    BAD_QUERY_PARAMETER_VALUE`); `getAdminOverview` gains a required `trends` of the last 30
    days. Each is a range (`from`, `to`: closed UTC days, `to` the day before the read) and the
    recorded `days`, oldest first, each with `day` and `asOf`. Levels are counted at `asOf`, flows
    count what was created within the day and still existed then. Nothing is backfilled, and a
    day that was not recorded is missing, not zero. Additive; `schemaVersion` stays `1`.
    Decisions: `mapHistory` (`src/data/internal/admin/AdminHistory.ts`) and the daily mappers
    (`AdminDailyStatistics.ts`, the trends in `AdminOverview.ts`) fail closed, like the live parts,
    on a day that is no calendar day, days out of order, repeated or outside the range, `from`
    after `to`, an unreadable `asOf`, negative or non-integer counts, shares outside 0–1, an
    unknown run status or measurement, and parts that do not add up to their total (tiers,
    states, types, lifecycle, active users per tier in every window) where the contract says they
    do. `activeByMatchingEvidencePolicy` is not checked against the active total, since the
    contract does not say it adds up. A response without `history` (or `trends`) fails like any unreadable response. An empty `days` is valid and shown as "No days recorded
    yet". The Statistics views request `historyDays` 30, 90 or 365 from the URL (`?historyDays=`,
    with the grouping in `?group=week|month`; defaults are left out) and key their query by it,
    keeping the previous range on screen while another loads (not after a `401`/`403`); a range change on the same page does not wait for the read in the loader. Weeks (Monday to Sunday) and
    calendar months are grouped in the browser: flows are summed, levels take the period's last
    recorded day, and per-day counts that cannot be added up across days (active users that day,
    sources with new listings, the day's matching run) are averaged per recorded day. A day
    recorded more than an hour after it ended is marked as late. Product listing totals are
    labelled estimated once a recorded total reaches 100,000, as the live counts are; coverage
    shares carry each day's `measurement`. Release this webapp with or after a backend that
    serves this capture: an older one sends no `history` or `trends`, and the pages then show
    their errors.
- The MCP tool snapshot of the `b8e2e903` commit is unchanged (`--check` passed), so it was not
  re-synced.
- Changes adopted with the `21d23513` capture (against `dd5d9465`, 2026-11-29), with their decisions:
  - **Active users in the admin user overview**
    ([backend#3196](https://github.com/aura-historia/backend/issues/3196),
    [#1440](https://github.com/aura-historia/webapp/issues/1440)): `getAdminUserOverview` gains a
    required `activity` part (`AdminUserActivityData`): `active` and `activeByTier`
    (`AdminActiveUsersData`, `AdminActiveUsersByTierData`) count the users active today and in the
    last 7 and 30 days. A user is active on a day when a request was authenticated as them (web
    app session or any Aura access token, including integrations acting for them). The windows are UTC
    calendar days ending with the read's day, today included, not the 24, 168 and 720 hours of the
    other parts; only each user's last active day is stored, so it is a snapshot, not a history.
    Additive; `schemaVersion` stays `1`. Decisions: `mapToAdminUserOverview` maps it as
    `activity` with the day windows (`AdminDayWindowCounts`: `today`, `last7Days`, `last30Days`) and
    fails closed, like the other parts, on a missing part or tier, negative or non-integer counts,
    a shorter window counting more than a longer one, tiers that do not add up to `active` in every
    window, and `active.last30Days` above `accounts.total`. Users · Statistics shows it as the
    "Active users" block: the three windows with their share of all users, the windows per tier and
    the 30-day share of each tier, each day window labelled as UTC days. Until recording has run
    7 and 30 days, those windows undercount; the page does not say so. Release this webapp with or
    after a backend that serves this capture: an older one sends no `activity`, and the page then
    shows its error.
- The MCP tool snapshot of the `21d23513` commit is unchanged (`--check` passed), so it was not
  re-synced.
- Changes adopted with the `dd5d9465` capture (against `16ac2192`, 2026-11-29), with their decisions:
  - **Admin user, saved-search and watchlist overviews**
    ([backend#3192](https://github.com/aura-historia/backend/issues/3192),
    [#1413](https://github.com/aura-historia/webapp/issues/1413)): new
    `GET /v1/admin/users/overview` (`getAdminUserOverview`, all live),
    `GET /v1/admin/search-filters/overview` (`getAdminSearchFilterOverview`, live plus the stored
    `matchStatistics`) and `GET /v1/admin/watchlist/overview` (`getAdminWatchlistOverview`, live
    plus the stored `alerts`), with the same access, `no-store` and problems as the other section
    overviews. `getAdminOverview` adds `users.withMarketingConsent`, `users.signupsLast7Days`,
    `searchFilters.active` and `watchlist.activeEntries`; `getAdminListingSourceOverview` adds
    `sources.withoutIngestionMethod` and `sources.methodAssignments`; `getAdminProductListingOverview`
    adds `counts` (the overview's `productListings`, estimated above about 100,000 listings) and
    `coverage.byAvailability`. Decisions: `mapToAdminUserOverview`, `mapToAdminSearchFilterOverview`
    and `mapToAdminWatchlistOverview` (`src/data/internal/admin/`) apply the statistics checks
    above and also reject windows where a shorter one counts more than a longer one, more users
    with both features than with one (the "only" parts are derived), an integration without a
    `host`, and a matching run status other than `RUNNING`, `COMPLETED` or `INTERRUPTED`. An
    integration is identified by its verified `host`; its self-asserted `name` is only ever shown
    quoted under the host. `usersAtQuota` is shown as sent; for the watchlist the API counts `0` for a
    tier without a limit, and the client does not guess the limits. Entries of the "by …" lists
    must count at least one, as the contract says. The catalogue `counts` are labelled exact or
    estimated by `measurement`, which switches to `SAMPLE` at the same size. The stored parts are optional and their
    absence is "Not calculated yet". The overview no longer maps or shows `methodAssignments`;
    Listing sources · Statistics shows them from its own endpoint, and Product listings · Statistics
    shows `counts` and the availability shares from its own. The query keys sit under the
    overview's key.
  - **Provider location on the public profile** (backend#3186, breaking for `GET
    /v1/party-locations`): `PublicPartyLocationData` drops `label` and adds required `roles` and an
    optional `attribution`; `getPublicListingSourceBySlug` returns `PublicListingSourceProfileData`,
    the card plus an optional `location`. Decisions: `mapToPublicPartyLocation` no longer maps a
    label (nothing showed it) and maps `roles`, dropping values it does not know. The profile
    `location` is mapped by `mapPublicListingSourceProfile` for the provider page (#1382): roles in
    display order, unknown ones dropped; the country derived from the subdivision when it is
    missing, a contradicting subdivision dropped, and a location without either dropped; the point
    kept only with `PREMISES` precision and never on a correspondence-only site. Which other
    sites get a point is the backend's rule: business premises, and for a dealer any site that can
    hold its stock (backend#3352). `attribution` is not mapped: the
    terms link the attribution page (see "Geodata attribution" below).
  - **Public listing source filters** (backend#3185): `searchPublicListingSources` accepts
    repeatable `type` and single `country` and `subdivision`, and `PublicListingSourceData` carries a
    required `type` and optional `country` and `subdivision`. Generated only: the provider search
    and `mapPublicListingSource` do not use them yet.
- The MCP tool snapshot is re-synced to the same commit (see "MCP tool snapshot").
- Changes adopted with the `16ac2192` capture (against `97f4d03d`, 2026-11-23), with their decisions:
  - **Admin ListingSource and ProductListing overviews**
    ([backend#3181](https://github.com/aura-historia/backend/issues/3181),
    [#1408](https://github.com/aura-historia/webapp/issues/1408)): new
    `GET /v1/admin/listing-sources/overview` (`getAdminListingSourceOverview`) and
    `GET /v1/admin/product-listings/overview` (`getAdminProductListingOverview`), both admin-only,
    `admin-overview:read` for delegated credentials, `no-store`, and the admin overview's problems.
    Decisions: `mapToAdminListingSourceOverview` and `mapToAdminProductListingOverview`
    (`src/data/internal/admin/`) accept `schemaVersion` 1 only and reject negative or non-integer
    counts, negative or non-finite means and percentiles, shares outside 0–1, an unreadable `asOf`
    and a `measurement` other than `EXACT`/`SAMPLE`; the query then fails as "could not be
    loaded" rather than mislabel a figure. `listingStatistics` is optional and its absence is the
    "Not calculated yet" state. Fractional medians and P90s are kept. Countries stay the API's
    codes; a code the vendored ISO list does not know is shown as the code and is not a directory
    link. The Listing sources and Product listings Statistics views show only what these two
    endpoints return; they do not read `GET /v1/admin/overview` for its ingestion-method,
    lifecycle or availability counts, which stay on the overview until the section endpoints
    carry them. The query keys sit under the overview's key, so overview invalidations refresh
    them too.
  - **Parties the caller may manage** (backend#3174): `GET /v1/me/parties`
    (`getMyManagedParties`) lists the Parties whose locations the caller may manage, with the
    access basis (`PARTNERSHIP_MEMBER`, `LOCATION_GRANT`). Decision: the partner dashboard's
    Locations page (#1084) reads it as context only (`useManagedParties`: viewer-scoped
    `managedParties` root, `no-store`, no retries, nothing cached after the page). The location
    endpoints stay authoritative: a `?organization=pty_…` link opens that Party even when the
    list leaves it out, and a `401`/`403`/`404` from them removes everything loaded for it.
    Administrator authority is not enumerated, so administrators reach other Parties through the
    admin organization page.
  - **Operator Party on administered ListingSources** (backend#3175): every
    `getMyListingSources` item carries a required `operatorPartyId`. Decision:
    `mapToOwnListingSource` keeps it when it is a valid Party TypeID (context only, never proof of
    authority); the partner Providers page uses it to offer the operator's active locations as a
    provider's default location ([#1087](https://github.com/aura-historia/webapp/issues/1087)).
  - **Saved-search matches are never hidden** (backend#3176): `userState.searchFilter.hidden` is
    always `false` and `deprecated`; the plan wording and limits were already aligned in #1404.
    Search, availability and similar-listing descriptions changed with the backend behaviour of
    2026-11-23 and 2026-11-24 and need no client change.
  - **Shipping is adopted** ([#1118](https://github.com/aura-historia/webapp/issues/1118)) with
    shared models (see **Shipping** under **Mapping boundaries** and the audit table under **Known
    gaps and decisions**). The shipping operations and schemas have been in the capture since
    `9c9204dfce`, with the collection/detail split of backend#2444 since `e7c8d0e393`; this capture
    changes only their descriptions (matches are no longer hidden, so shipping is omitted only for
    withdrawn listings).
- The MCP tool snapshot is re-synced to the same commit (see "MCP tool snapshot").
- Changes adopted with the `97f4d03d` capture (against `7a96cc88`, 2026-11-18), with their decisions:
  - **Asking-price ranges** ([backend#3107](https://github.com/aura-historia/backend/issues/3107),
    [#1378](https://github.com/aura-historia/webapp/issues/1378)): `ProductListingPriceData` and
    `AdminProductListingPrice` gain `ProductListingPriceRangeData`
    (`{ type: "RANGE", currency, min, max }`, minor units, `min` below `max`). History main prices
    can be `RANGE`, and their `display` (`ProductListingHistoryMainPriceDisplayData`) now carries
    `type`, with `min`/`max` for a range; estimate displays are unchanged. A converted range whose
    bounds round to one amount arrives as `MONETARY`. Decisions: `ListingPrice` adds
    `RangeListingPrice`; `mapListingPrice` and the history mapper switch on `type` and never read
    `amount` from another kind. A kind they do not know is the unknown price: `null` for listings
    and notifications, `{ type: "UNKNOWN" }` in history (shown as "Price unknown", never as "Not
    provided"). A main-price `display` without `type`, as backends before this capture send it, is
    read as a single amount. `formatListingPrice`
    and `formatPriceRange` render `€1,000.00 – €1,500.00` in the user's locale with the currency's
    minor-unit exponent, so every card, the detail summary and notifications show ranges. The
    history timeline formats ranges and their projections. The chart plots single amounts only: a
    range is a gap in both the source and the requested-currency series (a range collapsed to one
    amount is plotted), and a note under the chart says ranges are listed in the history. Cards and the
    phone action bar let a range wrap after its dash instead of truncating or overflowing it. A
    notification percentage needs a single amount on both sides, so a change to or from a range has
    none. JSON-LD states a range as an `AggregateOffer` with `lowPrice`/`highPrice`. The admin edit
    form offers "Range" (lower and upper bound in one currency) and blocks `min >= max` before the
    API's `400`, so a stored range is never saved as a single price. The partner PATCH example shows
    a range. Search filters need no request change: `price[min]`/`price[max]` match a range listing
    when it overlaps, and search has no price sort, so the ranking disclosure is unchanged.
  - **Search-filter PATCH null rules** ([backend#3096](https://github.com/aura-historia/backend/issues/3096)):
    `PatchProductListingSearchData` documents that `language`, `currency`, `productQuery`,
    `listingSourceId` and `excludeListingSourceId` reject `null` (they always did) and that `[]`
    clears a source restriction; `auctionId` is now marked nullable. Decision: an update without
    included sources now sends `listingSourceId: []` instead of `null`, which the backend rejected
    with `400`; the other members were already sent as values or omitted.
  - **Signed webhooks** (backend#3023, backend#3024): `postStripeSubscriptionWebhook` and
    `postShopifyWebhook` are server-to-server endpoints signed by Stripe and Shopify; generated
    only. The `429 REQUEST_RATE_LIMITED` description (backend#3027) needs no client change: errors go
    through `mapToInternalApiError`.
  - Release this webapp with or after a backend that serves this capture: an older backend rejects
    a `RANGE` written by the admin form. Reads accept both, including history projections without
    `type`.
- The MCP tool snapshot of the `97f4d03d` commit was unchanged (`--check` passed), so it was not
  re-synced then.
- Changes adopted with the `7a96cc88` capture (against `8c678cb`, 2026-11-16), with their decisions:
  - **Anonymous reports of illegal content and the role `OTHER`**
    ([backend#3011](https://github.com/aura-historia/backend/issues/3011)): `name` and `email` of
    `SubmitContentNoticeData` are optional (and nullable) for `submitterRole: ILLEGAL_CONTENT_REPORTER`
    (DSA Recital 50, Art. 16(2)(c)); every other role still gets `400
    CONTENT_NOTICE_CONTACT_REQUIRED` without them. A notice without `email` gets no receipt, and its
    `429` limit counts notices without an address per target, always with a 24-hour `Retry-After`.
    `submitterRole` gains `OTHER` for anyone else, which must give name and e-mail and may not opt
    out. Decisions: the form marks name and e-mail optional only for "I want to report illegal
    content" and leaves blank ones out of the request; it adds the role "None of these"; a `429`
    without an e-mail says the limit is per content; the confirmation without an e-mail says that
    no confirmation or decision can be sent. The admin content-notice DTOs make the submitter's name,
    e-mail and receipt optional (generated only).
  - **Address suggestions** ([backend#3014](https://github.com/aura-historia/backend/pull/3014)):
    `POST /v1/address-suggestions` (`suggestAddresses`) takes `{ query, language }` (3–200
    characters after trimming) and returns up to five `{ placeId, label, kind }` plus an
    `attribution`; signed-in first-party users only, 60 per minute and 600 per UTC day,
    `429` with `Retry-After`, `503` on a provider outage, always `no-store`. Address and
    Party-location writes accept an optional `placeId`; the backend still resolves after the
    write, so `resolution.status` keeps `PENDING` and its other values. Decisions: the saved
    addresses editor searches as the user types (`useAddressSuggestions`: 300 ms debounce, the
    next query aborts the previous request, nothing in the query cache, no request after a
    complete `ADDRESS` pick or before a prefilled address is edited, a `429` pauses until
    `Retry-After`, any other failure falls back to typing). `AddressSuggestion.ts` maps the
    list (an unknown `kind` becomes `OTHER`; the list's `attribution` is not mapped). `UserAddressInput.placeId` is sent only while
    the text still equals the picked label; editing the text drops it. Party-location writes send
    `placeId` the same way (#1084): only with `geography.addressText`, never with a position, and
    on a correction also when a new pick keeps the text unchanged. The UI shows no background status: `PENDING` shows no
    location, every status other than `ACCEPTED` shows "Not located" with a prompt to pick a
    suggestion. The privacy policy and `privateAddress` disclosure describe the processing
    (see [privacy alignment](privacy-policy-alignment.md#geography)).
  - **Estimated admin overview listing counts**
    ([backend#3007](https://github.com/aura-historia/backend/pull/3007)): from about 100,000
    listings the `productListings` counters are estimates and the overview can return `503`
    until statistics exist. Description only; the overview already shows its failure state on
    `503`.
- Changes adopted with the `8c678cb` capture (against `1be95314`, 2026-11-14), with their decisions:
  - **Content notices** ([backend#2934](https://github.com/aura-historia/backend/issues/2934),
    [backend#2938](https://github.com/aura-historia/backend/issues/2938),
    [backend#2939](https://github.com/aura-historia/backend/issues/2939),
    [backend#2958](https://github.com/aura-historia/backend/issues/2958)): `POST
    /v1/content-notices` (`submitContentNotice`) takes a notice about one `PRODUCT_LISTING` or a
    whole `LISTING_SOURCE`, without an account (an optional bearer is sent when signed in). `202`
    has no body, also for an identical resubmission within 24 hours, so retrying is safe; `400`
    names the field as a JSON pointer in `source.field`; `404` means the target is gone or
    withdrawn; `429` means 10 notices from the address in 24 hours. Every stored notice gets one
    receipt e-mail in `language`. Decision: the public form at `/{lng}/content-notice`
    (`features/content-notice`, #1326) sends the IDs from the page data, never URLs, and maps
    field errors back onto the form (see [design guidelines](design-guidelines.md)).
  - **Admin content notices** (`GET /v1/admin/content-notices`, `GET
    /v1/admin/content-notices/{contentNoticeId}`, [backend#2940](https://github.com/aura-historia/backend/issues/2940),
    [backend#2941](https://github.com/aura-historia/backend/issues/2941)) and the overview's
    required `contentNotices` counts ([backend#2942](https://github.com/aura-historia/backend/issues/2942)):
    the admin review queue at `/{lng}/admin/content-notices` (#1357) reads them (see
    [admin workflows](admin-workflows.md#content-notice-review)), and the overview shows
    `contentNotices.total` as a Totals tile and maps the known `contentNotices.byState` keys into a
    panel, ignoring new ones.
  - **New access-token scope `content-notices:read`** for the admin reads: added to
    `ACCESS_TOKEN_SCOPES` in the administrator-only group with its label and description, so token
    and consent screens can show it.
  - **Search-filter quota wording**: descriptions now say Ultimate allows 20 active filters and that
    only active filters count, matching #1342. Description only.
- Changes adopted with the `1be95314` capture (against `338af42f`, 2026-11-13), with their decisions:
  - **Admin listing-source search filters by country**
    ([backend#2966](https://github.com/aura-historia/backend/pull/2966)): `GET
    /v1/admin/listing-sources` accepts an optional `country`, an uppercase ISO 3166-1 alpha-2
    code, and returns only sources located there (their active default location with business or
    inventory evidence; the backend owns the derivation). Decision: `AdminListingSourceFilters`
    carries `country?: CountryCode`, read from the `country` URL parameter through
    `parseCountryCode` (anything else means no filter) and sent unchanged. The listing sources
    "All filters" panel offers it as a Country select of every country by localized name, with
    "Any country" for none; its chip shows the country name. Release with or after backend#2966:
    an older backend ignores the parameter and lists every source.
  - **Overview `countries` counts where sources are located**
    ([backend#2961](https://github.com/aura-historia/backend/pull/2961)): the figure now also
    counts business-only sources, so it is usually higher. Description only; the landing page's
    "Countries" label needs no change.
  - **Source location default inventory wording**
    ([backend#2962](https://github.com/aura-historia/backend/pull/2962)): `advertisedInventory`
    descriptions now say "assertion" and point to operator policies. Description only.
- Changes adopted with the `338af42f` capture (against `4711f1d8`, 2026-11-13), with their decisions:
  - **Provider links are `viewLink { url, affiliate }`**
    ([backend#2929](https://github.com/aura-historia/backend/issues/2929),
    [backend#2933](https://github.com/aura-historia/backend/pull/2933), breaking): every `viewUrl`
    becomes a `viewLink` (`ViewLinkData`) with the same link in `url` and `affiliate`, `true` for an
    affiliate link that can earn Aura Historia a commission. It applies to the listing summary,
    detail and collection DTOs, the watchlist and search-filter notification payloads,
    `PublicListingSourceData` and `PublicAuctionData`; where `viewUrl` was optional, `viewLink` is
    present exactly when it was. Decisions: `ProductListing` and `ProductListingDetail` carry
    `viewLink?: ListingViewLink` (`mapListingViewLink`, a parsed `URL` plus the flag, absent when
    the URL does not parse) and `PublicListingSource` carries `viewLink?: { url, affiliate }`.
    Outbound links keep opening `viewLink.url ?? url`; `outboundLinkRel` adds `sponsored` to their
    `rel` for affiliate links (listing detail and result cards, provider cards and the provider
    page). The JSON-LD `Offer` falls back to the view link only when it is not an affiliate link,
    else to the raw `url`. No visible affiliate marker yet: it needs a design (see
    [design guidelines](design-guidelines.md)). The notification center never used `viewUrl`.
    Release with or after backend#2933: the mapper tolerates a response without `viewLink` and
    falls back to `url`, so an older backend loses only the referral tagging on outbound links.
  - **Notification payloads carry `listingSourcePartner`**
    ([backend#2932](https://github.com/aura-historia/backend/pull/2932)): the watchlist and
    search-filter payloads gain a required boolean, the operator's partner status read with the
    notification. Generated only: notification rows do not show the partner tag yet.
- Changes adopted with the `4711f1d8` capture (against `04ed6d06`, 2026-11-13), with their decisions:
  - **Listing descriptions are no longer returned**
    ([backend#2930](https://github.com/aura-historia/backend/issues/2930), webapp
    [#1336](https://github.com/aura-historia/webapp/issues/1336), breaking): `description` is
    removed from `ProductListingDetailsData` (`GET /v1/product-listings/{id}`, `/by-slug/{slug}`,
    `PATCH /v1/me/watchlist/{id}`), `ProductListingCollectionDetailsData` (watchlist, search-filter
    matches, auction catalogue) and `AdminProductListingDetails`. History drops `description` from
    the `PRODUCT_LISTING_DISCOVERED` payload and `previous`/`current` from `DESCRIPTION_CHANGED`,
    which stays as a marker, like `DELIVERY_CHANGED`. Requests are unchanged: the admin PATCH and
    the partner writes still accept `description`, and `language` now selects only the title.
    Decisions: no model carries a listing description. `ProductListingDetail` has none and its
    `translated` flag looks at the title only, so `mapToProductListingDetail` no longer takes a
    language and `mapListingTextInLanguage` is gone. The detail page has no description section,
    the meta, Open Graph and Twitter descriptions are always the `meta.product.description`
    sentence naming the object and its source, and the JSON-LD `Product` states no `description`.
    History maps `DESCRIPTION_CHANGED` to `{ type }` alone, shown as one "Description updated"
    line (see **Listing history**), and a discovery snapshot has no description. The admin edit form
    makes the description write-only (see [admin workflows](admin-workflows.md#product-listing-administration)).
    The mappers ignore a description or marker text an older backend still sends, so this webapp
    also works against the previous backend; it only loses the description it used to show. The
    MCP snapshot needs no sync for this: the change touches output schemas only, which the sync
    drops.
- Changes adopted with the `04ed6d06` capture (against `b7477308`, 2026-11-10), with their
  decisions:
  - **Collection reads return one optional `image`**
    ([backend#2919](https://github.com/aura-historia/backend/pull/2919), webapp
    [#1324](https://github.com/aura-historia/webapp/issues/1324), breaking):
    `ProductListingSummaryData` (listing search, `/similar`, the search-filter preview) and
    `ProductListingCollectionDetailsData` (watchlist, search-filter matches, auction catalogue) drop
    the `images` array for an optional `image`, the listing's first image. Redaction is unchanged
    (`{}` without `url` when hidden); the field is omitted when the listing has no images. The card
    model `ProductListing` now carries `image?: ProductImage` (`mapListingImage`), and
    `SearchResultCard` shows that one photo: the result-card image carousel, its "n / N" count and
    the rail-only `firstImageOnly` prop are gone, and the full gallery stays on the detail page. The
    single-listing reads (`GET /v1/product-listings/{id}`, `/by-slug/{slug}`, `PATCH
    /v1/me/watchlist/{id}`) still return `images`, so `ProductListingDetail` is unchanged. Release
    with or after the backend: the old mapper read `images`, which the new backend no longer sends.
  - **Saved search filters return `listingSources`**
    ([backend#2907](https://github.com/aura-historia/backend/pull/2907)): `UserSearchFilterData`
    gains a required, read-only array of public listing-source cards for the IDs in `search`.
    Adopted with webapp [#1330](https://github.com/aura-historia/webapp/issues/1330):
    `mapToInternalUserSearchFilter` names each included and excluded ID from those cards into
    `listingSourceLabels` / `excludeListingSourceLabels`, so editing a saved filter, its card and
    its detail page show source names instead of IDs. An ID whose source no longer exists has no
    card and keeps its ID as the label. The search-filter operations also document `503
    SEARCH_FILTER_TEMPORARILY_UNAVAILABLE` and the patch a `409 CONFLICT`; both reach the generic
    error handling.
  - **Partner flags on parties and operators**
    ([backend#2921](https://github.com/aura-historia/backend/pull/2921)): `PartyData`,
    `PartySummaryData` and the admin `OperatorPartyData` gain a required `partner` and an optional
    `partnershipId`; `PublicListingSourceOperatorData` gains `partner`, and the listing `source`
    (`ProductListingSourceData`, `PublicAuctionSourceData`) now carries that `operator`;
    `PublicPartyLocationData` gains `partyPartner`. Not adopted: the mappers leave the flags
    unmapped, so no screen shows a partner badge yet.
  - Description-only changes: an English translation of saved-search text for matching
    ([backend#2905](https://github.com/aura-historia/backend/pull/2905)), `viewUrl` descriptions
    ([backend#2901](https://github.com/aura-historia/backend/pull/2901)) and the OAuth
    `expires_in` rounding ([backend#2873](https://github.com/aura-historia/backend/pull/2873)).
- Changes adopted with the `b7477308` capture (against `960e0ac82d`, 2026-11-10), with their
  decisions:
  - **The own account no longer carries `stripeCustomerId`**
    ([backend#2857](https://github.com/aura-historia/backend/pull/2857)): `OwnUserAccountData`
    (`GET`/`PATCH /v1/me/account`) drops the optional Stripe customer identifier, so the account
    response is one shared shape; `AdminUserAccountData` is now `OwnUserAccountData` plus
    `stripeCustomerId`, and the admin endpoints still return it. `UserAccountData` and
    `mapToInternalUserAccount` lose `stripeCustomerId`; nothing in the app read it, and billing
    (`postBillingManage`) never needed it. The admin mappers leave it unmapped, as before (see
    **Account preferences**).
  - Backend#2857 also reshapes the MCP tool catalogue, which touches no REST operation or schema.
    The snapshot is pinned separately and was synced to the same backend commit afterwards (see
    **MCP tool snapshot**).
  - Not breaking: an older backend's `stripeCustomerId` is never mapped, and the app never sent
    the field.
- Changes adopted with the `960e0ac82d` capture (against `867bfe2c79`, 2026-11-09), with their
  decisions:
  - **Classifier-accurate search-filter match previews**
    ([backend#2849](https://github.com/aura-historia/backend/issues/2849),
    [backend#2851](https://github.com/aura-historia/backend/pull/2851), webapp
    [#1300](https://github.com/aura-historia/webapp/issues/1300)): new `POST
    /v1/me/search-filters/preview` (`previewUserSearchFilterMatches`) takes `{ search:
    ProductListingSearchData }` — the same `search` shape `createUserSearchFilter` sends, built with
    `mapSearchFilterArgumentsToProductSearchData` — and returns `{ items:
    PersonalizedProductListingSummaryData[], candidateLimitReached: boolean }`, at most four items,
    most relevant first, `Cache-Control: no-store`. It decides matches as scheduled matching does
    (same classifier, acceptance threshold and tier evidence) over the whole catalogue, unlike plain
    listing search. `useSearchFilterPreviewProducts` (confirm step of the create wizard) calls it
    instead of `simpleSearchProductListings`; the create and patch operations are unaffected.
  - **Korean, Greek, Hebrew, Thai and Hindi catalogue languages; `zh` covers Traditional Chinese**
    ([backend#2842](https://github.com/aura-historia/backend/issues/2842),
    [backend#2844](https://github.com/aura-historia/backend/pull/2844)): `LanguageData` gains `ko`,
    `el`, `he`, `th` and `hi` as source-only languages, alongside the existing `zh`, `ja` and `ar`;
    `zh` now also covers Traditional Chinese (`zh-TW`/`zh-Hant`/`zh-HK` resolve to it server-side).
    `SOURCE_TEXT_LANGUAGES` (`src/data/internal/common/Language.ts`) lists all five new codes, so
    `MissingSourceTextLanguages` keeps compiling and the admin listing/auction language pickers
    (`SOURCE_TEXT_LANGUAGES.map`, labelled by uppercased code, no per-language copy) offer them
    without further changes. The app's own interface languages (`LANGUAGES`,
    `parseLanguage`/`mapToBackendLanguage`) are unaffected: these remain source-only, backend
    translations and notification emails for such a profile still fall back to English.
  - Not breaking: an older backend accepts neither the new languages nor the preview request, but
    every other operation (including search-filter create, patch, and plain listing search) is
    unchanged.
- Changes adopted with the `867bfe2c79` capture (against `40f76513aa`, 2026-11-08), with their decisions:
  - **Nudity is sensitive content** ([backend#2830](https://github.com/aura-historia/backend/issues/2830),
    [backend#2832](https://github.com/aura-historia/backend/pull/2832), webapp
    [#1288](https://github.com/aura-historia/webapp/issues/1288)): `ContentPolicyData.category`
    gains `NUDITY` next to `NAZI_GERMANY`. It behaves exactly like `NAZI_GERMANY`: a
    `REQUIRES_CONSENT` listing's image URLs arrive only when `showUnassessedOrSensitiveContent` is
    `true`, there is no second preference, and text that matches both categories stays
    `NAZI_GERMANY`. `SensitiveContentCategory` (`ProductImageData.ts`) is derived from the
    generated type, and `ListingContentPolicy` and `ProductImage.prohibitedContentType` build on
    it, so a further category needs only a client regeneration. Image visibility never branches on
    the category: everything but `NONE` stays hidden without the preference, a category this
    client does not know included. Listings assessed before the backend change keep their earlier decision
    until their title or description changes (a nude listing assessed `ALLOWED` stays `ALLOWED`),
    so `NUDITY` appears gradually. The preference's
    tooltip now names nudity and erotic content; the legal pages are unchanged (see
    [privacy alignment](privacy-policy-alignment.md#alignment-rules)).
  - **`viewUrl` on public listing sources** ([backend#2827](https://github.com/aura-historia/backend/issues/2827),
    [backend#2829](https://github.com/aura-historia/backend/pull/2829), webapp
    [#1290](https://github.com/aura-historia/webapp/issues/1290)): `PublicListingSourceData` gains
    optional `viewUrl`, present exactly when `url` is: the source's affiliate link when it has a
    referral configuration, otherwise `url` with `utm_source=aura_historia&utm_medium=referral`
    (left as is when `url` already carries a `utm_source`). `PublicListingSource` maps both. The
    provider page's Visit website link opens `viewUrl ?? url`, like a listing's
    `viewUrl ?? url`; the client never adds UTM or referral parameters. The raw `url` stays where
    the canonical address is meant: the JSON-LD `sameAs` and the OAuth broker's comparison with a
    shop's registered website. A Partnerize `viewUrl` contains the campaign reference, as on
    listings. The admin and own listing-source models are unchanged: the backend added `viewUrl`
    to neither, and administrators read `referralConfiguration` directly.
  - Description-only: the `PublicListingSourceData` summary and the `category` description.
  - Backend commits since without a client change: hidden listings now carry the `url` and `viewUrl`
    `https://aura-historia.com/#pricing` ([backend#2824](https://github.com/aura-historia/backend/issues/2824));
    listing links already open `viewUrl ?? url`. Pricing has since moved to `/pricing`; the landing
    page sends `/#pricing` on to it (`useMovedFragmentRedirect`) until the backend links the new
    page.
  - Not breaking: an older backend sends no `viewUrl` and only `NAZI_GERMANY`.
- Changes adopted with the `40f76513aa` capture (against `6781ead662`, 2026-11-06), with their
  decisions:
  - **Metadata document clients** (epic [backend#2800](https://github.com/aura-historia/backend/issues/2800),
    [backend#2815](https://github.com/aura-historia/backend/pull/2815)): a `client_id` that parses
    as an `https` URL names a public client identified by its Client ID Metadata Document, such as
    Claude, ChatGPT, Claude Code or VS Code. `getOAuthMetadataDocumentConsentClient`
    (`GET /v1/oauth/metadata-document-clients`) is consumed by the consent page
    ([#1237](https://github.com/aura-historia/webapp/issues/1237); see
    [OAuth protocol guidelines](oauth-protocol-guidelines.md#metadata-document-clients)) and mapped
    to `OAuthMetadataDocumentClient` in `src/data/internal/oauth/OAuthClient.ts`. `/v1/oauth/authorize`
    accepts URL client IDs, `offline_access` and listed loopback callbacks on any port, and every
    authorization response carries `iss` (RFC 9207); the consent page adds the same `iss` to its
    `access_denied` redirect for both kinds of client. The token and revoke operations add the
    refresh-token grant and secret-less metadata document clients: the browser never calls them, and
    the WooCommerce broker, a registered client, is unaffected. Discovery
    (`getOAuthAuthorizationServerMetadata`, generated-only) adds
    `authorization_response_iss_parameter_supported`, `client_id_metadata_document_supported`,
    `none`, `refresh_token` and `offline_access`.
  - **Connections in the credential listings** (same epic): `getMyAccessTokens` returns
    `OwnAccessTokenListEntryData`, and it and `adminListUserAccessTokens` may return connection
    entries (`connectionId`, `created`, `lastUsed`, no `accessTokenId` or `expires`); `origin` is the
    closed `AccessTokenOriginData` and OAuth entries carry `client`. Since
    [#1238](https://github.com/aura-historia/webapp/issues/1238) both listings are grouped into
    personal tokens and connected apps (see "Own access tokens"), and `disconnectMyOAuthClient`
    (`DELETE /v1/me/access-tokens?clientId=…`) backs the dashboard's Disconnect. A registered client's `client_uri` must now be an HTTP(S) URL with a host; the admin
    client form already requires HTTPS.
  - **Agent discovery documents** ([backend#2815](https://github.com/aura-historia/backend/pull/2815),
    [backend#2819](https://github.com/aura-historia/backend/pull/2819)):
    `getOAuthProtectedResourceMetadata`, `getApiCatalog`, the website documents under
    `/v1/site-discovery/…` (`getSiteAiCatalog`, `getSitePoppyDeclaration`,
    `getSiteAgentSkillsIndex`, `getSiteAgentSkill`, `getSiteAuthMd`, `getSiteWebMcpClientMetadata`)
    and their `HEAD` operations are generated-only. The Worker forwards the website documents as raw
    responses (see [discovery documents](architecture-guidelines.md#discovery-documents)); publishing
    `/oauth/webmcp-client.json` belongs to [#1245](https://github.com/aura-historia/webapp/issues/1245).
  - Not breaking: registered-client consent, denial and the credential listings work against the
    previous backend too. URL client IDs need a backend that serves this capture.
  - Backend commits since without a contract change need no client change: crawl fixes
    ([backend#2795](https://github.com/aura-historia/backend/issues/2795)), bare metadata URLs in
    `auth.md` ([backend#2816](https://github.com/aura-historia/backend/pull/2816)) and the MCP
    registry listing ([backend#2823](https://github.com/aura-historia/backend/pull/2823)).
- Changes adopted with the `6781ead662` capture (against `de0ff80312`, 2026-11-06), with their
  decisions:
  - **ListingSource types** ([backend#2792](https://github.com/aura-historia/backend/issues/2792)):
    every ListingSource has a required `listingSourceType` (`DEALER`, `AUCTION_HOUSE`,
    `MARKETPLACE`, `AUCTION_PLATFORM`; a closed set) on the admin detail and search summaries, a
    required member on create, an optional reclassification on update (omit preserves; `null` is
    rejected), an exact `listingSourceType` search filter, and a required member on a proposed
    source in partnership applications (approval creates the source with it). The shared list is
    `LISTING_SOURCE_TYPES` in `src/data/internal/listing-source/ListingSourceType.ts`, labelled
    under `listingSourceTypes`. Admin listing-source management shows, filters, requires and
    reclassifies it (see [admin authorization](admin-authorization-guidelines.md)); an update sends
    it only when it changed. The partner application form requires the applicant to choose one,
    and both application views show it. It is descriptive only: it does not affect ingestion,
    listing validation or auction facts.
  - **Indexed sources by type** (same issue): `getPublicOverview` adds required
    `sourcesIndexedByType` (`dealers`, `auctionHouses`, `marketplaces`, `auctionPlatforms`), which
    sums to `sourcesIndexed`; the hero stat strip shows it (see **Known gaps and decisions**).
  - Both are breaking for this webapp: create and application requests now carry a member an older
    backend rejects, and a response without `sourcesIndexedByType` fails the overview mapping, so
    the stat strip is left out. Release this webapp only with or after a backend that serves this
    capture.
  - Backend commits since without a contract change need no client change: the review console's
    per-ListingSource mass-removal confirmation
    ([backend#2791](https://github.com/aura-historia/backend/issues/2791)) and deploy-time runtime
    credentials ([backend#2793](https://github.com/aura-historia/backend/issues/2793)). Rechecked
    against `develop` `07c674d591` (2026-11-06): its `docs/swagger.yaml` is the pinned blob, and
    regeneration produces no diff.
- Changes adopted with the `de0ff80312` capture (against `5e0b391247`, 2026-11-05), with their
  decisions:
  - **Responses omit absent members** ([backend#2785](https://github.com/aura-historia/backend/issues/2785)):
    136 response-only members lose `nullable`/`required`, so the generated types turn `X | null`
    into optional `X`; REST responses omit an absent member instead of sending `null`. Request
    schemas are unchanged: `null` still clears where documented. Every mapper treats an omitted
    member like the former `null` with `== null` checks and keeps the app model it had:
    listing, lot, auction, history and admin listing and auction mappers still return `null` for
    an absent availability, lot, auction, date, text or count; optional app members (names,
    cursors, totals, approval references, token expiry) stay absent. Never compare a response
    member with `=== null`, which an omitted member fails, and never send a response member back
    as a request. A hidden image is now an image object without `url`, which
    `mapListingImages` already treats as restricted. The Party-location resolution routes
    return `{}` without geocoding work; they are generated-only (see
    **Known gaps and decisions**). The members inside advertised shipping terms, shipping
    profile `content` and listing delivery configuration keep their required `null`, while the
    delivery view's `delivery` and the shipping default's `shippingProfileId`/`eligibility` are now
    omitted when absent; shipping stays generated-only. Fixtures follow the contract and omit absent response members. This breaking
    change shipped without a transition period, but the mappers accept both shapes, so this
    webapp also works against the previous backend.
  - Backend commits since without a contract change need no client change: ListingSources read
    from the admin API with raw captures through the ingestion queue
    ([backend#2755](https://github.com/aura-historia/backend/issues/2755)) and the crawl root
    derived from the presentation URL ([backend#2787](https://github.com/aura-historia/backend/issues/2787)).
- Changes adopted with the `5e0b391247` capture (against `8614fdac7d`, 2026-10-30), with their
  decisions:
  - **Listing text objects** ([backend#2784](https://github.com/aura-historia/backend/issues/2784)):
    listing `title` and `description` are `ListingTextData` (`{ original?, localized }`) instead
    of `LocalizedTextData`, and `productTitle`/`productDescription` are removed. Detail and
    collection details carry both members; search and similar-listing summaries and notification
    payloads carry only `localized`. Every mapper reads `localized` through
    `src/data/internal/product/ListingText.ts` (see **Listings** below); `original` is not mapped.
    Since the `4711f1d` capture only the title remains. Admin and partner listing text keeps
    `LocalizedTextData`. This breaking change shipped without
    a transition period: release this webapp only with or after a backend that serves this capture.
  - **Party-location geocoding review** ([backend#2770](https://github.com/aura-historia/backend/issues/2770)):
    `listPartyLocationResolutionReviews`, `getPartyLocationResolution`,
    `requestPartyLocationResolution`, `acceptPartyLocationResolutionCandidate` and
    `retryPartyLocationResolution` are generated-only until an admin review slice consumes them
    (see **Known gaps and decisions**).
  - Description-only: geocoding evidence no longer expires
    ([backend#2771](https://github.com/aura-historia/backend/issues/2771)). No copy or mapper
    depended on expiry.
- Changes adopted with the `8614fdac7d` capture (against `e7c8d0e393`, 2026-10-24), with their
  decisions:
  - **Mutable listing text** ([backend#2597](https://github.com/aura-historia/backend/issues/2597)):
    the admin and partner single-listing PATCH and the partner batch writes (synchronous and
    async) accept tri-state localized `title`/`description` (omit preserves, `null` clears, a value
    sets). The admin listing edit form consumes the admin PATCH (see
    [admin workflows](admin-workflows.md#product-listing-administration)); the partner
    single-listing operations stay generated-only; the custom integration guide and the partner
    reference describe the batch semantics. History adds `TITLE_CHANGED` and
    `DESCRIPTION_CHANGED` (see **Listing history**; since the `4711f1d` capture no read returns
    the description text).
  - **ListingSource platform technology** ([backend#2567](https://github.com/aura-historia/backend/issues/2567)):
    optional `platformTechnology` on the admin detail and search summaries, create (omit or `null`
    records none) and update (omit preserves, `null` clears), plus an exact `platformTechnology`
    search filter. Admin listing-source management shows, filters and edits it (see
    [admin authorization](admin-authorization-guidelines.md)). It is descriptive only, never
    implies ingestion, an installed app or a partnership, and is absent from public and partner
    representations.
  - **Opaque admin search cursors** ([backend#2623](https://github.com/aura-historia/backend/issues/2623)):
    `adminSearchParties`, `adminSearchUsers` and `adminSearchListingSources` return an opaque
    `searchAfter` bound to the filters and sort that produced it; ID cursors and cursors for other
    filters return `400 BAD_QUERY_PARAMETER_VALUE`. No client change was needed: every consumer
    already resends the cursor unchanged from an infinite query whose key holds each filter and
    the sort, so a changed scope starts without a cursor. A traversal that spans the backend
    release fails its next page and restarts on refresh. The cursor embeds the last item's sort
    value (such as a name or email), so it stays out of URLs, logs and analytics.
  - **Readable slugs** ([backend#2654](https://github.com/aura-historia/backend/issues/2654)): new
    Party and ListingSource slugs are the slugified name (`antiques-and-more`, then `-2`, `-3`, …);
    existing UUID-suffixed slugs are kept. Slugs stay opaque and are never parsed. A slug names
    its current holder: a legacy `/shops/<slug>` or `/providers/<slug>` link, or a slug freed by deleting an unused
    source, can resolve to a later source with that name. A `409 CONFLICT`
    from `adminCreateParty`, `adminCreateListingSource` (including a new operator) or approving a
    proposed-source application can now also mean that every slug candidate for the name is taken;
    the conflict copy says so.
  - **Listing-source create schema** ([backend#2521](https://github.com/aura-historia/backend/issues/2521)):
    `CreateListingIngestionConfigurationData` has no `UNCONFIGURED` member, and an empty
    `ingestionConfiguration` creates a source without methods. #1179 already consumed this; the
    whole capture now carries it.
  - **WooCommerce webhook** ([backend#2523](https://github.com/aura-historia/backend/issues/2523),
    [backend#2522](https://github.com/aura-historia/backend/issues/2522),
    [backend#2606](https://github.com/aura-historia/backend/issues/2606)): `type: variation`
    events are authorized no-ops, `related_ids` is ignored, every DELETE withdraws the listing
    keyed by the delivered `id`, delivery IDs bind exact retries only, and source order follows
    `date_modified_gmt`; after a deletion, an UPSERT without it fails with
    `CAPTURE_RAW_PROVIDER_SOURCE_ORDER_AMBIGUOUS`. The browser never calls the webhook, and the custom integration guide and its reference no
    longer show it; [partner integration](partner-integration.md#woocommerce-webhook) keeps the contract.
  - **Bounded search dependencies** ([backend#2625](https://github.com/aura-historia/backend/issues/2625)):
    description only. A slow query embedding falls back to BM25 on a first page; a semantic
    continuation or a stalled index returns `503 PRODUCT_LISTING_TEMPORARILY_UNAVAILABLE` instead
    of `408`. The search results' existing error state and retry cover both. Creating or updating
    a search filter whose text needs an embedding now returns `503
    SEARCH_FILTER_TEMPORARILY_UNAVAILABLE` after the same deadline (not yet declared on those
    operations); `apiErrors` translates the code, so the wizard shows a retryable message.
  - Description-only changes elsewhere, including the admin search cursor examples.
  - Backend changelog entries without a contract change need no client change: REST CORS now
    answers `*`, which forbids `credentials: "include"` (the client never sends it); Cognito
    signing-key refresh can briefly return `503` for unknown keys
    ([backend#2621](https://github.com/aura-historia/backend/issues/2621)), handled like any
    unavailable response; MCP dropped its partner tools
    ([backend#2481](https://github.com/aura-historia/backend/issues/2481)), and `llms.txt` already
    lists only consumer tools; unprocessable queued listing commands are set aside sooner
    ([backend#2548](https://github.com/aura-historia/backend/issues/2548)), with unchanged admission
    responses.
  - Release this webapp only with or after a backend that serves this capture: older backends
    reject the admin listing `title`/`description` and the `platformTechnology` members
    (`additionalProperties: false`), although they are sent only when an administrator changes
    them.
- Changes adopted with the `e7c8d0e393` capture (against `9c9204dfce`, 2026-10-19), with their
  decisions:
  - **Base path:** `/api/v1` → `/v1` (above).
  - **Listing shipping** ([backend#2444](https://github.com/aura-historia/backend/issues/2444)):
    `item.shipping` is optional instead of required nullable and is omitted when nothing is
    asserted. Collections (search, similar, watchlist, saved-search matches, auction catalogues)
    return the bounded `ListingShippingSummaryData`/`PersonalizedShippingSummaryData`; detail and
    the watchlist PATCH return `ListingShippingDetailData`/`PersonalizedShippingDetailData`. The
    watchlist, saved-search matches and auction catalogue therefore use the new
    `PersonalizedProductListingCollectionDetailsData`; `mapPersonalizedProductListingDetails` maps
    that collection shape. Shipping itself was adopted later (see **Shipping**, #1118).
  - **Optional `userState` sections** ([backend#2213](https://github.com/aura-historia/backend/issues/2213)):
    `watchlist`, `contentVisibility`, `notification` and `searchFilter` are each omitted when the
    credential lacks its read scope. See **Listings** below.
  - **Granted-source pages** ([backend#2249](https://github.com/aura-historia/backend/issues/2249)):
    `getMyListingSources` returns `{ items, next? }` with `size`/`after`; the partner portfolio,
    custom integration page and OAuth source selection request later pages on demand
    ([#1154](https://github.com/aura-historia/webapp/issues/1154)). See **Granted listing
    sources** below.
  - **Listing search availability filters** ([backend#2235](https://github.com/aura-historia/backend/issues/2235)):
    `orderability` and `includeUnspecifiedAvailability` are now documented on
    `simpleSearchProductListings` with saved-search semantics. `mapToListingAvailabilityQuery`
    sends them only alongside an availability selection, as a saved search persists them, and
    `matchesNoListingAvailability` short-circuits a predicate that admits nothing (listing search
    drops empty arrays). Saved-search previews therefore cover every filter; the search page has
    no orderability control yet.
  - **Ended listings leave search** ([#1388](https://github.com/aura-historia/webapp/issues/1388)):
    listing search no longer contains `OUT_OF_STOCK`, `UNAVAILABLE` or `SOLD_OUT` listings, so no
    search interface filters for them. `SEARCHABLE_LISTING_AVAILABILITIES` (the other eight values)
    is what the search page, its URL, saved searches and their wizard offer, parse and send;
    `parseListingAvailability` and `mapToListingAvailabilityQuery` drop the three removed values
    from old links and saved searches, and "all selected" means all eight. The 11-value enum stays
    for listing data (status labels, history, JSON-LD) and the admin listing tools, which manage
    listings in every state.
  - **OAuth** ([backend#2228](https://github.com/aura-historia/backend/issues/2228),
    [backend#2214](https://github.com/aura-historia/backend/issues/2214)): authorization input
    and token failures use the standard OAuth JSON error (`OAuthErrorData`); authentication and
    authority failures keep `ApiError`. Responses carry `no-store`/`no-cache`, which the approval
    handler keeps on its redirect and forwarded errors; it forwards error bodies unchanged and
    sends the Cognito access JWT the backend now requires. The backend's RFC 8414 metadata names
    this app's `/en/oauth/authorize` as the authorization endpoint, so the consent page accepts an
    optional `resource` (for example the MCP identifier) and passes it unchanged to
    `/v1/oauth/authorize`; the backend validates and binds it, and the client repeats it at token
    exchange. Without it the grant keeps the shared Aura default. The WooCommerce broker
    classifies token-exchange failures by status and OAuth identifier, logs only the status and
    a known `OAuthErrorData` identifier, and repeats the transaction's stored `resource`, if any,
    at token exchange (protocol v2, `docs/oauth-protocol-guidelines.md`).
    `getOAuthAuthorizationServerMetadata` is generated-only.
  - **Cognito-only credential operations** ([backend#2212](https://github.com/aura-historia/backend/issues/2212),
    [backend#2214](https://github.com/aura-historia/backend/issues/2214)): `postMyAccessToken` and
    `adminCreateOAuthClient` no longer accept `AccessTokenAuth` and may return `403`. The browser
    always sends its Cognito access JWT; errors already go through `mapToInternalApiError`.
  - **`OAuthTokenResponseData`:** `expires_in` is non-nullable (omitted for non-expiring tokens)
    and `token_type` is the literal `Bearer`. The WooCommerce broker reads `access_token`,
    `token_type`, `scope` and `expires_in` and drops `third_party_exchange_code`; it never
    forwards or redeems that code.
  - Description-only changes elsewhere, including the partner batch operations.
- The `9c9204dfce` capture added the public overview and the shipping epic
  ([backend#2146](https://github.com/aura-historia/backend/pull/2146)), renamed the search exclusion
  to `excludeProductListingId`, removed `createdBy`/`updatedBy` from search filters and required a
  Partnership grant for partner batch writes; the decisions are recorded below.
- The `2697cf4f30` capture (for
  [#1111](https://github.com/aura-historia/webapp/issues/1111)) brought the keyless creates of
  [backend#2081](https://github.com/aura-historia/backend/pull/2081) and the `ARS` currency of
  [backend#2096](https://github.com/aura-historia/backend/pull/2096): `createUserAddress` and
  `createPartyLocation` dropped the required `Idempotency-Key` header and no longer deduplicate
  creates (see **Creates** below).
- The #1108 capture replaced a 2026-10-05
  capture that had individual operations and schemas grafted in from later backend commits;
  adopt whole captures, not partial ones.
- Adopting the #1108 capture brought in the changes the previous capture deferred: the own
  access-token DTOs (the list now includes expired tokens) and `AccessTokenAuth` on the own-token
  operations, removal of the search-filter match reasons (`matchReason`, `enhancedMatchReason`),
  account `marketingEmailConsent`, the read-only admin email, the server-to-server Loops webhook,
  the scheduled public-directory cursor with `sort`/`order` on `listAuctions`, the partner
  single-listing operations, `403` responses on the notification operations, description wording
  and the `401 INVALID_CREDENTIALS` examples. Their consumers and decisions are recorded below.
  The extra security scheme and the `403` responses need no client change: the browser sends its
  Cognito bearer, and errors already go through `mapToInternalApiError`.
- Tooling: the pinned `@hey-api/openapi-ts 0.0.0-next-20260824173136` (Dependabot ignores it;
  `0.99.0` fails under TypeScript 7) with Python/PyYAML for the
  partner reference. Keep the `./` prefix on the config input; without it the generator reads
  `openapi/swagger.yaml` as a Hey API registry shorthand. A rerun against an unchanged capture
  must produce no diff (on Windows, ignore CRLF-only changes to the partner reference).

To adopt a backend revision:

1. Replace `openapi/swagger.yaml` deliberately with the exact capture and record its source,
   date and hashes above.
2. Run `pnpm openapi-ts`; the client and partner reference must come from the same input.
3. Review every added, changed and removed operation and schema. Each one needs a consumer,
   a removal, or an explicit decision recorded here. A generated SDK operation is not an
   implemented feature.
4. Update mappers, fixtures, locales and docs, then run `pnpm test`, `pnpm lint`,
   `pnpm exec tsc --noEmit`, `pnpm build` and `python -m unittest discover -s scripts/tests`.

### MCP tool snapshot

- `mcp/mcp-tools.json` is the tool list that [WebMCP](architecture-guidelines.md#webmcp)
  registers. `scripts/sync_mcp_tools.py --input <capture>` writes it from the backend's
  `docs/mcp-tools.json`. That file is the `tools` array of an anonymous `2026-07-28` `tools/list`,
  and it is the same for production and stage (backend `docs/mcp.md`, "Tool snapshot"). The sync
  keeps `name`, `description`, `inputSchema`, `annotations` and `_meta` and drops the output
  schemas, which make up most of the 710 KB. Never hand-edit the result.
- The synced capture is backend `develop` `d2eb07850dc8aadae1ec6ab8d9160f27ba1de5a2` (2026-12-12),
  the same commit as the pinned `openapi/swagger.yaml`. Git blob
  `7d02b2c8ce6f0fc38cb241b2023815a30728d583`; file SHA-256
  `b50ed89959320c176edcc043d1b6a0ec05a3180692e38771fc185a38c42cda0d`. Same 38 tools, 12 of them
  public: `getProductListing` describes the listing's country and region (backend#3354) and
  `getPublicListingSourceBySlug` names the `/providers/{slug}` URL (backend#3337). No tool was
  renamed or removed.
- The capture before was backend `develop` `f97ace925326bc2f5bd99ec8a6e84ced1aab1f66` (2026-12-09),
  the same commit as the pinned `openapi/swagger.yaml` then. Git blob
  `987dd1af9fb9ad05d4ac9afb3342c9ca9a8c912c`; file SHA-256
  `9c726551cdc040f90b11e53f8ca51efdcf32db0befb8826850c3d5e518a349d4`. 38 tools, 12 of them
  public: the public `getPublicListingSourceCoverage` (backend#3292, #3295) is new and WebMCP
  registers it like the other public tools; `searchPublicListingSources` gains the `ingested`
  argument and describes `total` (backend#3291). No tool was renamed or removed.
- The capture before was backend `develop` `dd5d946566eeb1e8082660d5f0e503515b58d072` (2026-11-29),
  the same commit as the pinned `openapi/swagger.yaml` then. Git blob
  `eed59b010b35d496b818b84f8ad1cfe56da3a52b`; file SHA-256
  `9d076da5743be2febf3cf77a3158e5a2d657a64c4534622459b92078c3895ed2`. Same 37 tools, 11 of them
  public, with the same names. `searchPublicListingSources` gains the `type`, `country` and
  `subdivision` arguments of backend#3185, and `getPublicListingSourceBySlug` describes the
  provider profile with its location (backend#3186); the admin overviews are no MCP tools.
- The capture before that was backend `develop` `16ac2192594a6a97c609d902de52fc5e08a9ba00` (2026-11-29),
  the same commit as the pinned `openapi/swagger.yaml` then. Git blob
  `61e2f773d01ae518eabebf318a9e03e2cdbc58d9`; file SHA-256
  `aec9f1fea8a8011f233d34ac258b599c9d480308f3c4beb7d1bf8efb637d3def`. Same 37 tools, 11 of them
  public, with the same names and arguments. Only descriptions changed: the `availability` and
  `orderability` arguments of the search and saved-search tools say that sold-out, out-of-stock
  and unavailable listings are no longer in search, and `getSimilarProductListings` describes the
  empty result for listings that are not for sale.
- An earlier capture was backend `338af42f64870999c515a33221ef96df8beb7ed7` (2026-11-13, the head
  of [backend#2933](https://github.com/aura-historia/backend/pull/2933), the same commit as the
  pinned `openapi/swagger.yaml`). Git blob `6c7a8c771ce47706e20ca0b9d6602410cbb3b8a6`; file SHA-256
  `a7ea5b229b546f515053a76af93a26b981c9c620b6fe0233d21736478d310a99`. Same 37 tools, 11 of them
  public, with the same names and arguments. Only descriptions changed: the 16 tools whose result
  has a provider link now end with the statement that `viewLink.url` is the referral-tagged link
  meant to be shared and `viewLink.affiliate` says whether it is an affiliate link. That covers the
  12 tools of the previous capture plus the four saved-search tools that return listing-source
  cards ([backend#2902](https://github.com/aura-historia/backend/pull/2902)). Re-sync with the
  swagger once backend#2933 merges.
- An earlier capture was backend `develop` `e4b385bb76ca09ef25ea05e29e0e57048911b6d6` (2026-11-11,
  [backend#2901](https://github.com/aura-historia/backend/pull/2901)). Git blob
  `8147716558c42f4d666164791ef81a9147d5a681`; file SHA-256
  `d7d8f4258561994746abfc0f5e2f9a51572a21c9c2a23e46e49e599b7c8bc2db`. Same 37 tools, 11 of them
  public, with the same names and arguments as the previous capture. The only change: the 12
  tools whose result has a `viewUrl` end their description with a statement that `viewUrl`, not
  `url`, is the referral-tagged provider link meant to be shared. Backend#2901 only added `viewUrl`
  descriptions to the swagger, which the pinned `openapi/swagger.yaml` (`04ed6d06`) includes.
- Before that: backend `develop` `b7477308184e8c1eed7b5dd855bfb020d7af20df` (2026-11-10,
  [backend#2857](https://github.com/aura-historia/backend/pull/2857)), the same commit as the
  pinned `openapi/swagger.yaml`. Git blob `ca07e302bfd3dff9d6a3e99017631518bfd64063`; file SHA-256
  `6747f9adb101a4c2470b7b58cabd47a82def7201776f751c2df503606283500d`. It has 37 tools, 11 of them
  public. The protected tools stay in the file for signed-in WebMCP
  ([#1245](https://github.com/aura-historia/webapp/issues/1245)). It replaces the
  `867bfe2c79` capture (2026-11-09, 38 tools, 12 public), with these changes and decisions:
  - **`discoverPartyLocations` is removed** (backend#2857, breaking for MCP clients only): the
    catalogue no longer offers seller-location discovery. REST `GET /v1/party-locations`
    (`discoverPartyLocations` in the generated client) is unchanged. WebMCP no longer registers the
    tool; the app never called it, and the AI agents page does not claim it.
  - **`getSimilarProductListings` takes an optional `size`** (backend#2857): the number of
    neighbours, default 20 as before, clamped to 1 through 50. REST `/similar` is unchanged.
  - **Source-only catalogue languages** ([backend#2844](https://github.com/aura-historia/backend/pull/2844)):
    the `language` argument's enum gains `ko`, `el`, `he`, `th`, `hi` and the locale tags that
    resolve to them, in line with the swagger adopted earlier.
  - **Typed reference arguments** ([backend#2850](https://github.com/aura-historia/backend/pull/2850)):
    arguments that point at a shared definition (`geography`, `search`, `destination`, `feedback`,
    the listing date ranges) now repeat its `type`; schema shape is otherwise unchanged. One
    `searchAfter` schema changed from `true` to the equivalent `{}`.
  - **Descriptions:** every argument is described, prices state the minor-unit rule, and
    `enhancedSearchDescription` states that it works only with `productQuery`. No argument or
    result changed.
  - **Clearer tool errors** (backend#2857): `NOT_FOUND` and `CONFLICT` results add a second text
    block naming the resource and a next step, and `-32602` messages give the reason. The first
    block stays the bare code, so `McpToolError.toolError` keeps the code and the new
    `McpToolError.detail` carries the explanation into the error message for the agent; the
    `-32602` text was already passed through.
  - Release this webapp with or after a backend that serves this catalogue: an older backend
    rejects a `size` argument with `-32602`, and still lists `discoverPartyLocations`. Every other
    change is accepted by both.
- The snapshot is pinned separately from `openapi/swagger.yaml`, and either can be synced alone.
  The backend records renamed and removed tools, and incompatible argument changes, in its
  `docs/CHANGELOG.md`. Until this repo syncs such a change, browser calls to the affected tool
  fail with `-32602`.

To sync a backend revision:

1. Download the snapshot at a fixed commit, never from a branch:
   `curl -fsSL -o <capture> https://raw.githubusercontent.com/aura-historia/backend/<commit>/docs/mcp-tools.json`.
2. Run `python scripts/sync_mcp_tools.py --input <capture>` and record the commit and hashes above.
   `--check` verifies the synced file without writing it.
3. Review added, renamed and removed public tools against the backend changelog. The script
   rejects a malformed tool and any name with the `open` prefix, which the webapp's navigation
   tools use. Then run `pnpm test -- src/features/agent-discovery` and
   `python -m unittest discover -s scripts/tests`.

## Known gaps and decisions

- **The credential listing carries no logo** ([#1508](https://github.com/aura-historia/webapp/issues/1508)):
  `AccessTokenClientData` (`clientId`, `name`, `kind`, `host`) has no logo, so the connected-app
  rows of the partner dashboard (`ConnectedAppRow`) and the admin user dialog
  (`AdminUserCredentialList`) draw a kind icon, and only the consent card shows a client's logo.
  - *Agents (metadata document clients)* cannot be filled from the webapp: their consent metadata
    is read for one of the document's callbacks, which a listing does not have, and fetching each
    document from the browser would expose the user's IP address to every connected app on every
    visit. The backend would have to return a logo address with the client (`logoUri`) and serve
    or proxy the image itself; if the browser loads it from the app's own host, the dashboards
    expose the IP address in the same way, and the client-document line of
    [privacy alignment](privacy-policy-alignment.md) must then name those surfaces too. Once it
    exists, map it into `CredentialClient` and show it in both lists, falling back to the kind icon
    the way the consent card's `OAuthClientLogo` falls back to its shield.
  - *Registered clients (integrations)* could show the admin-registered `logo_uri` that
    `getOAuthConsentClient` returns, one request per client and view. That is deliberately not done:
    it adds a request for each row to draw a tile, the reported agents would still show an icon,
    and the backend field above replaces it.
- **Location-default granularity** ([backend#3189](https://github.com/aura-historia/backend/issues/3189)):
  the backend accepts and returns `granularity` on `advertisedInventory` evidence, but
  `SourceLocationDefault` does not map it and the partner and admin location-default editors do
  not send it. A write that sends inventory evidence (an assignment, or an applicability change
  that sets the reference) therefore resets a `SUBDIVISION` or `COUNTRY` granularity set through
  the API to the `SITE` default. Map it, mark a non-`SITE` value in the editors and pass it
  through unchanged before those editors offer it.
- Public auction browsing, detail and catalogue pages are deferred to
  [#1060](https://github.com/aura-historia/webapp/issues/1060); `listAuctions`, `getAuction` and
  `getAuctionCatalogue` are generated only. Listing-level auction summaries and typed history are
  implemented. The contract includes the schedule-ordered directory (`sort`/`order` on
  `listAuctions`, `PublicAuctionDirectoryCursorData.scheduled`) from
  [backend#1991](https://github.com/aura-historia/backend/issues/1991) for that work. The admin auction search
  is consumed by the admin auction directory (see [admin workflows](admin-workflows.md#auction-directory)).
- The geography contract ([backend#2031](https://github.com/aura-historia/backend/pull/2031)) is
  adopted with shared models and mappers ([#1076](https://github.com/aura-historia/webapp/issues/1076)).
  Party-location management (`listPartyLocations`, `createPartyLocation`, `getPartyLocation`,
  `correctPartyLocation`, `setPartyLocationLifecycle`) is consumed by the shared
  `src/features/party-locations` workspace ([#1085](https://github.com/aura-historia/webapp/issues/1085);
  see [admin workflows](admin-workflows.md#party-detail-and-business-locations)). The
  location-management grant and its directory (`setPartyLocationManagementGrant`,
  `listPartyLocationManagers`) are consumed by the admin Party page
  ([#1086](https://github.com/aura-historia/webapp/issues/1086); see
  [admin workflows](admin-workflows.md#party-location-management-grants)). The admin source-default
  operations (`adminGetSourceLocationDefault`, `adminAssignSourceLocationDefault`,
  `adminChangeSourceLocationDefaultApplicability`, `adminClearSourceLocationDefault`) are consumed
  by listing-source management ([#1088](https://github.com/aura-historia/webapp/issues/1088); see
  [admin workflows](admin-workflows.md#listing-source-default-locations)).
  The account page's saved addresses consume the user address book (`listUserAddresses`,
  `createUserAddress`, `getUserAddress`, `updateUserAddress`, `deleteUserAddress`;
  [#1078](https://github.com/aura-historia/webapp/issues/1078)), and their search location switch
  the browsing destination (`getBrowsingDestination`, `setBrowsingDestination`;
  [#1079](https://github.com/aura-historia/webapp/issues/1079),
  [#1391](https://github.com/aura-historia/webapp/issues/1391)). The webapp only writes `NONE` or
  `ADDRESS`; `COUNTRY_POSTAL` is read but never offered. Every other geography
  operation is generated-only until its feature slice consumes it (`suggestAddresses` is
  consumed by the address and location editors, and `getMyManagedParties` by the partner
  Locations page, [#1084](https://github.com/aura-historia/webapp/issues/1084), and the
  non-admin source defaults (`getSourceLocationDefault`, `assignSourceLocationDefault`,
  `changeSourceLocationDefaultApplicability`, `clearSourceLocationDefault`) by the partner
  Providers page, [#1087](https://github.com/aura-historia/webapp/issues/1087)): public discovery
  (`discoverPartyLocations`) and the admin geocoding review (`listPartyLocationResolutionReviews`, `getPartyLocationResolution`,
  `requestPartyLocationResolution`, `acceptPartyLocationResolutionCandidate`,
  `retryPartyLocationResolution`). Listing search sends `geography` from the search page's
  Location filter ([#1080](https://github.com/aura-historia/webapp/issues/1080)); saved searches
  create, read, patch and preview `search.geography`
  ([#1081](https://github.com/aura-historia/webapp/issues/1081)). Privacy rules for these slices
  are in [privacy alignment](privacy-policy-alignment.md#geography).
- The admin ProductListing operations (`searchAdminProductListings`, `getAdminProductListing`,
  `updateAdminProductListing`, `withdrawAdminProductListing`, `restoreAdminProductListing`) are
  consumed by the admin product listing workspace
  ([#1101](https://github.com/aura-historia/webapp/issues/1101); see
  [admin workflows](admin-workflows.md#product-listing-administration)).
- Partner async ingestion batches (the recommended mode, documented first in the custom
  integration guide and its reference), synchronous batches and provider ingestion configuration
  are external API capabilities, not browser workflows (see [partner integration](partner-integration.md)).
- The partner single-listing operations (`listPartnerProductListings`, `getPartnerProductListing`,
  `updatePartnerProductListing`, `withdrawPartnerProductListing`, `restorePartnerProductListing`)
  are generated-only: there is no partner listing workspace yet, and the public partner reference
  covers only the asynchronous and synchronous batch writes. They need an active Partnership
  grant for the source; administrator role alone does not grant access.
- `postLoopsPreferenceWebhook` is a signed server-to-server endpoint; the browser never calls it.
- `OwnUserAccountData.marketingEmailConsent` is not mapped; no account view shows consent yet (see
  [privacy alignment](privacy-policy-alignment.md#newsletter-consent)).
- `getHealth`/`getReadiness` drive the maintenance and disruption notice (see
  [service status](service-status.md)). `getMyAccessToken` is unused; the UI reads
  the own-token collection. Billing uses `postBillingManage`; `postBillingCheckout` and
  `postBillingPortal` remain SDK-only.
- `getPublicOverview` drives the hero stat line (`HeroStats`, through `usePublicOverview` and
  `mapToPublicOverview` in `src/data/internal/overview`). It loads after mount and is never
  prerendered. The operation declares no security, so the client sends no bearer and the
  anonymous response stays edge-cacheable. Invalid or missing counts, including a missing
  `sourcesIndexedByType`, fail the query and the line is left out. The line shows
  `sourcesIndexedByType` (dealers, auction houses, auction platforms, marketplaces),
  `liveObjects` and `countries`, leaving out any count at zero; `asOf`, `sourcesIndexed`, `languages` and
  `newObjectsLast7Days` are mapped but not shown.
- The hero's catalogue wall reads `simpleSearchProductListings` and
  `getPublicListingSourceCoverage` on the Worker (`getHeroShowcase` in
  `src/features/landing/server`), anonymously (`security: []`), with an explicit `baseUrl` and an
  8 s timeout per call. It takes only the language and the currency; the queries come from the
  server's own translations (`landingPage.hero.wall.queries`). The
  search carries a `geography.countries` predicate built from the coverage's `byCountry`, because
  only geographic search summaries carry `geography.country`. `selectHeroShowcaseListings` maps the
  summaries in `src/data/internal/landing`; the search summary has no image dimensions and no
  original title language, so image size is checked in the browser and the wall shows no language.
- Shipping ([#1118](https://github.com/aura-historia/webapp/issues/1118)) is mapped into shared
  models in `src/data/internal/shipping` (see **Shipping** under **Mapping boundaries**). The
  listing page, its delivery details dialog and the listing cards show it (#1119). Every shipping
  operation and schema of the pinned capture, with its consumer:

  | Operation or schema | Consumer or decision |
  | --- | --- |
  | Listing reads: `ListingShippingSummaryData`, `ListingShippingDetailData` (`item.shipping`) | `ProductListing.shipping` (search, similar, watchlist, saved-search preview and matches, auction catalogue) and `ProductListingDetail.shipping` (by ID or slug, watchlist `PATCH`), through `mapToListingShippingSummary` and `mapToListingShippingDetail`. Shown on result cards (`ListingCardFactsLine`) and the listing page (`ListingShippingRows`, `ListingShippingSection`). |
  | `PersonalizedShippingSummaryData`, `PersonalizedShippingDetailData` (`userState.shipping`) | `userState.shipping` of the same models (`mapCollectionListingUserState`, `mapDetailListingUserState`). Dropped from server-side detail reads and from every cached read when the search location changes or access to it is lost (`discardPrivateShipping`). Shown only to a signed-in viewer with a search location, with its attribution and conversion disclosure (`ListingShippingDisclosure` under card grids). |
  | `ListingShipping*`, `DeliveryAssessment*`, `ShippingPricePreviewData`, `ShippingDisplayData` | Mapped as parts of the four read shapes above. |
  | `ShippingMatchValuationData` (`userState.searchFilter`, match feedback response) | `ProductListingUserState.searchFilter.shippingMatchValuation` and `SearchFilterProductMatch.shippingMatchValuation`. Not shown yet. |
  | `ShippingSearchData` (`shipping` on `simpleSearchProductListings`, saved-filter `search.shipping`) | `ShippingSearch` with `validateShippingSearch`, `mapToBackendShippingSearch` and `mapToShippingSearch`. Saved filters read, create, patch and preview it (`UserSearchFilter.shipping`); `listingGeographyQuerySerializer` serializes it. The search page sends it from its Delivery & pick-up filter (`SearchFilterArguments.shipping`, #1120) and saving from search keeps it; the wizard offers no shipping control yet. |
  | `AcceptShippingDestinationData` (`acceptShippingDestination` on create and patch) | `ShippingDestinationAcceptance` on `UserSearchFilterCreateData` and `UserSearchFilterPatchData`. No screen sends it yet. |
  | `listShippingProfiles`, `createShippingProfile`, `getShippingProfile`, `replaceShippingProfile`, `retireShippingProfile`, `restoreShippingProfile` | `ShippingProfile.ts` read models and command builders. No browser screen yet; published in the partner reference (see [partner integration](partner-integration.md#shipping-profiles-and-listing-delivery)). |
  | `getShippingDefault`, `assignShippingDefault`, `clearShippingDefault` | `ShippingDefault` and its command builders; partner reference. |
  | `getProductListingDelivery`, `changeProductListingDelivery` | `ListingDelivery.ts` (`mapToListingDeliveryView`, `mapToBackendListingDeliveryCommand`, `mapToListingDeliveryResult`); partner reference. |
  | `submitProductListingDelivery` (async) | External only: producers submit it; its admission report is the batch `AsyncProductListingBatchReport`. Partner reference. |
  | `AdvertisedDeliveryTermsData` and the strict `Shipping*` terms schemas, `ShippingProfile*`, `CreateShippingProfileData`, `ReplaceShippingProfileData`, `ShippingEvidenceInputData`, `AssignShippingDefaultData`, `ClearShippingDefaultData`, `ShippingDefaultData` | `ShippingTerms.ts` and `ShippingProfile.ts`; evidence is write-only. |
  | `ListingDelivery*`, `ProductListingDelivery*` | `ListingDelivery.ts`. |
  | `ShippingImportWriteData`, `ShippingImportObservationData` (`import`) | External only: producer imports. The browser never sends `import`. |
  | `ProductListingDeliveryHistoryChangeData` (`DELIVERY_CHANGED`) | History change `{ type: "DELIVERY_CHANGED" }`, shown as "Delivery terms updated." under Details. |
- Listing search, dealer listings and saved filters send the exclusion as
  `excludeProductListingId`. The internal `SearchFilterArguments.excludeProductId` and the
  `excludeProductId` search URL parameter keep their names, so shared links still work. The
  dealer rail requests one extra listing and also drops the viewed listing itself, so it never
  shows the current listing even if the API filter misses it.
- Legacy product URL routes are intentional redirects. Removed shop metadata, taxonomy,
  seller-name, shop-type and price-sort controls stay retired rather than sent to removed APIs.

## Mapping boundaries

Keep API-to-domain mapping in `src/data/internal`; components never reinterpret generated DTOs.
DTO types belong only in mapper inputs, and timestamp strings become `Date` values at the boundary.

### Listings

- `ProductListing` is the card/search projection: canonical `productListingId`, source-owned
  `sourceListingId`, nested source identity, optional public slug and summary `auctionId`,
  availability, lifecycle, content policy and summary valuation metadata.
- `AdminProductListingSummary`/`AdminProductListingDetail`
  (`src/data/internal/product/AdminProductListing.ts`) are the authoritative admin projection,
  including withdrawn listings: source-currency price and estimates without display conversion,
  original localized text, `expectedVersion`, nullable lot facts that may exist without an
  `auctionId`, and canonical image URLs kept as privileged plain strings. Edits go through
  `AdminProductListingPatch` and `mapToBackendAdminProductListingPatch`, which copies only present
  members (omitted preserves, `null` clears); the detail DTO is never round-tripped.
- Collection reads (search, similar listings, search-filter preview and matches, watchlist,
  auction catalogue) return only a listing's first image as an optional `image`, so
  `ProductListing.image` is that one image or absent, and cards never page through photos.
  Only `ProductListingDetail.images` holds the full gallery.
- `ProductListingDetail` is a distinct detail contract. `pricing` keeps source and display prices
  and the valuation snapshot; `auction` and `lot` are independently nullable, and a lot never
  creates or supplies a parent auction.
- Listing titles come from `ListingTextData.localized` (`mapListingDisplayText`), which the
  backend already chose for the requested language with a fallback to `en`, `de` and then any
  other language. Never show `original` in its place. `ProductListingDetail.translated` is true
  when the shown title is in another language than the source's original.
- No read returns a listing's description
  ([backend#2930](https://github.com/aura-historia/backend/issues/2930), webapp
  [#1336](https://github.com/aura-historia/webapp/issues/1336)), so no listing model has one, the
  detail page has no description section, and the meta, Open Graph and Twitter descriptions are
  always the `meta.product.description` sentence naming the object and its source. The JSON-LD
  `Product` states no `description` rather than repeating that sentence. Descriptions stay
  writable by administrators and partners, and still inform search and matching.
- Redacted or missing text, slugs and image URLs stay absent; never invent titles, prices,
  sellers, auctions or sale facts.
- Monetary and on-request prices are separate union members; a missing price stays `null`.
  Valuation keeps `CURRENT` or `SALE_OBSERVATION` with its FX and timestamp metadata.
- Amounts are integer minor units. `CURRENCY_MINOR_UNIT_EXPONENTS` in
  `src/data/internal/common/Currency.ts` is the only scaling policy (JPY and KRW 0, every other
  supported currency, including HUF and TWD, 2); never derive it from `Intl`, which reports cash
  digits for some currencies. Notification prices keep their own currency; the app performs no FX
  conversion. A historical sale that the backend cannot project into a newer currency stays absent
  or surfaces the backend error; never substitute `0`, EUR or another rate.
- `parseCurrency` is a preference helper with an EUR fallback. Validate other inputs, such as
  listing-source currency fields, with `toSupportedCurrency` and reject unsupported codes.
- Availability is the nullable 11-value enum plus `UNKNOWN` for unexpected values. Search and
  saved-search filters use only the eight-value `SEARCHABLE_LISTING_AVAILABILITIES` subset, since
  search no longer contains out-of-stock, unavailable or sold-out listings. Lifecycle is
  independently `ACTIVE` or `WITHDRAWN` (with an `UNKNOWN` fallback); withdrawal, out-of-stock
  and sale are not equated.
- `mapProductListingUserState` maps the optional `userState` from detail and collection
  responses. Each section is optional and stays absent when the backend omits it (a delegated
  credential without that read scope); the mapper never defaults an omitted section, and
  `patchListingUserState` updates never create one. Display code may fall back to the
  conservative default (not watching, no unseen notifications, sensitive content hidden). `hasUnseenNotification` derives from a non-empty unseen-notification ID array.
- The `searchFilter` section maps only `matched`, `userSearchFilterId`, `userSearchFilterName` and
  `matchFeedback`. Its `hidden` flag marked matches over a monthly match quota; no plan limits
  matches any more, so the backend keeps it deprecated and always `false` (#1404,
  [backend#3176](https://github.com/aura-historia/backend/issues/3176)). The UI neither maps nor
  reads it; drop it from fixtures when the regenerated client removes it.

### Listing history

- `getProductListingHistory` takes an optional `currency`. The product page requests the preferred
  currency; omitting it returns source values only. `productListingHistoryQueryOptions` forwards the
  currency in the generated query key, so source-only and each currency are separate cache entries
  and a preference change never shows history for another currency.
- Monetary history values keep their source `amount`/`currency` and may carry a backend `display`
  projection (`amount`, `currency`, `fxRateId`, `capturedAt`) from the latest snapshot at or before
  the entry. A range keeps `min`/`max`/`currency`; a main-price projection carries `type` and is a
  range or, when its bounds round to one amount, a single amount. The mapper keeps both on discovery prices/estimates and both sides of price and
  estimate changes, and drops a malformed or unsupported projection rather than coercing it.
- `TITLE_CHANGED` keeps the full previous and current original text with its language; `null`
  marks an absent side. The timeline names the change (added, updated or removed) under the
  Details filter and never quotes the source text.
- `DESCRIPTION_CHANGED` is a marker without text, like `DELIVERY_CHANGED`: the mapper returns
  `{ type }` alone, even when an older backend still sends `previous` and `current`, and the
  timeline shows one "Description updated" line, never "added" or "removed". A discovery snapshot
  carries no description.
- A missing projection is normal (no snapshot or quote, including snapshots taken before a currency such as ARS was supported).
  The timeline then shows the labelled source amount; converted values show their source amount
  and snapshot capture time. The chart offers one requested-currency series built only from
  `display` values, with gaps for missing projections, ranges and on-request or null prices, next to the
  unchanged source-currency series. Never plot source amounts on the requested-currency axis. A
  history priced only in the requested currency shows just its source series.

### Identity, cursors and caches

- Prefixed IDs (listing, source, FX, user, `at_` tokens) are opaque strings. Never parse them as
  UUIDs or extract slugs from them.
- Every query that caches listings (search, detail, landing, similar, dealer, shop, watchlist,
  saved-search matches and previews) uses a `productListingQueryKeys` key under the single
  `["productListings"]` root. Never key listing data with generated `*QueryKey` helpers or ad-hoc
  prefixes. Include a non-secret `viewerCacheKey` when a key is partitioned per account (the
  watchlist), so one viewer's state never shares an entry with another's or with anonymous data.
- Listing `userState` is a copy embedded in every cached listing. Change it only through
  `patchListingUserState` (`src/features/product/catalog/lib/listingUserStateCache.ts`), which
  updates mapped listings, infinite pages and the raw `{ item, userState }` detail DTO alike, and
  skips other viewers' partitions. Apply it after the backend confirms the write, then invalidate
  the listing root.
- Pending watchlist writes are shown through `useListingWatchlistState`, which overlays this
  listing's pending mutations on the cached state; caches are not rewritten optimistically, so a
  failed write has nothing to roll back and cannot undo another listing's change. Writes to one
  listing share a mutation `scope` and run in order.
- The product detail cache keeps the raw personalized DTO so SSR dehydration stays serializable;
  map it at the page boundary.
- Search preserves the complete FX-pinned `searchAfter` object as one JSON query value and resets
  it when criteria or currency change. Watchlist and match cursors are endpoint-specific tuple or
  string formats; there is no universal cursor type. Saved-match pagination stops on an absent
  cursor.
- Sign-in, sign-out and viewer changes remove listing (the whole `["productListings"]` root),
  account, notification, saved-search, own-source, application, access-token and `admin` caches,
  aborting pending private reads so late responses cannot repopulate them. Pending listing writes
  are removed from the mutation cache, and a write that settles after a viewer change does not
  touch the next viewer's caches. See [privacy alignment](privacy-policy-alignment.md).

### Geography

Shared models live in `src/data/internal/geography`; formatting helpers in
`src/features/geography/lib/formatGeography.ts`. Product UI stays in the feature slices.

- **Reference data:** country and subdivision codes are validated against the vendored Debian
  `iso-codes-4.20.1` release (`reference/iso-codes-4.20.1`, the same snapshot and SHA-256 hashes as
  the backend, with its LGPL-2.1-or-later license and notices). `python3
  scripts/generate_geography_reference.py` regenerates
  `src/data/internal/geography/reference/isoCodes.gen.ts` and the `subdivisionNames.*.gen.ts`
  tables (do not edit them); `--check` and the script tests fail when the tables or sources drift.
  A new release needs a new snapshot, not a replacement. Countries are exact uppercase alpha-2 codes
  and subdivisions complete ISO 3166-2 codes; no trimming, case folding, aliases or alpha-3. Country
  names come from `Intl.DisplayNames` with the route language and fall back to the code, except
  where places make URLs (see **Place slugs**).
  Subdivision names, which `Intl` lacks, are shown in the route language (#1406): the CLDR 46
  subdivision names vendored in `reference/cldr-46` (Unicode-3.0, hash-checked like iso-codes),
  one generated table per app language (`subdivisionNames.de.gen.ts` …). A code CLDR does not name
  in that language falls back to the English name, then to the release's official local name, so
  every table names every code. The generator drops CLDR's disambiguation and defunct markers
  (`Savanes²`, `Centar †`) and capitalizes names CLDR writes in lower case; it keeps CLDR's type
  words (`Provinz Nordholland`). `useSubdivisionNames` lazily loads only the page language's
  table and returns the code until it has loaded. Region search matches the shown name and also
  the official local name (`subdivisionNames.local.gen.ts`, loaded only while searching), so
  `Bayern` finds Bavaria in English; a name or a word in it that starts with the text ranks first.
- **Place slugs:** pages that put a country or subdivision in their URL
  (`/en/providers/in/germany/bavaria`, `/de/providers/in/deutschland/bayern`) use generated, deterministic
  tables, never `Intl` at render. `countryNames.<language>.gen.ts` holds the CLDR 46 territory names
  vendored in `reference/cldr-46/territories` (cldr-json `46.0.0`, `cldr-localenames-full`,
  hash-checked), CLDR's default name except the short forms of Hong Kong and Macao, else English,
  else the release's name. `placeSlugs.<language>.gen.ts` maps each country code and each
  subdivision code to a slug of the name that language shows (lowercase ASCII words joined by
  hyphens; German spells umlauts `ae`, `oe`, `ue`, other languages drop accents; letter
  abbreviations and possessives stay one word, `washington-dc`, `hawkes-bay`, while elisions keep
  their hyphen, `cote-d-ivoire`). A slug is unique among countries, and among the subdivisions of
  its country; names that slug alike all take their own lowercase code as a suffix
  (`la-rioja-lo`, `la-rioja-ri`) and a name without ASCII letters becomes its code. The generator fails when slugs stay ambiguous; the script tests and
  `PlaceReference.test.ts` check uniqueness and the round trip in every language.
  `loadPlaceSlugs` (`src/data/internal/geography/PlaceReference.ts`) resolves a slug exactly, in
  its own language only (a subdivision only within its country); another language's slug or a
  differently cased one does not resolve. Route loaders and components share the plain
  code/name/slug lists of `countryPlacesQueryOptions` and `subdivisionPlacesQueryOptions`
  (`src/features/geography/api/placeQueries.ts`), so SSR and hydration render the same names.
  `subdivisionNamesQueryOptions(language, codes)` holds the names of just the given regions, for a
  page that shows a few in its first paint, so SSR dehydrates only those. A
  new CLDR or ISO release can change slugs; treat that as a URL change.
- **Place locatives:** a sentence that puts a place after a preposition ("Dealers in Bavaria")
  uses `loadPlaceLocative(language, code, name)` (`src/data/internal/geography/PlaceLocative.ts`),
  which returns the preposition with any article and the name as it stands after it (`in der ` +
  `Schweiz`, `aux ` + `Pays-Bas`, `in den ` + `Vereinigten Staaten`). The tables in
  `src/data/internal/geography/locatives/locatives.<language>.ts` are hand-curated, not generated:
  each language's rule (`locativeRule`, e.g. French "en" before feminine names and vowels, "au"
  before masculine ones) and `LOCATIVES`, the places the rule gets wrong, written `prefix|name`.
  Every country and the top-level regions of the countries with dealers or estimates (AT, CH, DE,
  ES, FR, GB, IT, NL, plus nested places with dealers such as Paris) were checked in all five
  languages; other regions follow the rule, which can miss an article. When a country gains
  dealers, check its regions' phrases (`PlaceLocative.test.ts` lists samples) and add exceptions.
  Like the slug tables, they are loaded per language and read no `Intl` data.
- **Place hierarchy:** `subdivisionParents.gen.ts` maps each subdivision that ISO 3166-2 places
  inside another to that subdivision (`FR-75C` Paris → `FR-IDF` Île-de-France, at most two levels
  deep in `iso-codes-4.20.1`); top-level subdivisions have no entry. The generator fails on a
  parent of another country, an unknown code or a cycle. `subdivisionPlacesQueryOptions` gives
  each subdivision its `parent` (`SubdivisionPlace`), so place pages nest their URLs
  (`/fr/providers/in/france/ile-de-france/paris`) and add a nested region's counts to the regions it
  lies in.
- **Country outlines:** the coverage map draws countries from
  `src/data/internal/geography/reference/countryShapes.gen.ts`, one SVG path per ISO 3166-1
  alpha-2 code, read through `WORLD_COUNTRY_SHAPES` (`CountryShapes.ts`). `node
  scripts/generate-country-shapes.mjs` builds it from Natural Earth's 1:110m Admin 0 countries
  (public domain) in the `world-atlas` package (ISC; notice kept in the table's header), pinned
  with `d3-geo` and `topojson-client` as exact dev dependencies: Equal Earth, fitted to a
  1000 × 470 frame, coordinates to 0.1, Antarctica dropped. Natural Earth's numeric ids map to
  alpha-2 through the vendored iso-codes release; Northern Cyprus and Somaliland are dissolved
  into Cyprus and Somalia, and Kosovo, which ISO 3166-1 does not list, is an outline without a
  code. Microstates below that scale (Monaco, Malta, Singapore, …) have no outline; the page's
  country list names them. `--check` fails when the table differs from what the script writes, and
  `CountryShapes.test.ts` runs it. Do not edit the table; change the script or the pinned package
  and regenerate.
- **Assertions and derived data:** `GeographicAssertions` holds caller-asserted, verbatim text and
  codes; absent and null facts stay absent. A `UserAddress` keeps its asserted `geography`
  separate from `resolution` (status, provider-derived geography and position). Party
  `geography` and `position` are caller assertions; public discovery keeps its `basis`, and
  listing geography is always `SOURCE_DEFAULT_DERIVED`, never verified custody.
- **Unsupported values:** an unknown release, code, unit, precision, role, scope or kind is never
  coerced. Listing geography with an unknown basis or release is dropped; individual facts are
  omitted. Management views set `hasUnsupportedValues` so replacing writes do not erase omitted
  values. A saved-search predicate with any unrecognized value maps to `UNSUPPORTED_GEOGRAPHY`
  rather than a narrower predicate.
- **Positions and distances:** coordinates must be finite and in range, `(0, 0)` is valid, and a
  point always has explicit precision. Radii keep their supplied amount and unit (positive, at
  most 20,000 km equivalent). `roundDisplayDistanceKm` rounds distance to evidence (0.1 km
  premises, 1 km street, 10 km otherwise); never round a continuation value.
- **Search predicate:** listing search, saved searches and Party-location discovery share one
  `GeographicSearch`; `validateGeographicSearch` mirrors the backend rules (set limits,
  subdivisions within supplied countries, numeric origin for radius or distance order, no origin
  or mode without proximity). Distance ordering replaces the ordinary `sort`. The search page's
  Location filter (`SearchLocation` in `src/data/internal/search/SearchLocation.ts`) is either a
  region search (countries or regions, never both, because the API joins the two sets with AND)
  or a distance search from a starting point (`near`): the account's search location, an own saved
  address or the current browser location. It always sends `mode: APPROXIMATE` (the backend
  default is strict; the page offers no other mode since #1391), and sends nothing until the starting
  point's point is known (`useSearchOrigin`); without one it searches without the distance limit.
  Saved searches map
  `geography` separately from `SearchFilterArguments` (`UserSearchFilter.geography`): omit it in a
  patch to keep the private snapshot, send `null` to clear and a complete predicate to replace it.
  `resolveGeographyChange` (`saved-searches/lib/savedSearchLocation.ts`) decides which: an edit
  that leaves the Location step alone omits it, as do rename, pause, resume and email-alert
  changes; removing the location (or Near set to Everywhere) sends `null`; any change sends the
  whole predicate. Duplicating copies the stored predicate verbatim. Saving from the search page
  or the wizard copies the starting point's resolved point into `origin` (never an address
  reference), the radius in its supplied unit and `mode: APPROXIMATE` (always sent with a radius,
  because the API defaults to strict); places are copied as they are. Search filters have no
  distance order: the search page's distance sort is not saved, like any sort, and a stored
  `distanceOrder` is dropped when the Location step replaces the predicate. A predicate the app
  cannot read (`UNSUPPORTED`) or the wizard cannot edit (places and a distance together, an order
  without a distance) is kept as saved or removed as a whole. `previewUserSearchFilterMatches`
  receives the same `geography` the save will send.
- **Query serialization:** the generated client serializes only one object level, so pass
  `listingGeographyQuerySerializer` (listing search; `searchAfter` stays a JSON string) or
  `partyLocationDiscoveryQuerySerializer` (`geography` and `searchAfter` deep objects) as
  `querySerializer`. They emit indexed brackets, e.g. `geography[countries][0]=DE`, as the backend
  parser expects.
- **Cursors and revisions:** address and Party-location pages return `next` (send as `after`;
  stop when absent). The discovery `searchAfter` is `{ locationId, distanceKm? }` with an
  unrounded distance; send it back unchanged with the same query. Address and destination writes
  carry `expectedVersion`; Party-location and source-default writes `expectedRevision`. A `409
  CONFLICT` means stale state: refetch, never retry blindly.
- **Creates:** `createUserAddress` and `createPartyLocation` (including relocation) take no
  `Idempotency-Key`; the backend ignores the header and assigns a new ID to every accepted create,
  even for equal content. Never resubmit a create automatically: the mutation sets `retry: false`,
  no HTTP helper or interceptor retries, and a submission is ignored while one is pending. Keep
  equal-content resources as distinct IDs; never deduplicate them by label or address. After an
  ambiguous outcome (no response, `408`, `429` or `5xx`), keep the draft, say the create may have
  succeeded and refresh the authoritative collection before offering another deliberate create; a
  failed refresh leaves the outcome unresolved and blocks resubmission until a refresh succeeds.
  Equal content cannot identify the original request. A relocation keeps the old location's
  expected revision; a repeated committed relocation returns `409`, which refreshes the locations
  and keeps the draft, never substitutes a newer revision or resubmits. The address book
  (`useCreateUserAddress` in `features/account-management/hooks/useUserAddresses.ts`) follows the
  same policy and never changes the browsing destination when an address is saved. An address
  replace that returns `409` loads the current version with `getUserAddress` and keeps the draft;
  saving again sends that version. A delete refreshes the addresses and the browsing destination.
  The browsing destination (`useSetBrowsingDestination` in
  `features/account-management/hooks/useBrowsingDestination.ts`) is never retried: it sends
  `{expectedVersion, destination}` with the version that was read, a `409` refetches the
  destination so the switches show the latest choice, a `404` (the chosen address is
  gone) refreshes the addresses and the destination, and a success refreshes the addresses, whose
  `preferred` flag follows it.
  Addresses with `hasUnsupportedValues` cannot be edited, only deleted. Backend runtimes older than
  backend#2081 still require the header, so release this webapp only with or after the keyless
  backend.
- **Commands:** source-default evidence is opaque text whose scope follows the field; omitted
  applicability retains, `null` removes. Party-location corrections keep omitted members, `null`
  clears geography, position or evidence, and `roles: []` clears roles. The location-management
  grant is an explicit admin `PUT` of `{ granted }`, independent of partnership membership.
- **Caches:** use `geographyQueryKeys`. Their roots are viewer-scoped and removed on viewer
  changes; private reads use `cache: "no-store"`, the query `signal` and no retries. Geographic
  listing searches and discovery responses are private and `no-store`, including anonymous ones.

### Provider directory

The public provider directory, its country and region pages and the coverage map share one data
layer ([#1474](https://github.com/aura-historia/webapp/issues/1474)).

- **Rule:** a provider is listed and counted when it has at least one ingestion method
  (`ingested=true`), whether or not it has live listings. The list always sends `ingested=true`,
  and the coverage counts the same sources, so a coverage count equals the list's `total` with the
  same type, country and subdivision at its `asOf`. The public overview (`sourcesIndexed`,
  `countries`) counts sources with live listings and stays separate; never mix the two figures.
- **Models:** `PublicListingSource` (`src/data/internal/shop/PublicListingSource.ts`) carries
  `type`, `country` and `subdivision`; `PublicListingSourcePage` the page's `total` and
  continuation. `ListingSourceCoverage` (`ListingSourceCoverage.ts`) holds the counts per type in
  total, per country and per subdivision, `withoutCountry`, `withoutSubdivision`, `asOf` and each
  country's optional `estimate`. A source located by subdivision only counts under
  `withoutCountry`.
- **Queries:** `providerDirectoryListQueryOptions(filters)` and `providerCoverageQueryOptions()`
  (`src/features/provider-directory/api/providerDirectoryQueries.ts`) are shared by route loaders
  (`ensureInfiniteQueryData`, `ensureQueryData`) and the hooks `useProviderDirectoryList` and
  `useProviderCoverage`. The cache keeps the response bodies, which SSR dehydrates as they are;
  `select` maps them, so a coverage snapshot that fails its checks is the query's error, and a
  loader that needs mapped data maps the body itself. Filters are normalized before they become
  the key and the request (types once each in a fixed order, no type filter for none or all types,
  the query trimmed with whitespace collapsed as the API does), so equal directories share one
  entry. Pages hold `PROVIDER_DIRECTORY_PAGE_SIZE` sources; the continuation is opaque and bound
  to the filters. `providerDirectoryListQueryOptions(filters, startAfter)` can start after a
  continuation, for a page reached through the directory's crawlable `?after=` link; the start is
  part of the key.
  Both requests are anonymous, also for signed-in visitors (the list passes `security: []`, since
  the generated operation would attach the bearer and so make the response private), and are
  edge-cached for five minutes, which is their `staleTime`.
- **Subdivision filter:** `subdivision` matches the source's own subdivision exactly, never the
  subdivisions ISO nests in it: `subdivision=FR-IDF` leaves out sources located in `FR-75C`
  (Paris). The coverage counts each source once, in its own subdivision, likewise. Place pages
  therefore add nested regions' counts to their region themselves (`buildPlaceDirectory`) and list
  a region's own sources only, with its nested places linked above the list.

### Shipping

Shared models live in `src/data/internal/shipping`
([#1118](https://github.com/aura-historia/webapp/issues/1118)); the backend contract is its
[shipping document](https://github.com/aura-historia/backend/blob/develop/docs/shipping.md).
Shipping terms are advertised arrangements, never quotes, totals, landed costs or delivery
promises.

- **Consumer reads** (`ListingShipping.ts`) have four distinct shapes. The response's purpose picks
  the shape, not the item's DTO: search, similar, watchlist, saved-search preview and matches and
  the auction catalogue carry the bounded summaries (`ListingShippingSummary`,
  `PersonalizedShippingSummary`), even when their item is detail-shaped; by-ID and by-slug detail
  and the watchlist `PATCH` response carry the details (`ListingShippingDetail` with effective
  terms, `PersonalizedShippingDetail` with the destination and its assessed options). The public
  `item.shipping` is the same for every viewer; the private `userState.shipping` exists only for a
  signed-in user with a selected, permitted browsing destination.
- **No nulls, no inference.** Consumer projections never hold `null`: absent facts are absent
  members and an object without information is absent itself (tests assert this at every depth).
  A missing summary is never a no-shipping assertion; missing `userState.shipping` means no
  disclosed assessment. Only `NOT_OFFERED` is a negative. An unknown eligibility reads as
  undetermined, unknown required inputs and explanation codes are dropped, an area that cannot be
  read stays in its place as `UNSUPPORTED` (it never matches, so it never widens coverage), an
  unreadable policy is `UNSUPPORTED`, and an unreadable condition sets
  `hasUnsupportedConditions` instead of disappearing. Management revisions, profile IDs, the terms
  schema marker, sites and evidence never appear in consumer models.
- **Money.** Amounts stay integer minor units in their own currency (`ShippingMoney`); every price
  kind (`FREE`, `FIXED`, `FROM`, `ESTIMATED_RANGE`, `EXTERNALLY_CALCULATED`, `ON_REQUEST`) is its
  own member, with the charge basis, qualifying scope and known components. An unreadable price
  drops the rate (unknown), never becomes zero. Details keep the source `price` and, only next to
  a readable `display` valuation, the backend's converted `displayPrice`; `display` stays only when
  a value was converted. The collection `pricePreview` is one self-contained service, basis and
  price (in the requested currency when convertible), not a total and not proof that a shipping
  filter matched; it is dropped when its valuation cannot be read. The client never converts,
  never picks a cheapest rate and never infers zero or exact prices from absence.
- **Destination.** A destination on an unknown reference release withholds the assessment. The
  assessment's `attribution` is not mapped (see "Geodata attribution").
- **Geodata attribution.** The contract's `attribution` fields (`UserAddressAttribution`,
  `PublicLocationAttribution`, the address-suggestion list's and the delivery assessments') are
  not mapped: the terms and privacy policy link the Amazon Location attribution page, which is
  how AWS asks for attribution (Service Terms §82.10), so no screen repeats it. The backend's
  "display it next to that geography" wording is tracked in aura-historia/backend#3344.
- **Protected contracts** keep their own semantics. `ShippingTerms.ts` models the strict
  `SHIP_TERMS_V1` terms with every member present and `null` for "not asserted", and round-trips
  them exactly; zones, services and areas keep their order and IDs stay opaque. A profile or
  delivery configuration with any value this app cannot read is not modeled
  (`hasUnsupportedValues`): it may be retired, restored or cleared, never replaced from a partial
  model. `ShippingProfile.ts` maps profiles (`managementRevision` is the `expectedRevision` of every
  command, `termsRevision` advances only with content), keyset pages and the default, and builds
  the create (`creationKey`), replace, lifecycle, assign and clear bodies; evidence is write-only.
  `ListingDelivery.ts` maps the protected configuration (`LISTING_DELIVERY_V1`) and builds the
  revision-checked command with `UNCHANGED`/`CLEAR`/`SET` members and `INHERIT`/`CLEAR`/`REPLACE`
  overrides. The browser never sends the producer-only `import` envelope.
- **Search predicate** (`ShippingSearch.ts`): whole-country destination, optional service,
  inclusive per-item maximum in minor units and `collectionOffered`. `validateShippingSearch`
  mirrors the backend rules; `mapToBackendShippingSearch` states the release and interpretation
  explicitly. A stored predicate with any unreadable value is `UNSUPPORTED`, never a narrower one;
  saved-filter patches omit it to keep it, send `null` to clear it and a whole predicate to replace
  it. `shippingMatchValuation` keeps a match's immutable FX basis apart from the item's price
  valuation. Search never sorts by shipping price, and absence from results never proves that a
  listing does not ship; the ranking disclosure is unchanged.
- **Search page** (#1120): `SearchShipping.ts` keeps the predicate in the URL as `shipTo`,
  `shipMax` (major units of `shipCurrency`, exact to the currency's minor units), `shipCurrency`
  and `pickup=true`, with the pinned reference release. A maximum is always sent as
  `WHOLE_COUNTRY_PER_ITEM_FX_V1` (any advertised currency, converted into the maximum's
  currency); without one the default `WHOLE_COUNTRY_PER_ITEM_V1` is stated. The page offers no
  service filter. A malformed or contradictory set drops the whole predicate, never a part of
  it. `useSearch` sends `shipping` only as a complete, valid predicate (no filter sends none;
  `NONE` is never sent), keys the query with `shippingSearchQueryKeyPart` so any changed member
  restarts pagination, keeps the FX-pinned continuation and maps a `400` on a `shipping` field to
  `ShippingSearchError`. The maximum's currency is independent of the display currency. Results
  are never filtered client-side.
- **History.** `DELIVERY_CHANGED` maps to `{ type: "DELIVERY_CHANGED" }`, a marker without terms
  shown as "Delivery terms updated." under Details. Shared profile edits never add one.
- **Errors** (`ShippingErrors.ts`): `classifyShippingError` groups the contract codes.
  `SHIPPING_TEMPORARILY_UNAVAILABLE` (503) is retryable, `SHIPPING_STORAGE_ERROR` (500) is not,
  `SHIPPING_STALE_REVISION` and `SHIPPING_REVISION_EXHAUSTED` mean refetch, the
  creation-key, not-found and ineligible codes need a different choice, and the `SHIPPING_IMPORT_*`
  codes concern producers only. `apiErrors` translates every code a browser can meet.
- **Caches and privacy.** Listing reads stay under `productListingQueryKeys`. A listing search key
  must hold the complete shipping predicate (`shippingSearchQueryKeyPart`) next to the currency,
  and search continuations keep their FX-pinned `searchAfter`. Setting the browsing destination,
  or editing or deleting the saved address behind it, invalidates the listing root, so no listing
  keeps another destination's assessment; viewer changes remove the root as before. Server-side
  detail reads drop `userState.shipping` (`withoutPrivateShipping`) so the destination and its
  assessment never enter the SSR payload, and the content-notice loader keeps no viewer state.
  Management and delivery reads use `shippingQueryKeys` (viewer and source in every key,
  registered as viewer-scoped), `cache: "no-store"`, the query `signal` and no retries.
- **Fixtures.** `src/data/internal/shipping/__tests__/fixtures/listing-shipping` holds the four
  merged backend read fixtures verbatim (backend `16ac219`, unchanged since `cb2b1f1`;
  `src/aura-historia-contracts/tests/fixtures/listing-shipping`; git blobs `cb2f3c4b`
  anonymous collection, `b3f172c8` anonymous detail, `fd4795e3` personalized collection, `ae844db7`
  personalized detail). Biome skips the directory (`biome.json`) so they stay byte-identical;
  replace them with the capture when the backend changes them.
- **Saved searches** (#1121). The wizard's own Delivery & pick-up step (step 4) edits the predicate with the
  search page's controls (`ShippingFilterFields`); `resolveShippingChange`
  (`saved-searches/lib/savedSearchShipping.ts`) decides what a save sends: an untouched edit omits
  `shipping`, a reset sends `shipping: null`, a duplicate copies a readable predicate, and a change
  replaces it whole. `editShippingSearch` keeps what the controls do not offer: a
  `WHOLE_COUNTRY_PER_ITEM_V1` maximum stays source-currency, a stored `service` stays while there is
  a country, and an unchanged country keeps its `referenceRelease`; a new maximum is `FX_V1`. An
  address (asserted country only) or the country preference chosen as the country adds
  `acceptShippingDestination`; a `BAD_BODY_VALUE`, `403` or `404` answer
  (`isShippingDestinationRejection`) clears the country and its maximum (pick-up stays) and asks
  the user to choose the address again, so nothing unconfirmed is saved. `UNSUPPORTED` predicates
  are kept until removed and hold the preview back. Free plans cannot save `shipping`
  (`SEARCH_FILTER_RESTRICTED_FEATURE`), so it is a restricted group. Criteria name the predicate in
  `useSearchFilterCriteria` (`describeShipping`); a match's `shippingMatchValuation` is shown by
  `ShippingMatchEvidence`, never recalculated, and feedback never removes it.

### Errors

`mapToInternalApiError` accepts the uppercase source types (`QUERY`, `PATH`, `HEADER`, `BODY`) and
returns a safe unknown-error fallback when an endpoint has no problem body. UI shows translated
stable error codes, never raw server detail.

## Account preferences

- `mapToInternalUserAccount` keeps absent names, language, currency and measurement units absent.
  The account has no audit dates, addresses or Stripe customer identifier (only the admin
  endpoints return it, and the admin mappers leave it unmapped). The email and
  `marketingEmailConsent` are read-only, and the backend truncates names to 64 characters.
- The admin user profile form never edits the email: `PatchAdminUserData` has no email member,
  and the dialog shows the canonical address as read-only text.
- `mapToBackendUserAccountPatch` preserves omitted fields and explicit nulls for clearable
  preferences. `showUnassessedOrSensitiveContent` accepts only a boolean: omission leaves it
  unchanged and null is rejected before sending. Registration sends the chosen value explicitly.
- Content visibility lives in the authenticated account query, separate from browser
  currency/unit preferences and tracking/map consent. Server and first-client rendering use
  deterministic defaults and server-provided preferences.
- Assessments distinguish `ALLOWED`, `REQUIRES_CONSENT` and unassessed content; a returned URL
  alone is not an allowed assessment. `REQUIRES_CONSENT` carries a `category` (`NAZI_GERMANY` or
  `NUDITY`); both hide images the same way, and the viewer's one preference unlocks both.
  Notification images have no assessment and require the visibility preference. Public SEO only
  publishes images assessed `ALLOWED`.

## Own access tokens

- Own-token DTOs are mapped in `src/data/internal/access-tokens`. Admin token metadata uses a
  separate, secret-free DTO and must not reuse the own-token read model.
- Create, read and patch all use `scopes` and `expires`. Create always sends `scopes`, including
  `[]`, and omits `expires` for a token without expiry. On patch, omission preserves state,
  `scopes: []` clears permissions and `expires: null` clears expiry. Null names or scopes are
  rejected before sending. Edits submit only changed fields.
- `OwnAccessTokenData` is secret-free and has no masked value, token type or audit timestamps;
  `AccessToken` keeps only ID, name, scopes and expiry. The list includes expired tokens: the
  section resolves expiry against the clock after mount (never during render), marks expired
  tokens and lists active tokens first, then by name.
  `CreatedAccessTokenData` carries only the ID and the one-time plaintext.
- The list is `OwnAccessTokenListEntryData`, mapped by `mapToOwnCredentials`
  (`OwnCredentials.ts`, [#1238](https://github.com/aura-historia/webapp/issues/1238)) into
  `personalTokens` and `connectedApps`. Every entry with a `client` belongs to one `ConnectedApp`
  keyed by `client.clientId`: a registered client's token entries are grouped together (each keeps
  its `accessTokenId` and `expires`), and a metadata document client's connection entry
  (`connectionId`, `created`, `lastUsed`, no `accessTokenId`) becomes its `connection`; scopes are
  the union of the entries'. An entry without `client` stays a personal token when it has an
  `accessTokenId`; anything else is left out. Never key an app by `accessTokenId`. Edit and delete
  stay limited to personal tokens; an app is ended with `disconnectMyOAuthClient`
  (`DELETE /v1/me/access-tokens?clientId=…`, `204` even when nothing was connected), which needs
  the Cognito session (an Aura access token gets `403`). Delete all deletes personal tokens only.
- The admin listing uses the same grouping (`groupAdminCredentials` in `AdminAccessToken.ts`) over
  every loaded page; `mapToAdminCredentialEntry` checks each entry's `userId` against the selected
  user. Connection entries are read-only there: the admin API deletes single tokens by
  `accessTokenId` or everything for the user, which also ends connections and withdraws pending
  approvals. Origins are shown through translated labels, never the raw value.
- New tokens default to no scopes; editing scopes replaces the whole grant set. Only the
  supported scope enum is modeled: `ACCESS_TOKEN_SCOPES` mirrors the 23 backend
  `AccessTokenScopeData` values exactly (no aliases or remapping), `ACCESS_TOKEN_SCOPE_METADATA`
  supplies localized labels and descriptions in every locale that disclose deletion, billing,
  dissolution and ingestion-configuration capabilities, and `ACCESS_TOKEN_SCOPE_GROUPS` groups them
  by domain for display only. A registry test fails when the enum and the registry drift.
- Read and write scopes are independent capabilities: a write scope never implies its read
  sibling (for example, `search-filters:write` does not read saved searches; use
  `search-filters:read`). The UI never couples or auto-selects them, and an expanded registry never
  broadens existing tokens or OAuth client registrations.
- The own-token create and edit dialogs share `AccessTokenScopesField`: a three-state "Select all
  permissions" control and a Select all / Clear action per group select scopes only on an explicit
  click (they never infer one scope from another) and emit them in `ACCESS_TOKEN_SCOPES` order. The
  administrator-only group (`administratorOnly`) is offered only when the account role is ADMIN
  (`accessTokenScopeGroupsFor`); this is display only and the backend still authorizes every
  scope. The bulk actions stay disabled until the account role has loaded. Scopes an account cannot see stay in the form value untouched, so editing a token never
  drops a grant it already holds, and an edit sends `scopes` only when the set differs from the
  saved one.
- A scope only narrows what a credential may do. Administrative scopes (`auctions:*`,
  `parties:*`, `partnerships:*`, `admin-overview:read`, and the administrator parts of
  `product-listings:*`, `listing-sources:*` and `partnership-applications:*`) succeed only for
  accounts that already have administrator access. `product-listings:read` also covers partner
  single-listing reads for sources with an active Partnership grant, so it is grouped with the
  partner scopes;
  ListingSource and Partnership access still applies where an operation requires it (the admin
  ProductListing operations need none). Copy must not imply that a scope grants a role, and the
  frontend never emulates backend authorization.
- `listing-sources:write` enables or replaces WooCommerce/Shopify ingestion configuration, including
  a write-only webhook secret, for sources with partnership write access, and also covers
  administrator ListingSource create/update/delete. `listing-sources:read` covers private
  ListingSource reads. Both are opt-in; the integration guide preselects only
  `product-listings:write`.
- Only the create result contains plaintext. Hold it for the confirmation dialog only: never in the
  token-list cache, logs or storage, and discard it when the dialog closes.

## Granted listing sources

- `OwnListingSource` (`src/data/internal/listing-source/OwnListingSource.ts`) contains only
  `listingSourceId`, `listingSourceSlugId` and `name`. Do not enrich it with admin requests or infer
  ownership, partner status, metadata-edit permission, configuration or token scope from it.
- `getMyListingSources` returns one bounded page, `{ items, next? }`
  (`AdministeredListingSourcesPageData`, at most 100 items); `next` is an opaque, actor-bound
  continuation sent unchanged as `after`, and its absence marks the last page. `mapToOwnListingSourcePage` maps a page and
  `combineOwnListingSourcePages` joins the loaded pages in order by `listingSourceId`: equal names
  stay distinct sources, and a source repeated across live pages (renamed between reads) keeps its
  first entry.
- `useOwnListingSources(enabled)` is one infinite query under `OWN_LISTING_SOURCES_QUERY_KEY` with
  `no-store`, cancellation, zero stale time and inactive retention, and no retries. It loads the
  first page of 100 and requests each later page only on `loadMore()`; consumers say the list is
  incomplete while `hasMore` is true and never present the loaded pages as every grant. A failed
  first page or refresh sets `isError` and withholds every loaded page (`sources` is empty); a
  failed next page keeps the loaded pages, sets `isLoadMoreError` and can be requested again.
  `loadMore()` does nothing while another read runs, since it would cancel a refresh midway.
- The loaded pages are not evidence of authorization for a later write; the backend decides every
  operation. An empty last page means no current access; an empty page that carries `next` does
  not.
  Viewer changes remove the query and abort pending pages (see **Identity, cursors and caches**);
  partnership grant changes reset it, cancelling pending pages and restarting from the first page
  rather than re-walking old cursors.
- A view treats a single source as the only choice only when it is also the last page. A choice is
  used only while its source is among the loaded grants: a source dropped by a refresh or restart
  is no longer selected or submitted, and the custom integration page keeps a choice per viewer.
- Release this webapp only with or after the paged backend
  ([backend#2249](https://github.com/aura-historia/backend/issues/2249)): an older array response
  has no `items` and fails the read closed.
- The partner portfolio (`/$lng/partners/providers`) is read-only: name, ID (with copy) and a
  link to the public provider page by `listingSourceSlugId`. There is no partner
  metadata update contract; do not substitute `adminUpdateListingSource`. The applications page and
  the dashboard overview read the same granted sources only to name existing-source applications;
  an ID the viewer holds no grant for stays an ID. OAuth and the custom
  integration page consume the same hook and its cache; OAuth source selection does not scope the
  OAuth grant, and MCP consent (`requires_listing_source_id=false`) never reads sources.

## Own partnership applications

- List, read and create use `/me/partnership-applications`; the own response contains only `id`,
  `state` and `proposal`, mapped in `OwnPartnershipApplication.ts`. Admin data never enriches the
  applicant view, and timestamps, applicant IDs and approval linkage are not inferred.
- Existing-source proposals send the canonical `listingSourceId` chosen via
  `searchPublicListingSources`; public discovery does not establish ownership or a grant. Proposed
  sources send party name with optional phone/email, and source name with optional URL, image and
  ingestion methods. Empty optional values are omitted; there is no address, domain or shop type.
- Proposals are immutable. Applicants can withdraw `SUBMITTED` or `IN_REVIEW` applications; a 204
  sets `WITHDRAWN` and refreshes, a 409 shows a conflict and refetches. Approval is not a source grant.
