import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getAdminUserOverview } from "@/client";
import { mapToAdminUserOverview } from "@/data/internal/admin/AdminUserOverview.ts";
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

/** User statistics: live, exact counts of the current users. */
export function adminUserOverviewQueryOptions(
    requestError: AdminStatisticsErrorFactory,
    historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE,
) {
    return queryOptions({
        queryKey: [...ADMIN_STATISTICS_QUERY_KEYS.users, historyDays],
        staleTime: 30_000,
        // A new range keeps the previous figures on screen until it arrives.
        placeholderData: keepPreviousStatistics,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () => getAdminUserOverview({ signal, cache: "no-store", query: { historyDays } }),
                mapToAdminUserOverview,
                requestError,
            ),
    });
}

export function useAdminUserOverview(historyDays: AdminHistoryRange = DEFAULT_ADMIN_HISTORY_RANGE) {
    const { t } = useTranslation();
    return useQuery(
        adminUserOverviewQueryOptions(createAdminStatisticsErrorFactory(t), historyDays),
    );
}
