import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getAdminUserOverview } from "@/client";
import { mapToAdminUserOverview } from "@/data/internal/admin/AdminUserOverview.ts";
import {
    ADMIN_STATISTICS_QUERY_KEYS,
    type AdminStatisticsErrorFactory,
    createAdminStatisticsErrorFactory,
    fetchAdminStatistics,
} from "@/features/admin/common/lib/adminStatisticsQuery.ts";

/** User statistics: live, exact counts of the current users. */
export function adminUserOverviewQueryOptions(requestError: AdminStatisticsErrorFactory) {
    return queryOptions({
        queryKey: ADMIN_STATISTICS_QUERY_KEYS.users,
        staleTime: 30_000,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () => getAdminUserOverview({ signal, cache: "no-store" }),
                mapToAdminUserOverview,
                requestError,
            ),
    });
}

export function useAdminUserOverview() {
    const { t } = useTranslation();
    return useQuery(adminUserOverviewQueryOptions(createAdminStatisticsErrorFactory(t)));
}
