import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import type { Place } from "@/features/geography/api/placeQueries.ts";
import type {
    CountryOnMap,
    CoverageMapModel,
} from "@/features/provider-directory/lib/coverageMapModel.ts";

/** A country in "Dealers by country": its place and how the map draws it. */
export type CountryDirectoryRow = CountryOnMap & { readonly place: Place<CountryCode> };

/**
 * A name folded for ordering: lower case, accents dropped. Plain code-point comparison of the
 * folded names orders the same on the server and in every browser, which `localeCompare` and
 * `Intl.Collator` (ICU data differs between runtimes) do not promise.
 */
function sortKey(name: string): string {
    return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Orders place names alphabetically, deterministically on server and client. */
export function compareNames(a: string, b: string): number {
    const keyA = sortKey(a);
    const keyB = sortKey(b);
    if (keyA !== keyB) return keyA < keyB ? -1 : 1;
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

/**
 * Every country with at least one monitored source of the model's type, most sources first and
 * alphabetically on a tie, each with its place (name and slug). A country the place list does not
 * name is left out: it cannot be named or linked.
 */
export function buildCountryDirectory(
    model: CoverageMapModel,
    places: ReadonlyMap<CountryCode, Place<CountryCode>>,
): CountryDirectoryRow[] {
    const rows: CountryDirectoryRow[] = [];
    for (const entry of model.countries.values()) {
        const place = places.get(entry.country);
        if (entry.monitored > 0 && place) rows.push({ ...entry, place });
    }
    return rows.sort(
        (a, b) => b.monitored - a.monitored || compareNames(a.place.name, b.place.name),
    );
}

/**
 * The country select of "Find a dealer": the countries with monitored dealers, alphabetically,
 * plus `selected` when it is not among them (a shared link), so the select always shows the
 * filter in use.
 */
export function dealerCountryOptions(
    coverage: ListingSourceCoverage | undefined,
    places: ReadonlyMap<CountryCode, Place<CountryCode>>,
    selected: CountryCode | undefined,
): Place<CountryCode>[] {
    const codes = new Set<CountryCode>();
    for (const { country, sources } of coverage?.byCountry ?? []) {
        if (sources.byType.DEALER > 0) codes.add(country);
    }
    if (selected) codes.add(selected);
    return [...codes]
        .map((code) => places.get(code) ?? { code, name: code, slug: code.toLowerCase() })
        .sort((a, b) => compareNames(a.name, b.name));
}
