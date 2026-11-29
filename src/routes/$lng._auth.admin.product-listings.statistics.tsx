import { createFileRoute } from "@tanstack/react-router";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminProductListingOverviewQueryOptions } from "@/features/admin/product-listing-management/api/useAdminProductListingOverview.ts";
import { AdminProductListingStatisticsPage } from "@/features/admin/product-listing-management/pages/AdminProductListingStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/product-listings/statistics")({
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, params: { lng } }) =>
        queryClient.prefetchQuery(
            adminProductListingOverviewQueryOptions(
                createAdminStatisticsErrorFactory(i18n.getFixedT(lng)),
            ),
        ),
    component: AdminProductListingStatisticsRoute,
});

function AdminProductListingStatisticsRoute() {
    const { lng } = Route.useParams();
    return <AdminProductListingStatisticsPage language={lng} />;
}
