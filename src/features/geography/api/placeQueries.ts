import { queryOptions, useQuery } from "@tanstack/react-query";
import {
    type CountryCode,
    listCountryCodes,
    listSubdivisionCodes,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import {
    loadCountryNames,
    loadPlaceSlugs,
    loadSubdivisionNames,
    placeLanguage,
} from "@/data/internal/geography/PlaceReference.ts";

/** A country or subdivision with its generated name and URL slug in one language. */
export type Place<Code extends string> = {
    readonly code: Code;
    readonly name: string;
    readonly slug: string;
};

/** Generated tables change only with a deployment. */
const FOREVER = { staleTime: Number.POSITIVE_INFINITY, gcTime: Number.POSITIVE_INFINITY };

const all = ["places"] as const;

export const placeQueryKeys = {
    all,
    countries: (language: string) => [...all, placeLanguage(language), "countries"] as const,
    subdivisions: (language: string, country: CountryCode) =>
        [...all, placeLanguage(language), "subdivisions", country] as const,
};

/**
 * Every country of the pinned ISO release with its name and slug in `language`, in code order.
 * The data is small and plain, so a route loader can prefetch it and SSR render the same names
 * the browser hydrates with; no `Intl` data is read.
 */
export function countryPlacesQueryOptions(language: string) {
    return queryOptions({
        queryKey: placeQueryKeys.countries(language),
        queryFn: async (): Promise<readonly Place<CountryCode>[]> => {
            const [slugs, names] = await Promise.all([
                loadPlaceSlugs(language),
                loadCountryNames(language),
            ]);
            return listCountryCodes().map((code) => ({
                code,
                name: names[code] ?? code,
                slug: slugs.countrySlug(code),
            }));
        },
        ...FOREVER,
    });
}

/** The subdivisions of `country` with their names and slugs in `language`, in code order. */
export function subdivisionPlacesQueryOptions(language: string, country: CountryCode) {
    return queryOptions({
        queryKey: placeQueryKeys.subdivisions(language, country),
        queryFn: async (): Promise<readonly Place<SubdivisionCode>[]> => {
            const [slugs, names] = await Promise.all([
                loadPlaceSlugs(language),
                loadSubdivisionNames(language),
            ]);
            return listSubdivisionCodes(country).map((code) => ({
                code,
                name: names[code] ?? code,
                slug: slugs.subdivisionSlug(code),
            }));
        },
        ...FOREVER,
    });
}

export function useCountryPlaces(language: string) {
    return useQuery(countryPlacesQueryOptions(language));
}

export function useSubdivisionPlaces(language: string, country: CountryCode | undefined) {
    return useQuery({
        // Disabled without a country; the placeholder key is never fetched.
        ...subdivisionPlacesQueryOptions(language, country ?? ("" as CountryCode)),
        enabled: country !== undefined,
    });
}
