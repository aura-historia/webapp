import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { adminGetSearchFilter, adminSearchSearchFilters } from "@/client";
import {
    type AdminSearchFilterFilters,
    type AdminSearchFilterPage,
    mapToAdminSearchFilterPage,
    mapToAdminSearchFilterSearchQuery,
} from "@/data/internal/admin/AdminSearchFilter.ts";
import { mapToInternalUserSearchFilter } from "@/data/internal/search-filter/UserSearchFilter.ts";
import { ApiRequestError } from "@/lib/api/apiRequestError.ts";

export const ADMIN_SEARCH_FILTERS_QUERY_KEY = ["admin", "search-filters"] as const;
export const adminSearchFilterListQueryKey = (filters: AdminSearchFilterFilters) =>
    [...ADMIN_SEARCH_FILTERS_QUERY_KEY, "list", filters] as const;
export const adminSearchFilterDetailQueryKey = (id?: string) =>
    [...ADMIN_SEARCH_FILTERS_QUERY_KEY, "detail", id] as const;

/** Other users' saved searches: keep them only while a page shows them. */
const PRIVATE_DATA_GC_TIME = 60_000;

export class AdminSearchFilterRequestError extends ApiRequestError {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message, status);
    }
}

/** Fixed, status-based copy: problem details can name other users' data and are never shown. */
export function createAdminSearchFilterErrorFactory(t: TFunction) {
    return (status: number | undefined) => {
        const safeStatus = status ?? 500;
        let key: string;
        if (safeStatus === 400) {
            key = "adminSearchFilters.errors.filterRejected";
        } else if (safeStatus === 401 || safeStatus === 403) {
            key = "adminSearchFilters.errors.forbidden";
        } else if (safeStatus === 404) {
            key = "adminSearchFilters.errors.missing";
        } else {
            key = "adminSearchFilters.errors.requestFailed";
        }
        return new AdminSearchFilterRequestError(t(key), safeStatus);
    };
}

function useAdminSearchFilterError() {
    const { t } = useTranslation();
    return createAdminSearchFilterErrorFactory(t);
}

/** Only temporary failures are worth another try; 4xx answers stay the same. */
function retryTransient(failureCount: number, error: Error): boolean {
    return (
        !(error instanceof AdminSearchFilterRequestError && error.status < 500) && failureCount < 2
    );
}

export function useAdminSearchFilters(filters: AdminSearchFilterFilters) {
    const requestError = useAdminSearchFilterError();
    return useInfiniteQuery({
        // The key holds every filter and the sort, so a changed scope starts without a cursor.
        queryKey: adminSearchFilterListQueryKey(filters),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (page: AdminSearchFilterPage) => page.searchAfter,
        staleTime: 30_000,
        gcTime: PRIVATE_DATA_GC_TIME,
        retry: retryTransient,
        queryFn: async ({ pageParam, signal }) => {
            const response = await adminSearchSearchFilters({
                query: mapToAdminSearchFilterSearchQuery(filters, pageParam),
                signal,
                cache: "no-store",
            });
            if (response.error || !response.data) {
                throw requestError(response.response?.status);
            }
            return mapToAdminSearchFilterPage(response.data);
        },
    });
}

export function useAdminSearchFilter(id?: string, enabled = true) {
    const requestError = useAdminSearchFilterError();
    return useQuery({
        queryKey: adminSearchFilterDetailQueryKey(id),
        enabled: enabled && Boolean(id),
        staleTime: 30_000,
        gcTime: PRIVATE_DATA_GC_TIME,
        retry: retryTransient,
        queryFn: async ({ signal }) => {
            if (!id) throw new Error("Missing search filter ID");
            const response = await adminGetSearchFilter({
                path: { userSearchFilterId: id },
                signal,
                cache: "no-store",
            });
            if (response.error || !response.data) {
                throw requestError(response.response?.status);
            }
            return mapToInternalUserSearchFilter(response.data);
        },
    });
}
