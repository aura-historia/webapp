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
import { placeQueryKeys, type SubdivisionPlace } from "@/features/geography/api/placeQueries.ts";
import {
    type LocationPlaces,
    type PlaceLocation,
    resolveLocationPlaces,
} from "@/features/geography/lib/locationPlaces.ts";

/**
 * A location's country and region, with their directory pages, in `language`: the provider page's
 * location line and the place after the listing page's provider name. Only the resolved places are cached, never
 * the tables they come from, so a server-rendered page carries a few names rather than every
 * country and region (like the directory's `subdivisionNames`). The generated tables name and slug
 * every country code the mappers accept; a region without a slug is left out (`resolveLocationPlaces`
 * then finds its chain broken), and a failed query leaves the place out.
 */
export function locationPlacesQueryOptions(language: string, location: PlaceLocation) {
    return queryOptions({
        queryKey: [
            ...placeQueryKeys.all,
            placeLanguage(language),
            "locationPlaces",
            location.country,
            location.subdivision ?? null,
        ] as const,
        queryFn: async (): Promise<LocationPlaces | null> => {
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
            return resolveLocationPlaces(location, [country], trail) ?? null;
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
            // No slug: `resolveLocationPlaces` finds the chain broken and leaves the region out.
            break;
        }
        current = parent;
    }
    return trail;
}

/**
 * Loads a location's places for the first render. The server awaits it, so it renders the place;
 * a client navigation starts it without waiting, so the page never waits for the place tables (the
 * place appears when they arrive). It never fails the page.
 */
export async function prefetchLocationPlaces(
    queryClient: QueryClient,
    language: string,
    location: PlaceLocation | undefined,
): Promise<void> {
    if (!location) return;
    const prefetch = queryClient.prefetchQuery(locationPlacesQueryOptions(language, location));
    if (typeof window === "undefined") await prefetch;
}

/** The country and region of a location in the page language, with their pages. */
export function useLocationPlaces(location: PlaceLocation | undefined): LocationPlaces | undefined {
    const { i18n } = useTranslation();
    const { data } = useQuery({
        // Disabled without a location; the placeholder key is never fetched.
        ...locationPlacesQueryOptions(
            i18n.language,
            location ?? ({ country: "" } as unknown as PlaceLocation),
        ),
        enabled: location !== undefined,
    });
    return data ?? undefined;
}
