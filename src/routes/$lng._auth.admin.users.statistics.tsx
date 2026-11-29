import { createFileRoute } from "@tanstack/react-router";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminUserOverviewQueryOptions } from "@/features/admin/user-management/api/useAdminUserOverview.ts";
import { AdminUserStatisticsPage } from "@/features/admin/user-management/pages/AdminUserStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/users/statistics")({
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, params: { lng } }) =>
        queryClient.prefetchQuery(
            adminUserOverviewQueryOptions(createAdminStatisticsErrorFactory(i18n.getFixedT(lng))),
        ),
    component: AdminUserStatisticsRoute,
});

function AdminUserStatisticsRoute() {
    const { lng } = Route.useParams();
    return <AdminUserStatisticsPage language={lng} />;
}
