import {
    ADMIN_SEARCH_FILTER_MAX_ID_LENGTH,
    ADMIN_SEARCH_FILTER_STATES,
    type AdminSearchFilterFilters,
} from "@/data/internal/admin/AdminSearchFilter.ts";

/** The route's search: the list filters plus the saved search whose dialog is open. */
export type AdminSearchFilterRouteSearch = AdminSearchFilterFilters & {
    readonly searchFilter?: string;
};

function pickId(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const id = value.trim();
    return id && id.length <= ADMIN_SEARCH_FILTER_MAX_ID_LENGTH ? id : undefined;
}

/**
 * Route search validation: keeps known values only. The API defaults (`updated`, `desc`) are
 * dropped, so every URL names one list scope and its cursor never enters the URL.
 */
export function validateAdminSearchFilterSearch(
    search: Record<string, unknown>,
): AdminSearchFilterRouteSearch {
    const entries: AdminSearchFilterRouteSearch = {
        userId: pickId(search.userId),
        state: ADMIN_SEARCH_FILTER_STATES.find((state) => state === search.state),
        sort: search.sort === "created" ? "created" : undefined,
        order: search.order === "asc" ? "asc" : undefined,
        searchFilter: pickId(search.searchFilter),
    };
    return Object.fromEntries(
        Object.entries(entries).filter(([, value]) => value !== undefined),
    ) as AdminSearchFilterRouteSearch;
}

/** The list filters alone: opening a saved search must not change the list query. */
export function adminSearchFilterFiltersOf({
    searchFilter: _searchFilter,
    ...filters
}: AdminSearchFilterRouteSearch): AdminSearchFilterFilters {
    return filters;
}

export type AdminSearchFilterSortOption = {
    /** `sort:order`, the value of the sort select. */
    readonly value: "updated:desc" | "updated:asc" | "created:desc" | "created:asc";
    readonly labelKey: string;
    readonly sort?: "created";
    readonly order?: "asc";
};

/** Every sort the API offers, default first. */
export const ADMIN_SEARCH_FILTER_SORT_OPTIONS: readonly AdminSearchFilterSortOption[] = [
    { value: "updated:desc", labelKey: "adminSearchFilters.sort.updatedNewest" },
    { value: "updated:asc", labelKey: "adminSearchFilters.sort.updatedOldest", order: "asc" },
    { value: "created:desc", labelKey: "adminSearchFilters.sort.createdNewest", sort: "created" },
    {
        value: "created:asc",
        labelKey: "adminSearchFilters.sort.createdOldest",
        sort: "created",
        order: "asc",
    },
];

export function adminSearchFilterSortValue(
    filters: AdminSearchFilterFilters,
): AdminSearchFilterSortOption["value"] {
    return `${filters.sort ?? "updated"}:${filters.order ?? "desc"}`;
}
