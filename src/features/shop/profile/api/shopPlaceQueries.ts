import { useQuery, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { PublicListingSourceLocation } from "@/data/internal/shop/PublicListingSource.ts";
import {
    countryPlacesQueryOptions,
    subdivisionPlacesQueryOptions,
    useSubdivisionPlaces,
} from "@/features/geography/api/placeQueries.ts";
import { resolveShopPlaces, type ShopPlaces } from "@/features/shop/profile/lib/shopLocation.ts";

/**
 * Loads the place names and slugs the location line needs, so the server renders it. Generated
 * tables that never fail a page: a failure only leaves the line out.
 */
export async function prefetchShopPlaces(
    queryClient: QueryClient,
    language: string,
    location: PublicListingSourceLocation | undefined,
): Promise<void> {
    if (!location) return;
    await Promise.all([
        queryClient.prefetchQuery(countryPlacesQueryOptions(language)),
        location.subdivision
            ? queryClient.prefetchQuery(subdivisionPlacesQueryOptions(language, location.country))
            : undefined,
    ]);
}

/** The country and region of the provider's location in the page language, with their pages. */
export function useShopPlaces(
    location: PublicListingSourceLocation | undefined,
): ShopPlaces | undefined {
    const { i18n } = useTranslation();
    const language = i18n.language;
    const { data: countries } = useQuery({
        ...countryPlacesQueryOptions(language),
        enabled: location !== undefined,
    });
    // Only a location with a region needs its country's subdivisions.
    const { data: subdivisions } = useSubdivisionPlaces(
        language,
        location?.subdivision ? location.country : undefined,
    );
    return useMemo(
        () => (location ? resolveShopPlaces(location, countries, subdivisions) : undefined),
        [location, countries, subdivisions],
    );
}
