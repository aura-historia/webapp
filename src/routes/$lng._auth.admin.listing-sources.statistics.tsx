import { createFileRoute } from "@tanstack/react-router";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminListingSourceOverviewQueryOptions } from "@/features/admin/listing-source-management/api/useAdminListingSourceOverview.ts";
import { AdminListingSourceStatisticsPage } from "@/features/admin/listing-source-management/pages/AdminListingSourceStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/listing-sources/statistics")({
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, params: { lng } }) =>
        queryClient.prefetchQuery(
            adminListingSourceOverviewQueryOptions(
                createAdminStatisticsErrorFactory(i18n.getFixedT(lng)),
            ),
        ),
    component: AdminListingSourceStatisticsRoute,
});

function AdminListingSourceStatisticsRoute() {
    const { lng } = Route.useParams();
    return <AdminListingSourceStatisticsPage language={lng} />;
}
