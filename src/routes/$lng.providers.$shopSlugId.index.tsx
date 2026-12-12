import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getPublicListingSourceBySlugOptions } from "@/client/@tanstack/react-query.gen";
import { mapPublicListingSourceProfile } from "@/data/internal/shop/PublicListingSource.ts";
import { prefetchLocationPlaces } from "@/features/geography/api/locationPlaceQueries.ts";
import { generateShopHeadMeta } from "@/features/shop/profile/lib/shopHeadMeta.ts";
import { validateShopProfileSearch } from "@/features/shop/profile/lib/shopProfileSearch.ts";
import { ShopNotFound } from "@/features/shop/profile/components/ShopNotFound.tsx";
import { ShopPageSkeleton } from "@/features/shop/profile/components/ShopPageSkeleton.tsx";
import { ShopProfilePage } from "@/features/shop/profile/pages/ShopProfilePage.tsx";
import { useCallback, useMemo } from "react";
import { isApiNotFoundError } from "@/lib/api/apiError.ts";
import { validateProviderPlaceSearch } from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { legacyPlacePath } from "@/features/provider-directory/lib/placeSlugRedirect.ts";

// A provider's page. `/shops/:slug`, its former URL, redirects here. Places live under
// `/providers/in/`, so the one segment here is always a provider slug.
export const Route = createFileRoute("/$lng/providers/$shopSlugId/")({
    validateSearch: validateShopProfileSearch,
    loader: async ({ context: { queryClient }, params: { lng, shopSlugId }, location }) => {
        try {
            const data = await queryClient.ensureQueryData(
                getPublicListingSourceBySlugOptions({
                    path: { listingSourceSlugId: shopSlugId },
                }),
            );
            const shop = mapPublicListingSourceProfile(data);
            // The location line's place names, so the server renders it.
            await prefetchLocationPlaces(queryClient, lng, shop.location);
            return shop;
        } catch (error) {
            if (isApiNotFoundError(error)) {
                // Country pages lived at `/providers/{country}` before they moved under `/in/`.
                // Only old links and bookmarks reach them, as document requests: look them up on
                // the server, so a client navigation to a gone provider loads no slug tables.
                const place =
                    typeof window === "undefined"
                        ? await legacyPlacePath([shopSlugId], lng).catch(() => undefined)
                        : undefined;
                if (place !== undefined) {
                    throw redirect({
                        to: "/$lng/providers/in/$",
                        params: { lng, _splat: place },
                        search: validateProviderPlaceSearch(
                            location.search as Record<string, unknown>,
                        ),
                        replace: true,
                        statusCode: 301,
                    });
                }
                throw notFound();
            }

            throw error;
        }
    },
    head: ({ loaderData, params }) => generateShopHeadMeta(loaderData, params),
    pendingComponent: ShopPageSkeleton,
    notFoundComponent: ShopNotFound,
    component: ShopProfileRoute,
});

function ShopProfileRoute() {
    const { shopSlugId } = Route.useParams();
    const { q } = Route.useSearch();
    const navigate = Route.useNavigate();

    const { data } = useSuspenseQuery(
        getPublicListingSourceBySlugOptions({
            path: { listingSourceSlugId: shopSlugId },
        }),
    );

    const shop = useMemo(() => mapPublicListingSourceProfile(data), [data]);

    // Replace rather than push, so typing a search does not fill the history.
    const handleQueryChange = useCallback(
        (query: string) => {
            void navigate({
                search: (previous) => ({ ...previous, q: query || undefined }),
                replace: true,
                resetScroll: false,
            });
        },
        [navigate],
    );

    return <ShopProfilePage shop={shop} query={q ?? ""} onQueryChange={handleQueryChange} />;
}
