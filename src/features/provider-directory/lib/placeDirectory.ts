import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    CountryCoverage,
    ListingSourceCoverage,
} from "@/data/internal/shop/ListingSourceCoverage.ts";
import type { Place, SubdivisionPlace } from "@/features/geography/api/placeQueries.ts";
import { coverageShare } from "@/features/provider-directory/lib/coverageColor.ts";
import { compareNames } from "@/features/provider-directory/lib/countryDirectory.ts";

/** The deepest place path a URL can name: a country and three nested subdivisions. */
export const MAX_PLACE_SEGMENTS = 4;

/** Other countries a country page links to before "All countries". */
export const OTHER_COUNTRY_CHIPS = 8;

/**
 * A place page's place: its country and, on a region page, the subdivisions from the outermost
 * to the page's own (`Île-de-France`, then `Paris`). Empty `regions` is a country page.
 */
export type PlaceTrail = {
    readonly country: Place<CountryCode>;
    readonly regions: readonly SubdivisionPlace[];
};

/** A place another place's page links to, with its URL segments and its monitored dealers. */
export type PlaceLink = {
    readonly code: string;
    readonly name: string;
    /** The slugs after `/providers/in/`, from the country down to the place. */
    readonly segments: readonly string[];
    readonly dealers: number;
};

/**
 * What a place page shows from one coverage snapshot. Counts are monitored dealers
 * (`ingested=true`, `type=DEALER`); a region counts its own dealers and those of every place
 * ISO 3166-2 nests in it.
 */
export type PlaceDirectory = {
    /** Dealers in the place, nested places included. */
    readonly dealers: number;
    /**
     * Dealers the place's A–Z list holds: the API filters a subdivision exactly, so on a region
     * page it leaves out those of its nested places, which have their own pages.
     */
    readonly listed: number;
    /** Country pages only: the estimate of eligible dealers above 0, and the capped share. */
    readonly estimated?: number;
    readonly share?: number;
    /** Country pages with an estimate: when an estimated value of the country last changed. */
    readonly estimatedAt?: Date;
    /** The places one level down with dealers, most first, alphabetically on a tie. */
    readonly subPlaces: readonly PlaceLink[];
    /** Country pages only: dealers whose region is not known. */
    readonly withoutRegion: number;
    /**
     * Country pages: other countries with dealers, most first, at most `OTHER_COUNTRY_CHIPS`.
     * Region pages: the other places at the same level of the same country or region.
     */
    readonly others: readonly PlaceLink[];
};

/**
 * The slugs of a place path (`germany/bavaria`), or `undefined` when it cannot name a place: an
 * empty segment (`germany//bavaria`; the router drops a trailing slash) or more than `MAX_PLACE_SEGMENTS`.
 */
export function parsePlaceSegments(path: string | undefined): string[] | undefined {
    if (!path) return undefined;
    const segments = path.split("/");
    if (segments.length > MAX_PLACE_SEGMENTS || segments.includes("")) {
        return undefined;
    }
    return segments;
}

/** The country a slug names in the page language; slugs are matched exactly, never folded. */
export function resolveCountrySlug(
    slug: string,
    countries: readonly Place<CountryCode>[],
): Place<CountryCode> | undefined {
    return countries.find((place) => place.slug === slug);
}

/**
 * The subdivisions `slugs` name, each inside the one before it, the first at the country's top
 * level; `undefined` when a slug is unknown in the country or names a place at another level
 * (`/france/paris` for Paris, which lies in Île-de-France). One URL per place.
 */
export function resolveRegionSlugs(
    slugs: readonly string[],
    subdivisions: readonly SubdivisionPlace[],
): SubdivisionPlace[] | undefined {
    const regions: SubdivisionPlace[] = [];
    for (const slug of slugs) {
        const parent = regions.at(-1)?.code;
        const region = subdivisions.find((place) => place.slug === slug && place.parent === parent);
        if (!region) return undefined;
        regions.push(region);
    }
    return regions;
}

/** The trail's slugs after `/providers/in/`. */
export function placeSegments(trail: PlaceTrail): string[] {
    return [trail.country.slug, ...trail.regions.map((region) => region.slug)];
}

/** The page's own place: the innermost region, else the country. */
export function placeOf(trail: PlaceTrail): Place<string> {
    return trail.regions.at(-1) ?? trail.country;
}

/** "Bavaria, Germany", "Paris, Île-de-France, France" or "Germany": the place in context. */
export function placeLabel(trail: PlaceTrail): string {
    return [...trail.regions]
        .reverse()
        .map((region) => region.name)
        .concat(trail.country.name)
        .join(", ");
}

