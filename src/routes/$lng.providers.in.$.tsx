import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { useCallback } from "react";
import type { PublicListingSourceCoverageData } from "@/client";
import { loadPlaceLocative } from "@/data/internal/geography/PlaceLocative.ts";
import { mapToListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import { mapPublicListingSourcePage } from "@/data/internal/shop/PublicListingSource.ts";
import {
    countryPlacesQueryOptions,
    subdivisionNamesQueryOptions,
    subdivisionPlacesQueryOptions,
} from "@/features/geography/api/placeQueries.ts";
import {
    providerCoverageQueryOptions,
    providerDirectoryListQueryOptions,
} from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import { ProviderPlaceSkeleton } from "@/features/provider-directory/components/ProviderDirectorySkeleton.tsx";
import {
    buildPlaceDirectory,
    type PlaceTrail,
    parsePlaceSegments,
    placeOf,
    resolveCountrySlug,
    resolveRegionSlugs,
} from "@/features/provider-directory/lib/placeDirectory.ts";
import {
    generatePlaceHeadMeta,
    type PlacePageHeadData,
    placeAlternatePaths,
} from "@/features/provider-directory/lib/placeHeadMeta.ts";
import { localizedPlacePath } from "@/features/provider-directory/lib/placeSlugRedirect.ts";
import {
    isNarrowedDirectory,
    type ProviderDirectorySearch,
    providerDirectoryFilters,
    regionCodesOf,
    validateProviderPlaceSearch,
} from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { ProviderPlacePage } from "@/features/provider-directory/pages/ProviderPlacePage.tsx";

// One template for every place: `/{lng}/providers/in/{country}`, `/{lng}/providers/in/{country}/{region}`
// and deeper, as far as ISO 3166-2 nests. Server-rendered on every request, never prerendered.
// `in` keeps places apart from provider pages (`/{lng}/providers/{slug}`); the backend never gives
// a provider that slug.
export const Route = createFileRoute("/$lng/providers/in/$")({
    validateSearch: validateProviderPlaceSearch,
    // No `loaderDeps`, as on the directory: a new name must not make a new match, which would swap
    // the page for the pending skeleton while the reader types. A new place is a new path.
    loader: async ({
        context: { queryClient },
        params: { lng, _splat },
        location,
        cause,
    }): Promise<PlacePageHeadData> => {
        // Slugs are matched exactly in the page language. Another language's slugs for a place
        // (the language switch swaps only the prefix: `/de/providers/in/germany/lower-saxony`)
        // redirect permanently to this language's; anything else, or a place named at the wrong
        // level (`/france/paris` for Paris, which lies in Île-de-France), is a 404.
        const search = validateProviderPlaceSearch(location.search as Record<string, unknown>);
        const segments = parsePlaceSegments(_splat);
        // `/providers/in` names no place: the directory lists them all.
        if (!segments) {
            if (_splat && _splat !== "/") throw notFound();
            throw redirect({
                to: "/$lng/providers",
                params: { lng },
                replace: true,
                statusCode: 301,
            });
        }
        const notHere = async (): Promise<never> => {
            const path = await localizedPlacePath(segments, lng);
            if (path === undefined) throw notFound();
            throw redirect({
                to: "/$lng/providers/in/$",
                params: { lng, _splat: path },
                search,
                replace: true,
                statusCode: 301,
            });
        };
        const countries = await queryClient.ensureQueryData(countryPlacesQueryOptions(lng));
        const country = resolveCountrySlug(segments[0], countries);
        if (!country) return notHere();
        const subdivisions = await queryClient.ensureQueryData(
            subdivisionPlacesQueryOptions(lng, country.code),
        );
        const regions = resolveRegionSlugs(segments.slice(1), subdivisions);
        if (!regions) return notHere();
        const trail: PlaceTrail = { country, regions };
        const place = placeOf(trail);
        const locativePromise = loadPlaceLocative(lng, place.code, place.name);

        const region = regions.at(-1);
        const listOptions = providerDirectoryListQueryOptions(
            providerDirectoryFilters(search, {
                country: country.code,
                ...(region && { subdivision: region.code }),
            }),
            search.after,
        );
        const coverageOptions = providerCoverageQueryOptions();
        const directoryOf = (data: PublicListingSourceCoverageData | undefined) => {
            if (!data) return undefined;
            try {
                return buildPlaceDirectory(
                    mapToListingSourceCoverage(data),
                    trail,
                    subdivisions,
                    countries,
                );
            } catch {
                // An unreadable snapshot is the page's error state, as a failed one.
                return undefined;
            }
        };

        // The list starts with the snapshot, not after it: only a snapshot already cached can
        // say that the place lists no dealer of its own (a region whose dealers all sit in its
        // nested places, or a place without any). Prefetches never throw: a failed list renders
        // its own error state.
        const list =
            directoryOf(queryClient.getQueryData(coverageOptions.queryKey))?.listed === 0
                ? Promise.resolve()
                : queryClient
                      .prefetchInfiniteQuery(listOptions)
                      .then(() => {
                          const data = queryClient.getQueryData(listOptions.queryKey);
                          const codes = regionCodesOf(
                              data?.pages.flatMap(
                                  (page) => mapPublicListingSourcePage(page).sources,
                              ) ?? [],
                          );
                          if (codes.length === 0) return;
                          return queryClient.prefetchQuery(
                              subdivisionNamesQueryOptions(lng, codes),
                          );
                      })
                      .catch(() => undefined);

        // The snapshot decides whether the place is indexed, so the head waits for it; it is
        // shared with the directory and cached for five minutes. A failed or unreadable one
        // renders its own error state, and the page stays out of search results meanwhile.
        const directory = directoryOf(
            await queryClient.ensureQueryData(coverageOptions).catch(() => undefined),
        );

        // hreflang names each language's own slugs, which means all five slug tables: read them
        // on the server only, where crawlers read the head, not on every client navigation.
        const alternates =
            typeof window === "undefined" ? await placeAlternatePaths(trail) : undefined;
        // Reloading the open page never waits: the page shows the list's own loading.
        if (cause !== "stay") await list;

        return {
            trail,
            locative: await locativePromise,
            indexable: directory !== undefined && directory.dealers > 0,
            ...(directory && { dealers: directory.dealers }),
            ...(alternates && { alternates }),
        };
    },
    head: ({ params, loaderData, match }) =>
        loaderData
            ? generatePlaceHeadMeta(loaderData, {
                  language: params.lng,
                  narrowed: isNarrowedDirectory(match.search),
              })
            : {},
    pendingComponent: ProviderPlaceSkeleton,
    component: ProviderPlaceRoute,
});

function ProviderPlaceRoute() {
    const { lng } = Route.useParams();
    const { trail, locative } = Route.useLoaderData();
    const search = Route.useSearch();
    const navigate = Route.useNavigate();

    // Replace rather than push, so typing a name does not fill the history. A new name starts
    // the list from its first dealer, since a continuation belongs to one search.
    const handleSearchChange = useCallback(
        (change: Pick<ProviderDirectorySearch, "q">) => {
            void navigate({
                search: (previous) =>
                    validateProviderPlaceSearch({ ...previous, after: undefined, q: change.q }),
                replace: true,
                resetScroll: false,
            });
        },
        [navigate],
    );

    return (
        <ProviderPlacePage
            language={lng}
            trail={trail}
            locative={locative}
            search={search}
            onSearchChange={handleSearchChange}
        />
    );
}
