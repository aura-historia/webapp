import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingSourceType } from "@/data/internal/listing-source/ListingSourceType.ts";
import type {
    CountryCoverage,
    ListingSourceCoverage,
    ListingSourceTypeCounts,
} from "@/data/internal/shop/ListingSourceCoverage.ts";

type Counts = Partial<Record<ListingSourceType, number>>;

function typeCounts(counts: Counts): ListingSourceTypeCounts {
    const byType = {
        DEALER: counts.DEALER ?? 0,
        AUCTION_HOUSE: counts.AUCTION_HOUSE ?? 0,
        MARKETPLACE: counts.MARKETPLACE ?? 0,
        AUCTION_PLATFORM: counts.AUCTION_PLATFORM ?? 0,
    };
    return { total: Object.values(byType).reduce((sum, value) => sum + value, 0), byType };
}

export type FixtureCountry = {
    readonly country: string;
    readonly sources?: Counts;
    readonly estimate?: Counts;
};

/**
 * A coverage snapshot of the given countries, in code order, plus sources without a country,
 * with totals that add up.
 */
export function coverageFixture(
    countries: readonly FixtureCountry[],
    withoutCountry: Counts = {},
): ListingSourceCoverage {
    const byCountry: CountryCoverage[] = [...countries]
        .sort((a, b) => (a.country < b.country ? -1 : 1))
        .map(({ country, sources = {}, estimate }) => ({
            country: country as CountryCode,
            sources: typeCounts(sources),
            withoutSubdivision: typeCounts(sources),
            bySubdivision: [],
            ...(estimate && {
                estimate: { byType: estimate, estimatedAt: new Date("2026-12-01T09:00:00Z") },
            }),
        }));
    const total: Counts = { ...withoutCountry };
    for (const { sources = {} } of countries) {
        for (const [type, value] of Object.entries(sources) as [ListingSourceType, number][]) {
            total[type] = (total[type] ?? 0) + value;
        }
    }
    return {
        asOf: new Date("2026-12-08T12:00:00Z"),
        total: typeCounts(total),
        withoutCountry: typeCounts(withoutCountry),
        byCountry,
    };
}

/** The Redesign's sample: dealers in five countries, no auction houses anywhere. */
export const SAMPLE_COVERAGE = coverageFixture([
    { country: "DE", sources: { DEALER: 200 }, estimate: { DEALER: 1000 } },
    { country: "CH", sources: { DEALER: 56 }, estimate: { DEALER: 40 } },
    { country: "FR", sources: { DEALER: 204, MARKETPLACE: 3 }, estimate: { DEALER: 1100 } },
    { country: "JP", sources: { DEALER: 47 } },
    { country: "PL", estimate: { DEALER: 300 } },
    { country: "US", sources: { DEALER: 1 }, estimate: { DEALER: 1400 } },
]);
