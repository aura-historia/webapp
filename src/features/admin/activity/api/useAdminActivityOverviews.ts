import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getAdminSearchFilterOverview, getAdminWatchlistOverview } from "@/client";
import { mapToAdminSearchFilterOverview } from "@/data/internal/admin/AdminSearchFilterOverview.ts";
import { mapToAdminWatchlistOverview } from "@/data/internal/admin/AdminWatchlistOverview.ts";
import {
    ADMIN_STATISTICS_QUERY_KEYS,
    type AdminStatisticsErrorFactory,
    createAdminStatisticsErrorFactory,
    fetchAdminStatistics,
} from "@/features/admin/common/lib/adminStatisticsQuery.ts";

/** Saved-search statistics: live counts plus the stored match calculation. */
export function adminSearchFilterOverviewQueryOptions(requestError: AdminStatisticsErrorFactory) {
    return queryOptions({
        queryKey: ADMIN_STATISTICS_QUERY_KEYS.searchFilters,
        staleTime: 30_000,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () => getAdminSearchFilterOverview({ signal, cache: "no-store" }),
                mapToAdminSearchFilterOverview,
                requestError,
            ),
    });
}

export function useAdminSearchFilterOverview() {
    const { t } = useTranslation();
    return useQuery(adminSearchFilterOverviewQueryOptions(createAdminStatisticsErrorFactory(t)));
}

/** Watchlist statistics: live counts plus the stored alert calculation. */
export function adminWatchlistOverviewQueryOptions(requestError: AdminStatisticsErrorFactory) {
    return queryOptions({
        queryKey: ADMIN_STATISTICS_QUERY_KEYS.watchlist,
        staleTime: 30_000,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () => getAdminWatchlistOverview({ signal, cache: "no-store" }),
                mapToAdminWatchlistOverview,
                requestError,
            ),
    });
}

export function useAdminWatchlistOverview() {
    const { t } = useTranslation();
    return useQuery(adminWatchlistOverviewQueryOptions(createAdminStatisticsErrorFactory(t)));
}
