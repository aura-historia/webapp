import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    loadPlaceSlugs,
    loadSubdivisionParents,
    type PlaceSlugs,
    placeLanguage,
} from "@/data/internal/geography/PlaceReference.ts";
import { SUPPORTED_LANGUAGES } from "@/i18n/languages.ts";

type PlaceCodes = { readonly country: CountryCode; readonly regions: readonly SubdivisionCode[] };

/** The codes `segments` name in one language's slugs, each region inside the one before. */
function resolveCodes(
    segments: readonly string[],
    slugs: PlaceSlugs,
    parents: Readonly<Partial<Record<SubdivisionCode, SubdivisionCode>>>,
): PlaceCodes | undefined {
    const [countrySlug, ...regionSlugs] = segments;
    const country = countrySlug ? slugs.countryFromSlug(countrySlug) : undefined;
    if (!country) return undefined;
    const regions: SubdivisionCode[] = [];
    for (const slug of regionSlugs) {
        const region = slugs.subdivisionFromSlug(country, slug);
        if (!region || parents[region] !== regions.at(-1)) return undefined;
        regions.push(region);
    }
    return { country, regions };
}

/**
 * The place path (`deutschland/niedersachsen`) in `language` for `segments` that name a place in
 * another language's slugs (`germany/lower-saxony`), as the language switch produces by swapping
 * only the language prefix, or as a link shared across languages carries. `undefined` when no
 * language names a place with them. Loads the other languages' slug tables, so call it only once
 * the page language's slugs have failed.
 */
export async function localizedPlacePath(
    segments: readonly string[],
    language: string,
): Promise<string | undefined> {
    const target = placeLanguage(language);
    const [targetSlugs, parents] = await Promise.all([
        loadPlaceSlugs(target),
        loadSubdivisionParents(),
    ]);
    for (const { code } of SUPPORTED_LANGUAGES) {
        if (placeLanguage(code) === target) continue;
        const codes = resolveCodes(segments, await loadPlaceSlugs(code), parents);
        if (codes) {
            return [
                targetSlugs.countrySlug(codes.country),
                ...codes.regions.map((region) => targetSlugs.subdivisionSlug(region)),
            ].join("/");
        }
    }
    return undefined;
}
