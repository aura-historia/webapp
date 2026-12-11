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
    loadSubdivisionParents,
    placeLanguage,
} from "@/data/internal/geography/PlaceReference.ts";

/** A country or subdivision with its generated name and URL slug in one language. */
export type Place<Code extends string> = {
    readonly code: Code;
    readonly name: string;
    readonly slug: string;
};

/**
 * A subdivision with its name and slug, and the subdivision ISO 3166-2 places it in (`FR-75C`,
 * Paris, lies in `FR-IDF`, Île-de-France); a top-level subdivision has no `parent`.
 */
export type SubdivisionPlace = Place<SubdivisionCode> & { readonly parent?: SubdivisionCode };

/** Generated tables change only with a deployment. */
const FOREVER = { staleTime: Number.POSITIVE_INFINITY, gcTime: Number.POSITIVE_INFINITY };

const all = ["places"] as const;

export const placeQueryKeys = {
    all,
    countries: (language: string) => [...all, placeLanguage(language), "countries"] as const,
    subdivisions: (language: string, country: CountryCode) =>
        [...all, placeLanguage(language), "subdivisions", country] as const,
    subdivisionNames: (language: string, codes: readonly SubdivisionCode[]) =>
        [...all, placeLanguage(language), "subdivisionNames", normalizeCodes(codes)] as const,
};

/** The codes once each, in code order, so the same set always shares one cache entry. */
function normalizeCodes(codes: readonly SubdivisionCode[]): SubdivisionCode[] {
    return [...new Set(codes)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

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

/**
 * The subdivisions of `country` with their names, slugs and parents in `language`, in code order.
 */
export function subdivisionPlacesQueryOptions(language: string, country: CountryCode) {
    return queryOptions({
        queryKey: placeQueryKeys.subdivisions(language, country),
        queryFn: async (): Promise<readonly SubdivisionPlace[]> => {
            const [slugs, names, parents] = await Promise.all([
                loadPlaceSlugs(language),
                loadSubdivisionNames(language),
                loadSubdivisionParents(),
            ]);
            return listSubdivisionCodes(country).map((code) => {
                const parent = parents[code];
                return {
                    code,
                    name: names[code] ?? code,
                    slug: slugs.subdivisionSlug(code),
                    ...(parent && { parent }),
                };
            });
        },
        ...FOREVER,
    });
}

/**
 * The names of just `codes` in `language`, for a page that shows a few regions in its first paint
 * (the provider directory's location lines): a route loader prefetches them, and SSR dehydrates
 * only these names rather than the whole table. A code without a name keeps its code.
 */
export function subdivisionNamesQueryOptions(language: string, codes: readonly SubdivisionCode[]) {
    return queryOptions({
        queryKey: placeQueryKeys.subdivisionNames(language, codes),
        queryFn: async (): Promise<Readonly<Partial<Record<SubdivisionCode, string>>>> => {
            const names = await loadSubdivisionNames(language);
            return Object.fromEntries(
                normalizeCodes(codes).map((code) => [code, names[code] ?? code]),
            );
        },
        // Fixed until a deployment, but one entry per set of codes: let unused sets be collected.
        staleTime: Number.POSITIVE_INFINITY,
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
