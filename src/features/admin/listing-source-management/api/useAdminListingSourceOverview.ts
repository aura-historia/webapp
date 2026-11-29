import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getAdminListingSourceOverview } from "@/client";
import { mapToAdminListingSourceOverview } from "@/data/internal/admin/AdminListingSourceOverview.ts";
import {
    ADMIN_STATISTICS_QUERY_KEYS,
    type AdminStatisticsErrorFactory,
    createAdminStatisticsErrorFactory,
    fetchAdminStatistics,
} from "@/features/admin/common/lib/adminStatisticsQuery.ts";

/** Listing source statistics: live source counts plus the stored per-source calculation. */
export function adminListingSourceOverviewQueryOptions(requestError: AdminStatisticsErrorFactory) {
    return queryOptions({
        queryKey: ADMIN_STATISTICS_QUERY_KEYS.listingSources,
        staleTime: 30_000,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () => getAdminListingSourceOverview({ signal, cache: "no-store" }),
                mapToAdminListingSourceOverview,
                requestError,
            ),
    });
}

export function useAdminListingSourceOverview() {
    const { t } = useTranslation();
    return useQuery(adminListingSourceOverviewQueryOptions(createAdminStatisticsErrorFactory(t)));
}
