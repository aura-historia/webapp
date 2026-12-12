import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { Place, SubdivisionPlace } from "@/features/geography/api/placeQueries.ts";

/** A country, and optionally the subdivision in it, to name with their directory pages. */
export type PlaceLocation = {
    readonly country: CountryCode;
    readonly subdivision?: SubdivisionCode;
};

/** A named place with its page in the provider directory. */
export type LocationPlace = {
    readonly name: string;
    /** The slugs after `/providers/in/`, from the country down to the place. */
    readonly segments: readonly string[];
};

export type LocationPlaces = {
    readonly country: LocationPlace;
    /** The location's subdivision; absent when it has none or its name is unknown. */
    readonly region?: LocationPlace;
};

/**
 * The country and region of a location with the directory pages they link to: the provider page's
 * location line and the place after the listing page's provider name. A region's page lies under every subdivision
 * ISO 3166-2 nests it in (`/france/ile-de-france/paris` for Paris); if that chain is broken, the
 * region is left out rather than linked to a page that does not exist. ISO nests subdivisions at
 * most three deep, so a trail with its country fits the four segments a place URL takes.
 * `undefined` while the country's name is not known.
 */
export function resolveLocationPlaces(
    location: PlaceLocation,
    countries: readonly Place<CountryCode>[] | undefined,
    subdivisions: readonly SubdivisionPlace[] | undefined,
): LocationPlaces | undefined {
    const country = countries?.find((place) => place.code === location.country);
    if (!country) return undefined;
    const countryPlace = { name: country.name, segments: [country.slug] };

    const trail = location.subdivision
        ? regionTrail(location.subdivision, subdivisions ?? [])
        : undefined;
    const region = trail?.at(-1);
    if (!trail || !region) return { country: countryPlace };
    return {
        country: countryPlace,
        region: { name: region.name, segments: [country.slug, ...trail.map((r) => r.slug)] },
    };
}

/** The subdivision and the ones it lies in, outermost first; `undefined` if one is unknown. */
function regionTrail(
    code: string,
    subdivisions: readonly SubdivisionPlace[],
): SubdivisionPlace[] | undefined {
    const trail: SubdivisionPlace[] = [];
    let current: string | undefined = code;
    while (current !== undefined) {
        const place = subdivisions.find((candidate) => candidate.code === current);
        // An unknown code, or a cycle in the parent table, ends the trail without a link.
        if (!place || trail.includes(place)) return undefined;
        trail.unshift(place);
        current = place.parent;
    }
    return trail;
}
