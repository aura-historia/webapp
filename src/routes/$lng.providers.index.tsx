import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import { mapPublicListingSourcePage } from "@/data/internal/shop/PublicListingSource.ts";
import { env } from "@/env";
import {
    countryPlacesQueryOptions,
    subdivisionNamesQueryOptions,
} from "@/features/geography/api/placeQueries.ts";
import {
    providerCoverageQueryOptions,
    providerDirectoryListQueryOptions,
} from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import { ProviderDirectorySkeleton } from "@/features/provider-directory/components/ProviderDirectorySkeleton.tsx";
import {
    applyDirectorySearchChange,
    isNarrowedDirectory,
    type ProviderDirectorySearch,
    providerDirectoryFilters,
    regionCodesOf,
    validateProviderDirectorySearch,
} from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { ProviderDirectoryPage } from "@/features/provider-directory/pages/ProviderDirectoryPage.tsx";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";

const CANONICAL_URL = `${env.VITE_APP_URL}/providers`;

// Server-rendered on every request, never prerendered: the figures and the list are live.
export const Route = createFileRoute("/$lng/providers/")({
    validateSearch: validateProviderDirectorySearch,
    // No `loaderDeps`: a new name or country must not make a new match, which would swap the page
    // for the pending skeleton while the reader types. The list follows the URL by itself.
    loader: async ({ context: { queryClient }, params: { lng }, location, cause }) => {
        const search = validateProviderDirectorySearch(location.search as Record<string, unknown>);
        const listOptions = providerDirectoryListQueryOptions(
            providerDirectoryFilters(search),
            search.after,
        );
        // Prefetches never throw: a failed part renders its own error state, the rest the page.
        const list = queryClient
            .prefetchInfiniteQuery(listOptions)
            .then(() => {
                const data = queryClient.getQueryData(listOptions.queryKey);
                const codes = regionCodesOf(
                    data?.pages.flatMap((page) => mapPublicListingSourcePage(page).sources) ?? [],
                );
                if (codes.length === 0) return;
                return queryClient.prefetchQuery(subdivisionNamesQueryOptions(lng, codes));
            })
            // An unreadable page is the list's own error state, never the route's.
            .catch(() => undefined);
        const parts = Promise.all([
            list,
            queryClient.prefetchQuery(providerCoverageQueryOptions()),
            queryClient.prefetchQuery(countryPlacesQueryOptions(lng)),
        ]);
        // Reloading the open page never waits: the page shows the list's own loading.
        if (cause !== "stay") await parts;
    },
    head: ({ params, match }) =>
        // A name, a country or a later page is one of endless views of this page: `noindex,
        // follow`, so crawlers still reach every provider page through it.
        generatePageHeadMeta({
            pageKey: "providers",
            language: params.lng,
            url: CANONICAL_URL,
            noIndex: isNarrowedDirectory(match.search),
            followLinks: true,
        }),
    pendingComponent: ProviderDirectorySkeleton,
    component: ProviderDirectoryRoute,
});

function ProviderDirectoryRoute() {
    const { lng } = Route.useParams();
    const search = Route.useSearch();
    const navigate = Route.useNavigate();

    // Replace rather than push, so typing a name does not fill the history.
    const handleSearchChange = useCallback(
        (change: Pick<ProviderDirectorySearch, "q" | "country">) => {
            void navigate({
                search: (previous) => applyDirectorySearchChange(previous, change),
                replace: true,
                resetScroll: false,
            });
        },
        [navigate],
    );

    return (
        <ProviderDirectoryPage language={lng} search={search} onSearchChange={handleSearchChange} />
    );
}
