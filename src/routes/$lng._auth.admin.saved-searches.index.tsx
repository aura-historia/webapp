import { createFileRoute } from "@tanstack/react-router";
import { validateAdminSearchFilterSearch } from "@/features/admin/search-filter-management/lib/adminSearchFilterSearch.ts";
import { AdminSearchFiltersPage } from "@/features/admin/search-filter-management/pages/AdminSearchFiltersPage.tsx";

// Other users' saved searches are read on the client only (no-store); nothing is prefetched.
export const Route = createFileRoute("/$lng/_auth/admin/saved-searches/")({
    validateSearch: validateAdminSearchFilterSearch,
    component: AdminSearchFiltersRoute,
});

function AdminSearchFiltersRoute() {
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    const { lng } = Route.useParams();
    return (
        <AdminSearchFiltersPage
            search={search}
            language={lng}
            onSearchChange={(next) => navigate({ search: next, replace: true })}
        />
    );
}
