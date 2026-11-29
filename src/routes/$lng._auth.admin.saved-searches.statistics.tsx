import { createFileRoute } from "@tanstack/react-router";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminSearchFilterOverviewQueryOptions } from "@/features/admin/activity/api/useAdminActivityOverviews.ts";
import { AdminSearchFilterStatisticsPage } from "@/features/admin/activity/pages/AdminSearchFilterStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/saved-searches/statistics")({
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, params: { lng } }) =>
        queryClient.prefetchQuery(
            adminSearchFilterOverviewQueryOptions(
                createAdminStatisticsErrorFactory(i18n.getFixedT(lng)),
            ),
        ),
    component: AdminSearchFilterStatisticsRoute,
});

function AdminSearchFilterStatisticsRoute() {
    const { lng } = Route.useParams();
    return <AdminSearchFilterStatisticsPage language={lng} />;
}
