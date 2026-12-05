import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getAdminListingSourceOverview } from "@/client";
import { mapToAdminListingSourceOverview } from "@/data/internal/admin/AdminListingSourceOverview.ts";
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

/** Listing source statistics: live source counts plus the stored per-source calculation. */
export function adminListingSourceOverviewQueryOptions(
    requestError: AdminStatisticsErrorFactory,
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    return queryOptions({
        queryKey: [...ADMIN_STATISTICS_QUERY_KEYS.listingSources, historyDays],
        staleTime: 30_000,
        // A new range keeps the previous figures on screen until it arrives.
        placeholderData: keepPreviousStatistics,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () =>
                    getAdminListingSourceOverview({
                        signal,
                        cache: "no-store",
                        query: { historyDays },
                    }),
                mapToAdminListingSourceOverview,
                requestError,
            ),
    });
}

export function useAdminListingSourceOverview(
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    const { t } = useTranslation();
    return useQuery(
        adminListingSourceOverviewQueryOptions(createAdminStatisticsErrorFactory(t), historyDays),
    );
}
