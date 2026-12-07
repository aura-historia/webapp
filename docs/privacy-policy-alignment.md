# Privacy Policy Alignment

This project must keep product behavior aligned with the privacy policy and European/German privacy expectations, especially GDPR/DSGVO and German TDDDG/ePrivacy rules.

This document is an engineering checklist, not legal advice. If a change introduces a new data category, purpose, processor, tracking mechanism, transfer, retention behavior, or consent flow, flag it for legal/product review and update the privacy materials before release.

## Source of truth in the app

Privacy content lives in:

- `src/features/legal/content/privacy/privacy-de.md`
- `src/features/legal/content/privacy/privacy-en.md`
- `src/features/legal/content/privacy/privacy-es.md`
- `src/features/legal/content/privacy/privacy-fr.md`
- `src/features/legal/content/privacy/privacy-it.md`
- `src/features/legal/content/privacy/privacy-asset-map.ts`

The German text is especially important for German-law alignment. Keep all locale files semantically aligned.

## User-data changes that require a privacy check

Run this checklist when code touches any of the following:

- Account data: email, name, user ID, roles, subscription status, language, currency, measurement units, content visibility preferences.
- Authentication/session behavior: AWS Amplify/Cognito, login, logout, session refresh, authorization guards.
- Preferences and cookies: `user-preferences`, `i18next`, localStorage, sessionStorage, consent state.
- Watchlists, saved searches/search filters, notifications, matching, product interactions, analytics events.
- Newsletter or marketing consent, including double opt-in evidence.
- Content notices (`features/content-notice`): the notifier's name, e-mail, explanation and links, sent to `POST /v1/content-notices`.
- Admin content notice review (#1357): administrators read notifiers' names, e-mails, explanations and links at `/admin/content-notices`; nothing is logged, cached beyond the page or put into URLs except a `mailto:` to the notifier.
- Admin saved-search directory (#1460): administrators read every user's saved searches (name, criteria including a saved location's countries, regions and radius, state, notifications, owner user ID) and the owner's name and e-mail through the admin user read at `/admin/saved-searches`; read-only, `no-store`, kept a minute after the page stops using it, never logged; only user and saved-search IDs go into the URL, and analytics drops every admin parameter. A saved starting point is never shown as an address.
- Partner/listing-source/admin data: listing-source and Party (operator) details, contact fields, partnership applications and memberships, auctions, admin product listing records, API access tokens, OAuth clients, suspensions.
- Payment/subscription metadata and Stripe-related behavior.
- Private addresses, the browsing destination, saved-search origins, browser location, and Party locations (see [Geography](#geography)).
- Tracking, analytics, embedded third-party content, maps, pixels, or new outbound processors.
- Logs or error reporting that may include personal data.

## Alignment rules

- `showUnassessedOrSensitiveContent` is an account preference covering both unassessed and sensitive content. It is separate from tracking and external-map consent. Do not migrate an old restricted-symbol consent into this broader preference or persist it in browser preferences.
- Treat missing content assessments as unassessed. Only `ALLOWED` content is displayed without the preference. Redacted image URLs remain unavailable even when the preference is enabled.
- Sensitive content covers both consent categories, `NAZI_GERMANY` (symbols covered by § 86a StGB) and `NUDITY` (nudity, erotica and pornography). One preference unlocks both; do not add a per-category setting or branch image visibility on the category. The preference's tooltip names both kinds. The imprint reserves display restrictions without limiting them to § 86a StGB ("in particular"), while terms § 12 speaks only of sensitive historical depictions; neither was edited for `NUDITY`. Whether the terms need wording for it is a legal/product decision, not a copy edit (see [legal content](legal-content-guidelines.md)).
- Account updates must discard and refetch cached personalized listings, watchlists, saved-search matches/previews, and notifications; merely marking them stale can retain previously visible images. Cancel in-flight refetches before resetting these caches (`cancelRefetches`; first loads keep running and are refetched once they land), and cancel and clear them on account deletion.
- Sign-in, sign-out and viewer changes also remove own-source grants, partnership applications and access-token caches before refetching. Pending private reads must be aborted so late responses cannot repopulate a previous viewer's data. Public SEO images must be assessed ALLOWED, regardless of a signed-in viewer's content preference.

### Newsletter consent

Two distinct flows exist; the privacy policy's "Newsletter and Marketing Communications" section describes both. Federated sign-up uses the standalone flow.

- **Native signup** ([#1035](https://github.com/aura-historia/webapp/issues/1035)): the only registration-time choice is an optional, unchecked checkbox in `SignUpForm`, shown before Cognito sends the verification code, with the shared `newsletter.purpose` wording and privacy link. The initial Amplify `signUp` sends only `custom:marketing_consent` as `"true"` or `"false"`; no version, timestamp, client metadata or browser storage. The backend applies it after verified confirmation and queues provider sync, so confirm and resend use plain Cognito calls and completion never waits for Loops. Do not call the standalone newsletter request for it, and never add a marketing checkbox to the post-registration details step: saving or skipping it is not consent. The attribute is the historical signup request, never current consent.
- **Federated sign-up** ([#1057](https://github.com/aura-historia/webapp/issues/1057)): Google and Facebook cannot set `custom:marketing_consent`, so the backend creates these accounts without marketing consent. After the redirect, new federated users and anyone who used the sign-up button continue to the onboarding steps (first search filter, details, address); the newsletter choice below sits on the details step. "New" is read from the ID token: Cognito username `<provider>_<id>` with an identity created at this authentication. The step is prefilled from the account the backend created from provider claims, falling back to the token's names. For federated users only, it shows an optional, unchecked checkbox with `newsletter.purpose`, a notice naming the address and the double opt-in, and the privacy link. Saving with the box checked sends the standalone request below after the profile is saved, then shows a "check your inbox" toast. Leaving it unchecked, skipping, or a failed profile save sends nothing. Native users never see it, including native users with a linked Google identity.
- **Standalone double opt-in:** every other request (landing-page form; anonymous, signed in, or federated sign-in) calls `PUT /v1/newsletter-subscriptions`. An empty 204 means only that the request was handled. The UI asks the user to check their inbox, does not claim a subscription or delivered email, does not reveal rate suppression or account state, and never sets a local `marketingEmailConsent` value. A verified account email is not a bypass. Use the shared one-purpose wording (`newsletter.purpose`) with the privacy link; there is no checkbox on a dedicated request form, only where the request is combined with other input, as in federated sign-up.
- **Confirmation:** the email links to `/$lng/newsletter/confirm#token=…`. The page is public, request-time SSR, `no-store`, `no-referrer`, noindex, not prerendered and excluded from analytics page views. The fragment is read only after hydration, then removed with `replaceState` and kept only in hook memory: never in storage, query keys, logs, titles, analytics or rendered text. A reload therefore needs the email link again. Nothing is posted on load, prefetch or GET; only the explicit "Confirm subscription" action posts the token, without a bearer credential. A 204 means "confirmation received" (provider sync is asynchronous, and replaying a used link also returns 204), so the copy must not claim delivery or a re-subscription. Afterwards the account query is invalidated and refetched. Temporary failures allow a deliberate retry with the same token; an invalid link offers a new standalone request.
- Pending means a confirmation email was requested. Confirmed is decided by the backend only. The account's read-only `marketingEmailConsent` is the current value; no view shows it yet, and any that does must read it from there rather than infer it.

### Connected AI agents

Source: the backend's `docs/oauth.md` and `docs/mcp.md` ([backend#2815](https://github.com/aura-historia/backend/pull/2815)), reviewed for [#1239](https://github.com/aura-historia/webapp/issues/1239). The privacy policy's "Use of SaaS Features" section (paragraph "AI assistants and other connected applications"), the recipients list and the storage-duration list describe this processing in every locale (registered integrations such as Shopify are named as other applications that show their permissions and disconnect in the same place); the terms' "Acceptable Use and API Access" section covers agent access without change.

- **Connections:** one per user and agent, with the agent's client document URL and self-declared name, the approved permissions, and when it was created and last used. The user disconnects under Access tokens, Connected apps; that revokes every token of the agent at once. Disconnecting does not delete what the agent already received. The policy states no deletion with the account beyond the account-data rule; confirm with the backend before promising one.
- **Tokens:** stored only as hashes; deleted on disconnect, otherwise by scheduled cleanup after expiry. Never render, log or send them to analytics.
- **Client document:** fetched from the agent's own domain to validate it, without user data, and cached for at most one hour. The consent page may load the agent's logo from that domain, which exposes the user's IP address to it.
- **Tool calls and logs:** processed like API calls; logs record the agent's host and security events such as a reused refresh token, never token values or tool results. The agent's vendor processes the results it receives under its own privacy policy.
- The public AI agents page (`/{lang}/ai-agents`) repeats these facts in plain words and links the privacy policy. A new kind of data, a longer retention, a sign-in that asks for other permissions or an agent-side processor needs a privacy review before release.

### Geography

Sources: the backend [geography contract](https://github.com/aura-historia/backend/blob/develop/docs/geography.md) (provider terms, privacy, user address and Party location sections) and [#1077](https://github.com/aura-historia/webapp/issues/1077). The privacy policy's "Addresses, Search Locations, and Geographic Features" section and the terms' service description and partner paragraphs describe this processing in every locale. Map embeds, a new geocoding provider, and residence or address-verification claims need separate review.

- **Approved copy:** use `GeographyDisclosure` (`src/features/geography/components`) with `privateAddress` on address forms, `savedOrigin` when saving a search with a radius origin, `browserLocation` next to the explicit location action, and `publicPartyLocation` on Party location forms. Do not reword these claims in feature slices; change the shared `geography.disclosure.*` keys in all locales and the privacy policy together.
- **Private addresses and origins:** addresses, the browsing destination and saved origins are owner-only, `no-store` data. Never render them into public or prerendered markup, shared query caches, URLs, page titles, analytics, logs or error reports. The search page's distance search names its starting point in the URL only by reference (`near=search-location`, `near=address:<opaque ID>` or `near=current`) and reads the address again from the owner's address book on every load; the ID is useless without the owner's session. Chips, summaries and announcements name the starting point by its label ("Home", "Current location"), never by address text or coordinates, and query keys carry the reference, not the point. Describe a missing point as pending or unresolved, never as a verified, deliverable or residential address. Geocoding is asynchronous and backend-only; the browser never calls a geocoding provider.
- **Saved origins** are independent snapshots: address edits and deletion do not move them, so the UI must not imply otherwise. Saving a search (from the search page or the wizard) copies only the starting point's resolved point, never the address reference, and shows the `savedOrigin` copy; saved searches name it "saved starting point". The wizard preview's query key names the point by reference (`address:<id>:<version>`, `current:<capture>` or `saved:<filter ID>`), never by coordinates.
- **Browser location:** call the Geolocation API only from an explicit user action, show the `browserLocation` copy beside that action, and handle denial without retrying. Use the result as a numeric origin for the current search only; do not persist it in browser storage, and send it to the backend as a saved origin only when the user saves the search. The search page keeps it in memory (`features/search/products/lib/currentLocation.ts`); after a reload or in another tab it is gone and the page offers to use it again. Never infer an origin from IP, language, currency or preferences.
- **Party locations:** active locations expose their exact point, country and region publicly; there is no disclosure setting. Raw addresses, applicability evidence and revisions stay in protected management views. Explain that retirement removes a location from public results with eventual consistency.
- **Address suggestions** ([backend#3014](https://github.com/aura-historia/backend/pull/3014)): while a signed-in user types an address, the typed text and the page language go to the backend's `suggestAddresses`, which asks Amazon Location Service (Frankfurt). Suggestions are display-only: never store, cache, log or put them in URLs; requests are `no-store`. The backend keeps only per-user minute and day counters. A picked suggestion's `placeId` is sent with the address write and redeemed by the backend. The privacy policy's "Address suggestions" paragraph and the `privateAddress` disclosure describe this (status 18 November 2026, pending legal review); show the suggestion attribution with every suggestion list. The Party-location editor (partner Locations page and admin organization page, #1084) uses the same search for business addresses and says so under the field (`partyLocations.hints.addressSearch`). The policy paragraph speaks of addresses entered "in your account"; whether it should name business locations explicitly is open for legal review.
- **Attribution:** wherever accepted provider-derived geography is shown, render `GeographyAttribution` with the contract's `UserAddressAttribution` mapped through `mapToGeographyAttribution`; static pages fall back to the Amazon Location Service attribution page. The privacy policy and terms link that page.
- **Shipping assessments** ([#1118](https://github.com/aura-historia/webapp/issues/1118)): a listing's private `userState.shipping` is assessed for the signed-in user's selected browsing destination, and the detail echoes its effective country, region and postal code. Treat it like the destination itself: owner-only and `no-store`, never in public or prerendered markup, the SSR payload, URLs, logs or analytics. Server-side detail reads drop it (`withoutPrivateShipping`) and the browser fetches it after hydration. Listing caches are viewer-scoped and are invalidated when the destination changes, so another destination's assessment is never shown. Show the assessment's attribution wherever it appears; an assessment whose attribution cannot be read is not shown. Copy must not call an assessment a quote, a delivery promise, a total or proof that the address is deliverable. The privacy policy's paragraph "Delivery information for your search location" (section 6, status 7 December 2026, #1119) and the `privateAddress` disclosure describe this: only an explicitly chosen search location triggers it, country, region and postal code are compared with the provider's published terms on each listing read, the result is not stored and never reaches the provider, and connected applications with `users:read` receive it too. Persisting assessments, sending a destination to a provider, using it for anything but displaying published terms, or a new delivery-related recipient needs a new privacy review. Existing users who already chose a search location get assessments as soon as this ships, so the updated policy must be live no later than the feature (Art. 13 Abs. 3 DSGVO).
- **Analytics:** `googleAnalytics.sendPageView` drops address and coordinate parameters (including nested ones). When it drops any parameter it also sends the page location without the query string, because gtag would otherwise report the full document URL. Events other than page views still carry the document URL, so never put addresses or coordinates in URLs. The one exception for address IDs is the search page's `near` reference above: an opaque, owner-scoped ID, which `sendPageView` drops with the other geographic parameters.
- **Consent:** location features need no analytics or external-map consent and must not change those choices. Loading any map remains gated by external-map consent and needs its own review.

- Data minimization: collect and send only fields needed for the feature.
- Purpose limitation: use data only for purposes reflected in the privacy policy and user expectations.
- Consent: analytics cookies, other non-essential terminal storage and any new tracking must remain gated by valid consent. Google Analytics is the one deliberate exception to "nothing loads before consent": it runs under Consent Mode (`src/lib/tracking/googleAnalytics.ts`). The script always loads, the consent default is `denied` until the user accepts, and in that state it sets no cookies and sends cookieless pings only. Do not add a consent guard around `init` or `sendPageView`, and do not extend this exception to any other tool.
- Analytics parameters: `sendPageView` strips secrets (tokens, passwords, e-mail), OAuth callback and authorization-request parameters (`code`, `state`, `client_id`, `redirect_uri`, `scope`, `resource`, `code_challenge`, …), the sign-in `redirect` target, every admin parameter and all geographic parameters. A new route parameter that can carry personal data or a secret must be added to `FORBIDDEN_PARAMS` in the same change.
- Transparency: if the UI asks for data, explain why when the reason is not obvious.
- No hidden escalation: do not add background tracking, enrichment, sharing, or profiling without explicit review.
- Retention: do not create new persistent storage without considering retention and deletion behavior.
- Security: never expose bearer tokens, Cognito/session details, OAuth secrets, or unmasked access tokens in UI, logs, URLs, or analytics.
- Admin access-token views must use the secret-free admin DTO and must never render raw, masked, hashed, or short-token values. Keep the private token list keyed by its explicit target user and use no-store requests.
- Public listing images load directly from the provider's server, before any consent, so the provider receives the visitor's IP address, user agent and our origin as referrer (site-wide `strict-origin-when-cross-origin`, never the path or query). The privacy policy says so in section 3 ("Images from providers") and lists providers as recipients in section 13, in every locale. Keep that text true if images are ever proxied or cached. Do not set `no-referrer` on them: it does not stop the IP transfer and can get past a dealer's hotlink protection ([#1427](https://github.com/aura-historia/webapp/issues/1427)). Never add tracking parameters or personal data to image URLs.
- Admin product listing images are privileged, unassessed source URLs. Load a preview from the source host only after an explicit request for that image, with `no-referrer`; never render them automatically or reuse them in public or shared caches.
- Suspension reasons are sent only to the authorized admin suspension request and are logged by the backend for operations. Explain this before submission, reject blank or oversized reasons, and do not persist or log them in the client.
- User rights: account deletion, privacy settings, unsubscribe, consent settings, and preference changes must remain functional.

- Content notices (#1326) are a new data category: the notifier's name, e-mail, explanation and links, stored by the backend for review and the receipt and decision e-mails; a report of illegal content may leave out name and e-mail and is then stored without them (no IP address; retention set by counsel, backend#2935). The form links the privacy policy at the point of collection, keeps nothing in the URL, logs or analytics, and pre-fills name and e-mail from the account only after hydration. The privacy policy does not describe this processing yet: purpose, legal basis, retention and the e-mail processor need counsel's text in every locale before release.

## Privacy review steps

1. Identify data categories changed or newly processed.
2. Identify purpose, storage location, processors, and retention implications.
3. Check current privacy text covers the behavior in every language.
4. Check consent/settings UI still truthfully describes behavior.
5. Check analytics/tracking code respects consent state.
6. Check server/client rendering does not leak user-specific data into cacheable public responses.
7. If text changes are needed, update every privacy locale file and related route/meta translations.
8. If unsure, stop and request legal/product review before shipping.

## Red flags

- Adding a third-party SDK, pixel, analytics destination, map/embed, payment provider, CRM, email tool, or error reporter.
- Storing new identifiers or preferences in cookies/localStorage/sessionStorage.
- Sending user IDs, emails, search terms, watchlist contents, partner data, or payment metadata to analytics.
- Showing token plaintext beyond its intended one-time display.
- Caching authenticated/user-specific responses as shared public data.
