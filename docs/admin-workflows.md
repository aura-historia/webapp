# Admin Workflows

Workflow contracts for the admin dashboard. Authorization, caching and data-handling rules shared by
every admin workflow are in [admin authorization guidelines](admin-authorization-guidelines.md).

All admin routes are nested under the authenticated `/$lng/admin` route (`AdminGuard`,
`ssr: "data-only"`, noindex, not prerendered); the backend enforces the ADMIN role on every
operation. Query keys use the `admin` prefix, which is cleared on viewer changes, and list/detail
reads forward abort signals. API error bodies are never surfaced in the UI.

Every list page uses the shared directory (`src/features/admin/common/components/AdminDirectory.tsx`,
design board "Admin · Directory"). Its filters live in URL search params validated by the route,
never the opaque cursor: the search field applies on Enter, quick-filter pills apply at once and the
full filter panel applies on "Apply filters". Each active filter shows as a removable chip. The
result line shows the loaded count and the API total only when the API returns one.

## Partnership application review

Route: `/$lng/admin/partnership-applications`.

- `AdminPartnershipApplication.ts` maps admin DTOs separately from own applications. Detail has
  no timestamps but carries optional `approvedPartnershipId`/`approvedListingSourceId`; only search
  summaries guarantee `created`/`updated`, so the detail dialog shows timestamps only when the
  opening summary supplies them.
- Search sends repeated `state`/`proposalType`, `applicantUserId`, `listingSourceId`, inclusive UTC
  calendar-day `created`/`updated` ranges, and `sort` with `order` (only together; default
  `created desc`). The JSON-encoded `[timestamp, id]` cursor is resent with unchanged filters.
  Filters live in URL search params; route validation drops impossible days and an incomplete
  sort/order pair, so the form always reflects the order the API applies. The open review dialog
  is the `application` search param, which never changes the list query.
- Review is the body-less `adminMarkPartnershipApplicationInReview` (`SUBMITTED` → `IN_REVIEW`).
  Decisions send only `{ decision: "APPROVE" | "REJECT" }` from `IN_REVIEW` after inline
  confirmation. Proposals, states and decision notes are never editable.
- A 409 shows a conflict and refetches detail and list; a 404 shows an unavailable application.
  Successful transitions store the returned detail and invalidate the application list plus
  `["admin", "overview"]`, `["admin", "partnerships"]` and `["admin", "listing-sources"]`.
- A proposed source shows the applicant's `listingSourceType`. Approval creates the source with
  that type; correct it afterwards in listing-source management.
- Approval creates or links the partnership and grants it access to the listing source; the
  inline confirmation says so. The approved partnership and listing-source IDs link to their
  dialogs (`?partnership=` on partnerships, `?source=` on listing sources). Further members and
  source grants are managed below.

## Partnership membership and source grants

Route: `/$lng/admin/partnerships`.

- `src/data/internal/partnership/AdminPartnership.ts` maps summary and detail DTOs. Search uses
  exact `partyId`, `memberUserId` and `listingSourceId` filters with the JSON-encoded
  `[created, partnershipId]` cursor.
- Summaries provide the party, member and source-grant counts, and timestamps. Detail adds member
  and source IDs capped at 100 each beside the complete counts. The page labels loaded summaries
  separately and never treats page size or loaded ID arrays as totals.
- The open dialog is the `partnership` search param (the application dialog links to it), never
  part of the list query. The dialog links to the organization page by the summary's party ID.
- Beyond what an approval creates, membership and source grants are explicit operations; they
  are never inferred from an admin role. Mutations refresh partnership data, the overview and the
  viewer's own listing-source query, clearing it first so a revoked source cannot stay selectable.
- The source-grant UI enables a grant only when the source's operator party matches the
  partnership party. The API stays authoritative; a 409 is shown as a party mismatch.
- Grant and revoke are body-less, idempotent 204 requests followed by an authoritative refetch.
  Revoking a listed member or source grant confirms inline in its row.
  Dissolution requires explicit confirmation; it removes memberships and grants but keeps history,
  party, users, sources, listings and applications.

