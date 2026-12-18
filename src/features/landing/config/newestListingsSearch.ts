/**
 * Search parameters for the newest listings: the whole index, newest first. The footer's "Recently
 * added" link opens search with them.
 */
export const NEWEST_LISTINGS_SEARCH = {
    sortField: "CREATION_DATE",
    sortOrder: "DESC",
} as const;
