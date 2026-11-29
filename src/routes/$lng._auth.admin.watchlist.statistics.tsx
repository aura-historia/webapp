import { createFileRoute } from "@tanstack/react-router";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminWatchlistOverviewQueryOptions } from "@/features/admin/activity/api/useAdminActivityOverviews.ts";
import { AdminWatchlistStatisticsPage } from "@/features/admin/activity/pages/AdminWatchlistStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/watchlist/statistics")({
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, params: { lng } }) =>
        queryClient.prefetchQuery(
            adminWatchlistOverviewQueryOptions(
                createAdminStatisticsErrorFactory(i18n.getFixedT(lng)),
            ),
        ),
    component: AdminWatchlistStatisticsRoute,
});

function AdminWatchlistStatisticsRoute() {
    const { lng } = Route.useParams();
    return <AdminWatchlistStatisticsPage language={lng} />;
}
