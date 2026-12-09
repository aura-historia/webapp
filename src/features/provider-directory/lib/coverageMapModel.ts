import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingSourceType } from "@/data/internal/listing-source/ListingSourceType.ts";
import type { ListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import { coverageShare } from "@/features/provider-directory/lib/coverageColor.ts";

/** The types the coverage map can show; its host's switch chooses one. */
export const COVERAGE_MAP_TYPES = [
    "DEALER",
    "AUCTION_HOUSE",
] as const satisfies readonly ListingSourceType[];

export type CoverageMapType = (typeof COVERAGE_MAP_TYPES)[number];

/**
 * How a country is drawn: on the colour scale (`covered`), monitored but without an estimate to
 * compare with (`noEstimate`: light fill and outline), or hatched (`notCovered`).
 */
export type CountryCoverageStatus = "covered" | "noEstimate" | "notCovered";

export type CountryOnMap = {
    readonly country: CountryCode;
    readonly status: CountryCoverageStatus;
    /** Sources of the map's type that Aura Historia monitors in the country. */
    readonly monitored: number;
    /**
     * The estimated eligible sources of the map's type, when the country has an estimate above 0;
     * an estimate of 0 says nothing to compare with, so it counts as no estimate.
     */
    readonly estimated?: number;
    /** `monitored ÷ estimated`, capped at 1; only for `covered`. */
    readonly share?: number;
};

export type CoverageMapModel = {
    readonly type: CoverageMapType;
    /**
     * Monitored sources of the type in all, including those whose location gives no country;
     * 0 means the type is not indexed anywhere yet.
     */
    readonly monitored: number;
    /** Monitored sources of the type located in a country, which the map can show. */
    readonly monitoredInCountries: number;
    /** Countries with at least one monitored source of the type. */
    readonly coveredCountries: number;
    /** Countries with at least one monitored dealer, which the auction-house note names. */
    readonly dealerCountries: number;
    /** The country the panel shows first: most sources of the type, else most dealers. */
    readonly defaultCountry?: CountryCode;
    readonly countries: ReadonlyMap<CountryCode, CountryOnMap>;
};

function countryOnMap(
    country: CountryCode,
    monitored: number,
    estimated: number | undefined,
): CountryOnMap {
    const base = { country, monitored, ...(estimated && { estimated }) };
    if (monitored === 0) return { ...base, status: "notCovered" };
    const share = coverageShare(monitored, estimated);
    return share === undefined
        ? { ...base, status: "noEstimate" }
        : { ...base, status: "covered", share };
}

/** The country with the most sources of `type`, the lower code on a tie; none without sources. */
function leadingCountry(
    coverage: ListingSourceCoverage,
    type: ListingSourceType,
): CountryCode | undefined {
    let leading: { country: CountryCode; count: number } | undefined;
    for (const { country, sources } of coverage.byCountry) {
        const count = sources.byType[type];
        if (count > 0 && (!leading || count > leading.count)) leading = { country, count };
    }
    return leading?.country;
}

/** What the map draws for `type`, from one coverage snapshot. */
export function buildCoverageMapModel(
    coverage: ListingSourceCoverage,
    type: CoverageMapType,
): CoverageMapModel {
    const countries = new Map<CountryCode, CountryOnMap>();
    let monitoredInCountries = 0;
    let coveredCountries = 0;
    let dealerCountries = 0;
    for (const { country, sources, estimate } of coverage.byCountry) {
        const entry = countryOnMap(country, sources.byType[type], estimate?.byType[type]);
        countries.set(country, entry);
        monitoredInCountries += entry.monitored;
        if (entry.monitored > 0) coveredCountries++;
        if (sources.byType.DEALER > 0) dealerCountries++;
    }
    const defaultCountry = leadingCountry(coverage, type) ?? leadingCountry(coverage, "DEALER");
    return {
        type,
        monitored: coverage.total.byType[type],
        monitoredInCountries,
        coveredCountries,
        dealerCountries,
        ...(defaultCountry && { defaultCountry }),
        countries,
    };
}

/** A country as the map draws it; one the snapshot does not list has nothing monitored. */
export function getCountryOnMap(model: CoverageMapModel, country: CountryCode): CountryOnMap {
    return model.countries.get(country) ?? { country, status: "notCovered", monitored: 0 };
}

/**
 * What the panel says about a country:
 * - `covered`: its monitored sources, the estimate if any, the share bar and a link to its page;
 * - `notCovered`: nothing listed there yet, the estimate if any, and "Suggest a …";
 * - `typeNotCovered`: Aura Historia indexes no source of the type anywhere yet (auction houses
 *   today), so the panel says that instead of inviting a suggestion for one country.
 */
export type CoveragePanelState =
    | ({ readonly kind: "covered" } & CountryOnMap)
    | ({ readonly kind: "notCovered" } & CountryOnMap)
    | { readonly kind: "typeNotCovered"; readonly country: CountryCode };

export function getCoveragePanelState(
    model: CoverageMapModel,
    country: CountryCode,
): CoveragePanelState {
    if (model.monitored === 0) return { kind: "typeNotCovered", country };
    const entry = getCountryOnMap(model, country);
    return { kind: entry.monitored > 0 ? "covered" : "notCovered", ...entry };
}
