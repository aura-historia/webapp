import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getAdminProductListingOverview } from "@/client";
import { mapToAdminProductListingOverview } from "@/data/internal/admin/AdminProductListingOverview.ts";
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

/** Live content statistics of the active product listings, exact or sampled. */
export function adminProductListingOverviewQueryOptions(
    requestError: AdminStatisticsErrorFactory,
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    return queryOptions({
        queryKey: [...ADMIN_STATISTICS_QUERY_KEYS.productListings, historyDays],
        staleTime: 30_000,
        // A new range keeps the previous figures on screen until it arrives.
        placeholderData: keepPreviousStatistics,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () =>
                    getAdminProductListingOverview({
                        signal,
                        cache: "no-store",
                        query: { historyDays },
                    }),
                mapToAdminProductListingOverview,
                requestError,
            ),
    });
}

export function useAdminProductListingOverview(
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    const { t } = useTranslation();
    return useQuery(
        adminProductListingOverviewQueryOptions(createAdminStatisticsErrorFactory(t), historyDays),
    );
}
