import { createFileRoute } from "@tanstack/react-router";
import {
    DEFAULT_ADMIN_HISTORY_RANGE,
    validateAdminHistorySearch,
} from "@/features/admin/common/lib/adminHistory.ts";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminUserOverviewQueryOptions } from "@/features/admin/user-management/api/useAdminUserOverview.ts";
import { AdminUserStatisticsPage } from "@/features/admin/user-management/pages/AdminUserStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/users/statistics")({
    validateSearch: validateAdminHistorySearch,
    loaderDeps: ({ search }) => ({
        historyDays: search.historyDays ?? DEFAULT_ADMIN_HISTORY_RANGE,
    }),
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, deps, params: { lng } }) =>
        queryClient.prefetchQuery(
            adminUserOverviewQueryOptions(
                createAdminStatisticsErrorFactory(i18n.getFixedT(lng)),
                deps.historyDays,
            ),
        ),
    component: AdminUserStatisticsRoute,
});

function AdminUserStatisticsRoute() {
    const { lng } = Route.useParams();
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <AdminUserStatisticsPage
            language={lng}
            historySearch={search}
            onHistorySearchChange={(next) =>
                void navigate({ search: next, replace: true, resetScroll: false })
            }
        />
    );
}