## Saved-search directory

Route: `/$lng/admin/saved-searches` (#1460), with Statistics at `/statistics` behind the section's
Directory | Statistics switch. Read-only: the API has no write path for other users' saved searches,
so the page offers no edit, pause or delete.

- `adminSearchSearchFilters` and `adminGetSearchFilter` return the owner's own representation
  (`UserSearchFilterData`), so `src/data/internal/admin/AdminSearchFilter.ts` maps items with the
  same `mapToInternalUserSearchFilter` as the owner's reads, and the record dialog shows the criteria
  with the owner's `SearchFilterConfigurationGrid`. `mapToAdminSearchFilterPage` keeps the items and
  the opaque `searchAfter`; the response `size` is the returned count, never a total. A state the
  client does not know reads as active, as on the owner's pages.
- Filters live in URL search params: `userId` (one exact owner, at most 128 characters; the backend
  validates the TypeID), `state` (one of `ACTIVE`, `INACTIVE_BY_USER`, `INACTIVE_BY_RESTRICTED_PLAN`)
  and the sort as `sort=created` and/or `order=asc`; the default `updated desc` is left out of the
  URL but always sent. The list query key holds every filter and the sort, so a changed scope starts
  without a cursor, and `searchAfter` is resent unchanged with the same scope and never put into the
  URL. Page size 21. The open dialog is the `searchFilter` param, never part of the list query.
- The owner is named only by user ID. The dialog resolves the account with the existing admin user
  read (`useAdminUser`, `no-store`, not cached) and shows the name, else the e-mail, or only the ID
  when the read fails. It links to the owner's account (`/admin/users?userId=`) and to this
  directory filtered by the owner; the user account dialog links here with the same filter.
- Every request is `no-store`, forwards the query signal and keeps the result for a minute after the
  page stops using it (`gcTime`); `4xx` answers are not retried. Errors use fixed, status-based copy:
  `400` (a malformed `userId`; cursors are only resent with their scope) says the user ID was not
  accepted with Reset filters, `401`/`403` says access is missing, `404` in the dialog says the saved
  search no longer exists, `503` and `500` say the list could not be loaded with Try again.

## Auction directory

Routes: `/$lng/admin/auctions` (directory), `/new` (create) and `/$auctionId` (record).

- `adminSearchAuctions` returns every auction regardless of status or visible listings.
  `mapAdminAuctionPage` reuses `mapAdminAuction` and keeps only items and the opaque
  `searchAfter`; the response `size` is the returned item count, never a total.
- Filters live in URL search params: `query` (case-insensitive literal substring of the name or
  `sourceAuctionId`), exact `listingSource` (sent as `listingSourceId`; product search already
  uses that URL key as a list), exact trimmed `sourceAuctionId`, `format`, `reportedStatus`, and
  `size` (1–100, default 25). `sort` (`name`, `created`, `updated`) and `order` are kept and sent
  only together; the default `updated desc` is omitted. Route validation drops unknown values.
- The list query key holds every filter, the sort and the size, so a changed scope starts without
  a cursor. `searchAfter` is resent verbatim with that scope and never shared with the public
  auction directory.
- Rows show the reported name (or a "no name reported" label), source auction ID, listing source
  ID, auction ID, format, reported status and UTC created/updated times, and link to the record.
  Missing schedules, statuses, lot counts and totals are not inferred. There is no open-by-ID
  form; `/$lng/admin/auctions/$auctionId` still opens any record by URL.
- A create `409` links to the directory filtered by the submitted listing source and source
  auction ID. Create, update and their `409` responses invalidate `["admin", "auctions", "list"]`.
  Search `400` (filter or cursor), `401`/`403` and `503` map to localized copy.

## Product listing administration

Routes: `/$lng/admin/product-listings` (directory) and `/$lng/admin/product-listings/$productListingId`
(record).

- The five admin ProductListing operations read and change authoritative facts, including retained
  `WITHDRAWN` listings. They need administrator authority but no Partnership; delegated tokens also
  need `product-listings:read`/`:write`. `AdminProductListing.ts` maps summary, detail, page and
  mutation DTOs separately from public listing models; prices stay in the source currency. Every
  request is `no-store`; reads forward the query signal and are not retried, and
  `["admin", "product-listings", …]` queries have `gcTime: 0`.
- Filters live in URL search params: `query` (literal substring of the original title or source
  listing ID, at most 512 bytes), `listingSource`, exact `sourceListingId`, `lifecycle` (absent
  includes both states), `availabilityCode`, `auction`, `sort` (`created`, `updated`) with `order`
  (kept only together) and `size` (1–100, default 25). The directory opens newest created first:
  the default `created desc` is left out of the URL but every request sends `sort=created&order=desc`
  explicitly, because the API's own default is `updated desc`. `updated` moves on every pipeline
  write (enrichment, geography, shipping), so it mostly shows background processing, and once the
  backend drops its `updated` indexes (backend#3341) a page without a source filter scans the whole
  listings table. It stays selectable and pages with the returned `searchAfter` like any other
  order.
  `listingSource`, `auction` and `availabilityCode` map to `listingSourceId`, `auctionId` and
  `availability`; product search declares those keys as lists. The list query key holds every
  filter, sort and size, so a changed scope starts without a cursor; `searchAfter` is resent
  verbatim. No total is shown.
- Rows show the title (or "no title recorded"), lifecycle, source name and ID, source listing ID,
  listing ID, availability, source-currency price and estimates, and UTC timestamps, and link to
  the record. The record adds the slug, version, original title with its language, sale
  observation and original URL as facts; active listings link to their public page. The details
  carry no description (backend#2930), so the record shows none.
- The edit form covers only the original title and description (each with its source language),
  price (amount, range, on request or cleared), estimates, availability, URL, ordered images and auction
  membership with lot facts. Text is the source's original, never a translation: new text needs a
  language from `SOURCE_TEXT_LANGUAGES` (the title's language is preselected), and for the title a
  language switch alone is a change and an emptied field sends `null` to clear it. Text is
  trimmed. The description is write-only, because the backend no longer returns the current one:
  the field starts empty with a note that the current text is not shown, an empty field (or one
  emptied again) keeps the stored description and sends nothing, text sets it in the chosen
  language, and removing it takes the explicit "Remove the current description" box, which sends
  `description: null`, wins over typed text and disables the field and its language. A language
  switch alone changes nothing. After a save the field and the box start empty and unticked again,
  so a saved description is never resent and never turns into a clear. The backend normalizes titles, treats
  whitespace-equivalent text as unchanged and shortens titles over 128 characters, which the form
  notes before saving. A title with no remaining text is rejected (`400` on `title.text`) with its
  own message. The text inputs carry the chosen language and `dir="auto"`. The PATCH contains only groups that differ
  from the record as the draft began: omitted groups are kept, cleared optional values are `null`,
  an empty image list empties the collection, detaching sends only `auctionId: null`, and each
  timing instant clears on its own. Decimal input converts exactly to minor units with
  `CURRENCY_MINOR_UNIT_EXPONENTS`; extra decimals, thousands separators and unsafe integers are
  rejected, not rounded, and a new amount needs an explicit currency unless the listing already
  has one. Only changed groups are validated. Auctions are chosen from `adminSearchAuctions` scoped
  to the listing's source; the backend still rejects a missing (`AUCTION_NOT_FOUND`) or
  cross-source (`409 CONFLICT`) reference.
- Every command submits the version its form or confirmation was loaded with. A `409
  PRODUCT_LISTING_CONCURRENCY_CONFLICT`, `409 PRODUCT_LISTING_WITHDRAWN`, `404` or an unknown
  outcome (no response, `408`, `429`, `5xx`) refetches the record before the command settles;
  nothing is resubmitted automatically. While a newer version is loaded and the draft has changes,
  saving waits for an explicit "keep my changes" (reapply only the edited groups to the latest
  version) or "discard"; a form without changes adopts the newer record. After a lost response,
  keeping a draft that already committed produces no changes, except for the write-only
  description: its text or clear request cannot be compared with the stored value, so it stays in
  the draft and a repeated save resends it. Success uses the returned version
  and outcome (`CHANGED`/`UNCHANGED`), confirms with a toast and invalidates the directory and
  `["admin", "overview"]`. Save stays disabled until the draft differs from the record.
- Withdraw (`DELETE` with `expectedVersion` in the query, `204`) and restore (`POST` with
  `expectedVersion` in the body) each need confirmation showing the version captured when it
  opened. Withdrawal retains the listing, history, watchlist state and sale observation and clears
  availability; restoration returns it to active with unspecified availability. Withdrawn or
  unrecognized lifecycles lock editing; the draft stays until the listing is restored.
- Canonical image URLs are privileged and carry no assessment in this contract. They are listed as
  URLs; each preview loads only on an explicit request for the URL entered at that moment, with
  `no-referrer`. Editing that URL hides the preview, and nothing renders automatically.
- Takedown (#1518, board "Admin · Listing sources & product listings — removals"):
  `takeDownAdminProductListing` and `liftAdminProductListingTakedown` (`POST` with
  `expectedVersion`), each behind a confirmation with the captured version. A taken-down listing
  (`takedown` on the admin read) shows a "Taken down" tag in the eyebrow and an oxblood-ringed
  panel with the reason (an admin, or a content notice with a link to it), the time, the deciding
  admin's user ID and a note that nothing brings it back until the takedown is lifted; its header
  offers only Lift takedown, because a restore would be refused (`409
  PRODUCT_LISTING_TAKEN_DOWN`). Other listings offer Take down beside Withdraw or Restore.
  `PRODUCT_LISTING_TAKEN_DOWN` and `LISTING_SOURCE_WITHDRAWN` (lift or restore while the source is
  withdrawn) have their own messages and refetch like a version conflict. Lifting restores the
  listing as active with unknown availability. A takedown or lift also refreshes the content
  notice queries, whose records show whether a removal is in force. The directory's summaries
  carry no takedown, so only the record shows it.
- A success confirms the authoritative commit only. Public search, listing pages, notifications
  and caches converge asynchronously, and later accepted ingestion can overwrite edits or restore a
  withdrawal, but never a takedown. The UI says so. Creation, bulk actions and permanent purge are
  not part of this workflow.
- Errors use fixed copy chosen by status and stable error code; problem details are never shown.
  `401`/`403`, `404` and invalid IDs hide previously loaded content.

## Party detail and business locations

Routes: `/$lng/admin/parties` (directory) and `/$lng/admin/parties/$partyId` (organization page).

- Directory rows link to the organization page; creating an organization opens its page. The page
  shows the identity and contact details with edit (dialog) and delete (confirmation dialog;
  success returns to the directory), followed by every business location. Recorded locations
  block deletion; the `409` copy says so.
- Administrators use the same protected Party-location operations as authorized Party managers;
  there are no admin-specific location reads or writes. The workspace, location cards, editor
  and active-location selector live in `src/features/party-locations` and take a
  `{ viewerCacheKey, partyId }` scope. The route has no loader: location reads run on the client
  with `no-store`, the query signal and no retries under the viewer-scoped `partyLocations` root.
  List pages carry every protected field, so cards render from the list and saved locations
  replace their loaded entry before the list refetches.
- Locations may be partial or unresolved: a label alone is enough. The editor places a location
  either by its address or by coordinates, never both (#1084). The address is the same
  search-as-you-type field as saved addresses (`AddressSearchField`); a picked suggestion sends
  its `placeId` while the text still equals its label, and the backend locates the address. The
  editor asks for no country, region or postal code: a location recorded earlier keeps them
  until its address changes, and its card shows them in a "Country · region" row. Coordinates
  need an explicit precision. Switching to the other way clears what the location had in the
  way left behind (`geography` or `position` is sent as `null`); otherwise the hidden part is left
  unchanged. Evidence is an opaque reference and roles describe business use only. The
  `publicPartyLocation` disclosure appears on every form, the dialog names the organization as
  its eyebrow, and each card says how the location is placed ("Located by") and whether it is
  publicly eligible. Only the admin page shows the location ID.
- Correction (`SAME_SITE`), relocation, retirement and restoration are separate actions on each
  card. Relocation is a create with `relocates` (new ID; the old location is retired atomically)
  and needs confirmation, as do lifecycle changes. Each action shows its consequence for public
  results, inherited listing geography and source defaults that reference the location; nothing
  selects another default.
- Corrections send only the groups the draft changed relative to the location as it was when
  editing began; a cleared group is `null`, and unchanged groups (including values the app cannot
  display) are omitted. An empty diff is not sent; a response at the same revision is reported as
  unchanged.
- Creates and relocations send no `Idempotency-Key` and are never resubmitted automatically;
  every accepted create gets a new ID, so equal content stays two locations. While a create is
  pending, further submissions are ignored. After an unknown outcome (network failure, `408`,
  `429`, `5xx`) the editor keeps the draft, says the location may have been saved, refreshes the
  Party's locations and lists the active ones; submitting again is enabled only after that refresh
  succeeds (a failed refresh offers "Refresh locations"). A `409` refetches the Party's locations;
  the editor keeps the draft and requires an explicit "keep draft" (reapply its own changes at the
  latest revision) or "discard draft". A stale relocation whose source is already retired cannot
  be resubmitted, and source-default assignments stay a separate action. `401`/`403`/`404` reset
  the Party's cached locations and hide loaded content.

## Party-location management grants

Route: `/$lng/admin/parties/$partyId` (below the business locations).

- `listPartyLocationManagers` lists the users who can currently manage the Party's locations, each
  once with independent reasons: an explicit grant and/or membership in active Partnerships (with
  their IDs). Suspended/deleted users, revoked grants, dissolved Partnerships and the administrator
  role alone add no row. Reads are `no-store`, cancellable, not retried and keyset-paged under
  `["admin", "partyLocationManagers", partyId]`, which viewer changes clear.
- `setPartyLocationManagementGrant` sends `{ granted: true | false }` for the page's Party and
  either a listed manager (revoke only, shown only for an explicit grant) or a user chosen with
  `AdminUserPicker` (`adminSearchUsers`; free text is never sent as a user ID). For a picked user
  the section reads that user's current access (`userId` filter) and offers only the applicable
  action. Both actions need confirmation and use `Cache-Control: no-store`.
- The grant covers every location of the Party and is independent from active partnership
  membership and listing-source grants. Revocation removes only the explicit grant; the copy never
  says the user lost access, because membership can still permit management. Partnership access is
  changed on the partnership, never here.
- Errors use fixed, status-based copy. Success, `404` and `409` invalidate the Party's manager
  reads and every cached `partyLocations` read of the Party; a `404` also refetches the Party
  detail.
- The control lives in the admin Party feature only; the shared `party-locations` workspace that
  ordinary location managers use never renders it. A link to a manager-facing Party-location
  workspace will be offered once that route exists
  ([#1084](https://github.com/aura-historia/webapp/issues/1084)).

## Listing-source default locations

Route: `/$lng/admin/listing-sources` (the source detail dialog, below the source actions).

- The admin-specific operations (`adminGetSourceLocationDefault`, `adminAssignSourceLocationDefault`,
  `adminChangeSourceLocationDefaultApplicability`, `adminClearSourceLocationDefault`) need
  administrator authority; operator membership or a source grant is not enough. Reads and writes
  are `no-store`; the read forwards the query signal, is not retried and lives under
  `["admin", "sourceLocationDefault", listingSourceId]`, which viewer changes clear.
- The read carries only the location reference, applicability evidence, eligibility and revision,
  never an address or point. The section shows the revision, both assertions and the reference's
  eligibility; the label and region appear only when the operator's loaded Party locations contain
  the location, otherwise just its ID. Absent and retired references are shown as such.
- Assignment chooses from `PartyLocationSelector` scoped to the source's operator Party, which
  offers only active locations; a selection that a refetch shows as retired or missing is rejected
  rather than moved. Creating, correcting, relocating and retiring locations happen on the
  operator's organization page, which the section links to.
- Advertised inventory and associated business are independent assertions, each with its own
  opaque evidence reference (single line, at most 2048 UTF-8 bytes, sent verbatim). Only advertised
  inventory on an active location supplies source-derived listing geography; the copy says that a
  business association alone never places individual listings at the site.
- Assigning or replacing sends the location and both assertions (an unasserted one as `null`); a
  replacement starts with empty assertions. Editing applicability is offered only for an active
  reference and sends only the assertions the draft changed (`null` removes), so evidence the app
  cannot display is kept; an empty diff is not sent. Clearing needs confirmation and stays
  available for retired references.
- Every command sends the revision its form or confirmation was opened with. Any failure other
  than validation refetches the default and the operator's locations; `404` also refetches the
  source detail, whose operator may have changed (`PARTY_NOT_FOUND` reports a missing or foreign
  location). When a newer revision loads, submitting waits for an explicit "keep my draft"
  (applicability reapplies only the draft's own changes) or "discard"; nothing is resubmitted
  automatically. `401`/`403` reset the default and hide loaded content.
- Success stores the returned revision (never over a newer one) and refetches the viewer's own
  source-default read. The copy states that search results and listing geography converge
  asynchronously and that retirement or relocation never moves the default automatically.

## Listing-source withdrawal

Route: `/$lng/admin/listing-sources` (the source's record dialog), #1518, board "Admin · Listing
sources & product listings — removals".

- `adminWithdrawListingSource` hides a source and all of its listings and stops every ingestion
  path; `adminReinstateListingSource` lists it again and restores, in the background, the
  listings its withdrawal withdrew (taken-down listings stay down). Both send the detail's
  `version` as `expectedVersion` and answer `CHANGED` or `UNCHANGED`, which the toast tells apart.
- The directory has a Lifecycle quick pill (`lifecycle=ACTIVE|WITHDRAWN` in the URL, a removable
  chip; none means every source), and a withdrawn source's row carries a "Withdrawn" tag after
  its name. Active rows carry no mark.
- The record dialog shows, while the source is withdrawn, a panel with the reason (an admin, or a
  content notice with a link to its record), the time, the deciding admin's user ID and the
  listing job (`WITHDRAW_LISTINGS` or `RESTORE_LISTINGS`: scheduled, `processed` of `total`, or
  completed with the changed count and time; failed batches in a row are named). After a
  reinstatement only the restore job remains. Withdraw (oxblood outline) or Reinstate (outline)
  sits beside Edit, each behind a confirmation with the captured version.
- A `409` reloads the source and asks to check it before trying again; no response, `408`, `429` or a `5xx`
  says the outcome is unknown and reloads too. Nothing is retried automatically. Every outcome
  refreshes the source lists, the overview, the product listing and content notice queries.

## Content notice review

Route: `/$lng/admin/content-notices` (#1357, decisions #1518), in the nav's Moderation group.
Boards "Admin · Directory — Content notices", "Admin · Content notice — record dialog" and "Admin
· Content notices — decide".

- `src/data/internal/content-notice/AdminContentNotice.ts` maps `adminSearchContentNotices` and
  `adminGetContentNotice` (scope `content-notices:read`) and builds `adminDecideContentNotice`
  (scope `content-notices:write`). States are `SUBMITTED` (shown as "Open"), `APPROVED` and
  `REJECTED`; a state the client does not know maps to `UNKNOWN` (dashed "Not reported" mark).
  Blank names and e-mails count as missing.
- The list opens on open notices: the State quick pill offers Open (no URL parameter, the
  default), Approved, Rejected and All states (`state=APPROVED|REJECTED|ALL`; `ALL` sends no
  filter, `state=SUBMITTED` is dropped from the URL). Any other state shows a removable chip that
  returns to Open. Every row has a State column (on phones beside the reason tag). Each API filter
  takes one value, so the page also has two quick single-choice pills (reason, notifier role) and
  a panel with target type, listing source ID (`sourceId` in the URL; it also matches the source's
  listings), product listing ID and a received range (inclusive UTC days). Sort is newest first
  (the API default) or oldest first (`order=asc`, sent as `sort=created&order=asc`). The API
  returns no total, so the result line counts the loaded notices only. A `400` shows "This filter
  was not accepted" with Reset filters.
- The open record dialog is the `notice` search param. It shows the target as it was at submission
  (`targetSnapshot`) beside the target now (`currentTarget`: active, withdrawn or gone listing; gone
  or withdrawn source; ingestion methods; a changed partner status with a brass mark), the notice
  (role, reason, explanation with its line breaks, further URLs, good faith) and the notifier
  (name, e-mail, correspondence language, receipt status). Notifier URLs are never fetched and
  become links only for `http(s)`, with `noopener noreferrer nofollow`. An anonymous notice shows
  one line saying it cannot be answered. "Write to the notifier" is a `mailto:` with the notice ID
  as subject.
- An open notice gets a decision bar above its facts: Reject (outline) and Approve (oxblood). Both
  capture the notice's `version` when they open and send it as `expectedVersion`.
  - Approve opens a confirmation that states the effect: a source target "Withdraws {provider} and
    all of its listings and stops ingestion" (the current name, else the name at submission), a
    listing target "Takes this listing down permanently". It says whether the notifier is e-mailed
    (only with an e-mail address).
  - Reject opens a form with a required reason (react-hook-form and Zod): the hint names the
    notifier's language ("Write the reason in {language}; it is e-mailed to the notifier word for
    word", without the e-mail part when there is no address), a count of characters as the API
    counts them (code points after trimming, refused control characters removed, at most 5,000)
    and the same e-mail note. The textarea carries the notifier's language as `lang`. A click
    outside does not close the form while it holds text; Escape and Cancel do.
  - A `409` (already decided, or changed since it was read), a `404` or an unknown outcome (no
    response, `408`, `429`, `5xx`) closes the confirmation, reloads the notice and shows a brass
    note under the header that asks to look again; it stays until the admin decides again or
    closes the dialog. Other failures stay in the open confirmation. Nothing is retried
    automatically. Success toasts, reloads the notice and refreshes the lists, the overview, the
    admin source and listing queries and the public source queries the approval changed. The bar
    is gone once the notice reads as decided, so focus moves to the Decision heading. A notice
    found missing on that reload shows the not-found state, even though the query still holds the
    old record.
- A decided notice shows a Decision section above the facts: outcome, decided at, decided by (the
  admin's user ID; the API has no name), the rejection reason (with the notifier's `lang`), the
  decision e-mail's delivery (as the receipt; "none" without an address) and, for an approval, the
  removal: in force or not, what the approval found (`REMOVED`, `ALREADY_REMOVED`,
  `TARGET_NOT_FOUND`) and, for a withdrawn source, the listing job.
- Notices hold personal data: the queries keep it for a minute after the page stops using it
  (`gcTime`), the dialog releases its retained values on close, the reject form forgets its
  reason whenever it closes, the decision mutation keeps no variables (`gcTime: 0`) and its
  errors carry fixed copy only, and nothing is logged or put into a URL except the e-mail inside
  that `mailto:`.
- The overview shows the `contentNotices` counts three times: first in "Needs attention", as the
  notices that are awaiting review (the submitted ones) on a brass-ringed card with a Review link,
  or on a quiet card with an Open link while none are submitted; then as the last Totals tile (every
  notice, with the open count as its detail and a brass ring while any are open; it links here); and
  in the Content notices panel of the Breakdown, as the Submitted row without a link. "Needs
  attention" is left out while neither a notice nor an application awaits review, and an application
  awaits review while it is submitted or in review. The `approved` and `rejected` counts and unknown
  future state keys are not shown.

## Other workflows

Party management, listing-source management (`/$lng/admin/listing-sources`), user management and
security controls, OAuth client management and the aggregate overview are described in the
[admin authorization guidelines](admin-authorization-guidelines.md).
