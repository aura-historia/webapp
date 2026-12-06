# Admin Authorization Guidelines

Apply this guide to admin routes, handlers, and features.

The admin route renders `AdminLayout` (section navigation plus the active workflow) only
after `AdminGuard` confirms the ADMIN role. Navigation visibility is not authorization:
authenticated, noindex workflow routes retain `AdminGuard`. Add admin workflows only
with current DTO mapping, tests and the authorization checks below.

Workflows: OAuth client management, partnership application review and partnership
membership/source-grant management, Party business locations and Party-location management
grants (see
[admin workflows](admin-workflows.md)), Party management, listing-source management, user
management with security controls, read-only saved searches of every user (see
[admin workflows](admin-workflows.md#saved-search-directory)), auction management, product listing administration (see
[admin workflows](admin-workflows.md#product-listing-administration)), and the admin overview. The
overview reads only the `getAdminOverview` aggregate with a `no-store` request under the
private `["admin", "overview"]` query key; it never derives totals from paginated
collections and shows loading and error states instead of zero for unavailable counts. The
section statistics (users, saved searches, watchlist, listing sources, product listings) each
read their own `no-store` overview endpoint under keys below that one; listing sources label
ingestion method assignments as overlapping rather than summing them into a source total.
Admin mutations that change any aggregate invalidate that key. Auction search, read,
create and update use `Cache-Control: no-store`; product listing search, detail, edit, withdrawal
and restoration do too, show canonical image URLs only as deliberate previews, and never treat a
delegated `product-listings:*` scope as administrator access. For auctions, listing-source
association and source auction identity are immutable on update. An `expectedVersion` conflict
refetches the authoritative record. Party contacts are available only through the authenticated admin Party
operations. Listing-source search/detail use their separate safe DTOs; the read API
omits full ingestion configuration and never returns the write-only WooCommerce
secret. Preserve unseen configuration by omitting it from updates, and require an
explicit replacement action before sending new settings. The replacement may add or drop
ingestion methods (the backend derives the source's methods from the submitted list, and an empty
list removes them all): the edit form lists the current methods, each with Remove, and offers the
others, and switching the replacement off discards those edits. A WooCommerce secret may stay
blank only while the source already has WooCommerce, which keeps the stored one; a newly added
WooCommerce needs it. The operator and source slug
are immutable on update. The optional `platformTechnology` code is descriptive metadata,
independent of ingestion: the forms upper-case ASCII letters, validate the backend pattern, and
an update sends it only when it changed (empty clears it). The required `listingSourceType`
(dealer, auction house, marketplace, auction platform) is descriptive too: create starts with no
choice and refuses to submit until one is made, the edit form reclassifies, and an update sends it
only when it changed. Party, user and listing-source
searches return an opaque `searchAfter` that embeds the last item's sort value (such as a name or
email): resend it unchanged only with the filters and sort that returned it (each list query key
holds both), and keep it out of URLs, logs and analytics. User search and detail use separate summary and account DTO
mappings; user reads and mutations use `Cache-Control: no-store` requests and private
query keys. User security controls map suspension, Cognito session revocation, and Aura access-token
metadata/revocation separately. The account detail DTO does not expose suspension state, so show only
the state confirmed by a suspend/unsuspend response. Session revocation does not revoke Aura access
tokens or dissolve partnerships. Admin token metadata must remain secret-free, target-user query keys
must include the selected user ID, and token revocation requests must include that same explicit user
ID. Suspension reasons are required operational-log input: validate the UTF-8 byte limit and do not
retain or log the reason in the client. All OAuth client requests use `Cache-Control: no-store`; list, detail and
update use secret-free DTOs. Creation alone returns a plaintext client secret, shown once
(with Copy; only Done closes the panel) and cleared when the dialog closes. Every workflow route stays protected by `AdminGuard` and
backend authorization; the shared section navigation only links to them.

## Requirement

- UI visibility, route guards, and hidden controls are not authorization boundaries.
- Enforce authorization on the server for every admin route, API handler, mutation, and sensitive data read.
- Check authorization again where the privileged action executes; do not trust client role state or submitted identifiers.

## Review

- Confirm unauthorized requests fail safely without disclosing admin data.
- Keep secrets, tokens, and admin data out of logs, URLs, analytics, and public caches.
- Treat any authorization-model change as security-sensitive.
