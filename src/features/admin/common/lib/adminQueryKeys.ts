/**
 * Query-key roots of the admin records that one section's commands refresh in another: a
 * content-notice approval withdraws a source or takes a listing down, and those commands change
 * what a notice's record shows. Each section's hooks build their keys on these roots.
 */
export const ADMIN_CONTENT_NOTICES_QUERY_KEY = ["admin", "content-notices"] as const;
export const ADMIN_LISTING_SOURCES_QUERY_KEY = ["admin", "listing-sources"] as const;
export const ADMIN_PRODUCT_LISTINGS_QUERY_KEY = ["admin", "product-listings"] as const;
