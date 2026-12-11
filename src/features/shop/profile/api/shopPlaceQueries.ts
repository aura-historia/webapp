import { type QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    loadCountryNames,
    loadPlaceSlugs,
    loadSubdivisionNames,
    loadSubdivisionParents,
    placeLanguage,
    type PlaceSlugs,
} from "@/data/internal/geography/PlaceReference.ts";
import type { PublicListingSourceLocation } from "@/data/internal/shop/PublicListingSource.ts";
import { placeQueryKeys, type SubdivisionPlace } from "@/features/geography/api/placeQueries.ts";
import { resolveShopPlaces, type ShopPlaces } from "@/features/shop/profile/lib/shopLocation.ts";

/**
 * The provider's country and region, with their directory pages, in `language`. Only the resolved
 * places are cached, never the tables they come from, so a server-rendered provider page carries a
 * few names rather than every country and region (like the directory's `subdivisionNames`).
 * `null` when the country is unknown to the tables; the line is then left out.
 */
export function shopPlacesQueryOptions(language: string, location: PublicListingSourceLocation) {
    return queryOptions({
        queryKey: [
            ...placeQueryKeys.all,
            placeLanguage(language),
            "shopPlaces",
            location.country,
            location.subdivision ?? null,
        ] as const,
        queryFn: async (): Promise<ShopPlaces | null> => {
            const [slugs, countryNames] = await Promise.all([
                loadPlaceSlugs(language),
                loadCountryNames(language),
            ]);
            const country = {
                code: location.country,
                name: countryNames[location.country] ?? location.country,
                slug: slugs.countrySlug(location.country),
            };
            const trail = location.subdivision
                ? await subdivisionTrail(language, slugs, location.subdivision)
                : undefined;
            return resolveShopPlaces(location, [country], trail) ?? null;
        },
        // Generated tables change only with a deployment.
        staleTime: Number.POSITIVE_INFINITY,
    });
}

/** The subdivision and those it lies in, as places; a slug missing from the tables ends it. */
async function subdivisionTrail(
    language: string,
    slugs: PlaceSlugs,
    code: SubdivisionCode,
): Promise<SubdivisionPlace[]> {
    const [names, parents] = await Promise.all([
        loadSubdivisionNames(language),
        loadSubdivisionParents(),
    ]);
    const trail: SubdivisionPlace[] = [];
    let current: SubdivisionCode | undefined = code;
    while (current !== undefined && !trail.some((place) => place.code === current)) {
        const parent: SubdivisionCode | undefined = parents[current];
        try {
            trail.push({
                code: current,
                name: names[current] ?? current,
                slug: slugs.subdivisionSlug(current),
                ...(parent && { parent }),
            });
        } catch {
            // No slug: `resolveShopPlaces` finds the chain broken and leaves the region out.
            break;
        }
        current = parent;
    }
    return trail;
}

/**
 * Loads the provider's places for the first render. The server awaits it, so it renders the
 * location line; a client navigation starts it without waiting, so the page never waits for the
 * place tables (the line appears when they arrive). It never fails the page.
 */
export async function prefetchShopPlaces(
    queryClient: QueryClient,
    language: string,
    location: PublicListingSourceLocation | undefined,
): Promise<void> {
    if (!location) return;
    const prefetch = queryClient.prefetchQuery(shopPlacesQueryOptions(language, location));
    if (typeof window === "undefined") await prefetch;
}

/** The country and region of the provider's location in the page language, with their pages. */
export function useShopPlaces(
    location: PublicListingSourceLocation | undefined,
): ShopPlaces | undefined {
    const { i18n } = useTranslation();
    const { data } = useQuery({
        // Disabled without a location; the placeholder key is never fetched.
        ...shopPlacesQueryOptions(
            i18n.language,
            location ?? ({ country: "", roles: [] } as unknown as PublicListingSourceLocation),
        ),
        enabled: location !== undefined,
    });
    return data ?? undefined;
}
