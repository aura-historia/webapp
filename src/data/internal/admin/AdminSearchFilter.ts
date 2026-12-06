import type {
    AdminSearchFilterPage as AdminSearchFilterPageData,
    AdminSearchSearchFiltersData,
} from "@/client";
import type { ResourceState } from "@/data/internal/common/ResourceState.ts";
import {
    mapToInternalUserSearchFilter,
    type UserSearchFilter,
} from "@/data/internal/search-filter/UserSearchFilter.ts";

/**
 * Administrator read access to every user's search filters (`adminSearchSearchFilters`,
 * `adminGetSearchFilter`). The items are the user-facing `UserSearchFilterData`, so they map to the
 * same `UserSearchFilter` as the owner's own reads; `userId` names the owner.
 */

export const ADMIN_SEARCH_FILTER_STATES = [
    "ACTIVE",
    "INACTIVE_BY_USER",
    "INACTIVE_BY_RESTRICTED_PLAN",
] as const satisfies readonly ResourceState[];

export const ADMIN_SEARCH_FILTER_PAGE_SIZE = 21;

/** The longest user ID the URL keeps; the backend validates the TypeID itself. */
export const ADMIN_SEARCH_FILTER_MAX_ID_LENGTH = 128;

/**
 * The list filters. The API defaults (`sort=updated`, `order=desc`) are left out, so the URL and
 * the query key only hold what differs from them.
 */
export type AdminSearchFilterFilters = {
    readonly userId?: string;
    readonly state?: ResourceState;
    readonly sort?: "created";
    readonly order?: "asc";
};

export type AdminSearchFilterPage = {
    readonly items: readonly UserSearchFilter[];
    /** Omitted on the last page. Opaque: resend it unchanged with the same filters and sort. */
    readonly searchAfter?: string;
};

/** Maps the filters to the declared query parameters; the cursor only continues the same scope. */
export function mapToAdminSearchFilterSearchQuery(
    filters: AdminSearchFilterFilters,
    searchAfter?: string,
): NonNullable<AdminSearchSearchFiltersData["query"]> {
    return {
        size: ADMIN_SEARCH_FILTER_PAGE_SIZE,
        sort: filters.sort ?? "updated",
        order: filters.order ?? "desc",
        ...(filters.userId && { userId: filters.userId }),
        ...(filters.state && { state: filters.state }),
        ...(searchAfter !== undefined && { searchAfter }),
    };
}

/** Keeps the items and the cursor; the response `size` is the returned count, never a total. */
export function mapToAdminSearchFilterPage(data: AdminSearchFilterPageData): AdminSearchFilterPage {
    return {
        items: data.items.map(mapToInternalUserSearchFilter),
        ...(data.searchAfter ? { searchAfter: data.searchAfter } : {}),
    };
}
