import { createFileRoute } from "@tanstack/react-router";
import {
    DEFAULT_ADMIN_HISTORY_RANGE,
    validateAdminHistorySearch,
} from "@/features/admin/common/lib/adminHistory.ts";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminSearchFilterOverviewQueryOptions } from "@/features/admin/activity/api/useAdminActivityOverviews.ts";
import { AdminSearchFilterStatisticsPage } from "@/features/admin/activity/pages/AdminSearchFilterStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/saved-searches/statistics")({
    validateSearch: validateAdminHistorySearch,
    loaderDeps: ({ search }) => ({
        historyDays: search.historyDays ?? DEFAULT_ADMIN_HISTORY_RANGE,
    }),
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, deps, params: { lng }, cause }) => {
        const prefetch = queryClient.prefetchQuery(
            adminSearchFilterOverviewQueryOptions(
                createAdminStatisticsErrorFactory(i18n.getFixedT(lng)),
                deps.historyDays,
            ),
        );
        // A new range on the same page renders at once and keeps the previous figures while
        // it loads; only entering the page waits for the read.
        return cause === "stay" ? undefined : prefetch;
    },
    component: AdminSearchFilterStatisticsRoute,
});

function AdminSearchFilterStatisticsRoute() {
    const { lng } = Route.useParams();
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <AdminSearchFilterStatisticsPage
            language={lng}
            historySearch={search}
            onHistorySearchChange={(next) =>
                void navigate({ search: next, replace: true, resetScroll: false })
            }
        />
    );
}
