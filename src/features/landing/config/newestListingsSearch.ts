/**
 * Search parameters for the newest listings: the whole index, newest first. The hero's "added in
 * the past 7 days" figure and the footer's "Recently added" link open search with them.
 */
export const NEWEST_LISTINGS_SEARCH = {
    sortField: "CREATION_DATE",
    sortOrder: "DESC",
} as const;
