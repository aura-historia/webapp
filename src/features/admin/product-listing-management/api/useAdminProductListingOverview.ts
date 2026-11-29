import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getAdminProductListingOverview } from "@/client";
import { mapToAdminProductListingOverview } from "@/data/internal/admin/AdminProductListingOverview.ts";
import {
    ADMIN_STATISTICS_QUERY_KEYS,
    type AdminStatisticsErrorFactory,
    createAdminStatisticsErrorFactory,
    fetchAdminStatistics,
} from "@/features/admin/common/lib/adminStatisticsQuery.ts";

/** Live content statistics of the active product listings, exact or sampled. */
export function adminProductListingOverviewQueryOptions(requestError: AdminStatisticsErrorFactory) {
    return queryOptions({
        queryKey: ADMIN_STATISTICS_QUERY_KEYS.productListings,
        staleTime: 30_000,
        queryFn: ({ signal }) =>
            fetchAdminStatistics(
                () => getAdminProductListingOverview({ signal, cache: "no-store" }),
                mapToAdminProductListingOverview,
                requestError,
            ),
    });
}

export function useAdminProductListingOverview() {
    const { t } = useTranslation();
    return useQuery(adminProductListingOverviewQueryOptions(createAdminStatisticsErrorFactory(t)));
}
