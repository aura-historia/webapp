import { createFileRoute } from "@tanstack/react-router";
import {
    DEFAULT_ADMIN_HISTORY_RANGE,
    validateAdminHistorySearch,
} from "@/features/admin/common/lib/adminHistory.ts";
import i18n from "@/i18n/i18n.ts";
import { createAdminStatisticsErrorFactory } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { adminProductListingOverviewQueryOptions } from "@/features/admin/product-listing-management/api/useAdminProductListingOverview.ts";
import { AdminProductListingStatisticsPage } from "@/features/admin/product-listing-management/pages/AdminProductListingStatisticsPage.tsx";

export const Route = createFileRoute("/$lng/_auth/admin/product-listings/statistics")({
    validateSearch: validateAdminHistorySearch,
    loaderDeps: ({ search }) => ({
        historyDays: search.historyDays ?? DEFAULT_ADMIN_HISTORY_RANGE,
    }),
    // The backend enforces admin authorization; prefetch failures fall back to the client query.
    loader: ({ context: { queryClient }, deps, params: { lng } }) =>
        queryClient.prefetchQuery(
            adminProductListingOverviewQueryOptions(
                createAdminStatisticsErrorFactory(i18n.getFixedT(lng)),
                deps.historyDays,
            ),
        ),
    component: AdminProductListingStatisticsRoute,
});

function AdminProductListingStatisticsRoute() {
    const { lng } = Route.useParams();
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <AdminProductListingStatisticsPage
            language={lng}
            historySearch={search}
            onHistorySearchChange={(next) =>
                void navigate({ search: next, replace: true, resetScroll: false })
            }
        />
    );
}