type Counts = { own: number; total: number };

/**
 * Each subdivision's monitored dealers: its own and, in `total`, with those of every subdivision
 * nested in it, however deep.
 */
export function subdivisionDealerCounts(
    country: CountryCoverage | undefined,
    subdivisions: readonly SubdivisionPlace[],
): Map<SubdivisionCode, Counts> {
    const parents = new Map(subdivisions.map((place) => [place.code, place.parent]));
    const counts = new Map<SubdivisionCode, Counts>();
    const entry = (code: SubdivisionCode) => {
        let found = counts.get(code);
        if (!found) {
            found = { own: 0, total: 0 };
            counts.set(code, found);
        }
        return found;
    };
    for (const { subdivision, sources } of country?.bySubdivision ?? []) {
        const dealers = sources.byType.DEALER;
        if (dealers === 0) continue;
        entry(subdivision).own += dealers;
        let code: SubdivisionCode | undefined = subdivision;
        const seen = new Set<SubdivisionCode>();
        while (code && !seen.has(code)) {
            seen.add(code);
            entry(code).total += dealers;
            code = parents.get(code);
        }
    }
    return counts;
}

function byDealersThenName(a: PlaceLink, b: PlaceLink): number {
    return b.dealers - a.dealers || compareNames(a.name, b.name);
}

/** The places directly inside `parent` (the country's top level without one) with dealers. */
function placesInside(
    parent: SubdivisionCode | undefined,
    subdivisions: readonly SubdivisionPlace[],
    counts: ReadonlyMap<SubdivisionCode, Counts>,
    parentSegments: readonly string[],
): PlaceLink[] {
    return subdivisions
        .filter((place) => place.parent === parent && (counts.get(place.code)?.total ?? 0) > 0)
        .map((place) => ({
            code: place.code,
            name: place.name,
            segments: [...parentSegments, place.slug],
            dealers: counts.get(place.code)?.total ?? 0,
        }))
        .sort(byDealersThenName);
}

/**
 * What the page of `trail` shows from `coverage`. `subdivisions` are the country's, `countries`
 * every country in the page language. Without a snapshot every count is 0.
 */
export function buildPlaceDirectory(
    coverage: ListingSourceCoverage | undefined,
    trail: PlaceTrail,
    subdivisions: readonly SubdivisionPlace[],
    countries: readonly Place<CountryCode>[],
): PlaceDirectory {
    const countryCoverage = coverage?.byCountry.find(
        (entry) => entry.country === trail.country.code,
    );
    const counts = subdivisionDealerCounts(countryCoverage, subdivisions);
    const segments = placeSegments(trail);
    const region = trail.regions.at(-1);

    if (!region) {
        const dealers = countryCoverage?.sources.byType.DEALER ?? 0;
        const estimate = countryCoverage?.estimate?.byType.DEALER;
        const share = coverageShare(dealers, estimate);
        const others = countries
            .filter((place) => place.code !== trail.country.code)
            .map((place) => ({
                code: place.code,
                name: place.name,
                segments: [place.slug],
                dealers:
                    coverage?.byCountry.find((entry) => entry.country === place.code)?.sources
                        .byType.DEALER ?? 0,
            }))
            .filter((place) => place.dealers > 0)
            .sort(byDealersThenName)
            .slice(0, OTHER_COUNTRY_CHIPS);
        return {
            dealers,
            listed: dealers,
            ...(estimate && {
                estimated: estimate,
                estimatedAt: countryCoverage?.estimate?.estimatedAt,
            }),
            ...(share !== undefined && { share }),
            subPlaces: placesInside(undefined, subdivisions, counts, segments),
            withoutRegion: countryCoverage?.withoutSubdivision.byType.DEALER ?? 0,
            others,
        };
    }

    const own = counts.get(region.code);
    return {
        dealers: own?.total ?? 0,
        listed: own?.own ?? 0,
        subPlaces: placesInside(region.code, subdivisions, counts, segments),
        withoutRegion: 0,
        others: placesInside(region.parent, subdivisions, counts, segments.slice(0, -1)).filter(
            (place) => place.code !== region.code,
        ),
    };
}

/** The place pages of the trail's ancestors, outermost first, for the breadcrumb. */
export function placeAncestors(trail: PlaceTrail): PlaceLink[] {
    const segments = placeSegments(trail);
    const places: Place<string>[] = [trail.country, ...trail.regions];
    return places.slice(0, -1).map((place, index) => ({
        code: place.code,
        name: place.name,
        segments: segments.slice(0, index + 1),
        dealers: 0,
    }));
}
