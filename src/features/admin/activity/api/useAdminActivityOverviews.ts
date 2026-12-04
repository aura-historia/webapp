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
    keepPreviousStatistics,
} from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import {
    type AdminHistoryRange,
    DEFAULT_ADMIN_HISTORY_RANGE,
} from "@/features/admin/common/lib/adminHistory.ts";

/** Saved-search statistics: live counts plus the stored match calculation. */
export function adminSearchFilterOverviewQueryOptions(
    requestError: AdminStatisticsErrorFactory,
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    return queryOptions({
        queryKey: [...ADMIN_STATISTICS_QUERY_KEYS.searchFilters, historyDays],
        staleTime: 30_000,
        // A new range keeps the previous figures on screen until it arrives.
        placeholderData: keepPreviousStatistics,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () =>
                    getAdminSearchFilterOverview({
                        signal,
                        cache: "no-store",
                        query: { historyDays },
                    }),
                mapToAdminSearchFilterOverview,
                requestError,
            ),
    });
}

export function useAdminSearchFilterOverview(
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    const { t } = useTranslation();
    return useQuery(
        adminSearchFilterOverviewQueryOptions(createAdminStatisticsErrorFactory(t), historyDays),
    );
}

/** Watchlist statistics: live counts plus the stored alert calculation. */
export function adminWatchlistOverviewQueryOptions(
    requestError: AdminStatisticsErrorFactory,
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    return queryOptions({
        queryKey: [...ADMIN_STATISTICS_QUERY_KEYS.watchlist, historyDays],
        staleTime: 30_000,
        // A new range keeps the previous figures on screen until it arrives.
        placeholderData: keepPreviousStatistics,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () =>
                    getAdminWatchlistOverview({
                        signal,
                        cache: "no-store",
                        query: { historyDays },
                    }),
                mapToAdminWatchlistOverview,
                requestError,
            ),
    });
}

export function useAdminWatchlistOverview(
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    const { t } = useTranslation();
    return useQuery(
        adminWatchlistOverviewQueryOptions(createAdminStatisticsErrorFactory(t), historyDays),
    );
}
