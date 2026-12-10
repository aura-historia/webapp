import type {
    ListingSourceCountsByTypeData,
    PublicListingSourceCountryCoverageData,
    PublicListingSourceCoverageData,
} from "@/client";
import { describe, expect, it } from "vitest";
import {
    countDealerCountries,
    estimatedCoverageShare,
    InvalidListingSourceCoverageError,
    mapToListingSourceCoverage,
} from "../ListingSourceCoverage.ts";

function counts(
    dealers: number,
    auctionHouses = 0,
    marketplaces = 0,
    auctionPlatforms = 0,
): ListingSourceCountsByTypeData {
    return { dealers, auctionHouses, marketplaces, auctionPlatforms };
}

function germany(
    overrides: Partial<PublicListingSourceCountryCoverageData> = {},
): PublicListingSourceCountryCoverageData {
    return {
        country: "DE",
        sources: counts(5, 2),
        withoutSubdivision: counts(1),
        bySubdivision: [
            { subdivision: "DE-BE", sources: counts(1, 2) },
            { subdivision: "DE-BY", sources: counts(3) },
        ],
        ...overrides,
    };
}

function coverage(
    overrides: Partial<PublicListingSourceCoverageData> = {},
): PublicListingSourceCoverageData {
    return {
        asOf: "2026-12-08T12:00:00.123456Z",
        total: counts(9, 2, 1),
        withoutCountry: counts(2, 0, 1),
        byCountry: [
            germany(),
            {
                country: "GB",
                sources: counts(2),
                withoutSubdivision: counts(2),
                bySubdivision: [],
                estimatedEligible: { dealers: 1500, auctionHouses: 0 },
                estimatedAt: "2026-12-01T09:00:00Z",
            },
            {
                country: "IT",
                sources: counts(0),
                withoutSubdivision: counts(0),
                bySubdivision: [],
                estimatedEligible: { dealers: 900 },
                estimatedAt: "2026-12-02T09:00:00Z",
            },
        ],
        ...overrides,
    };
}

describe("mapToListingSourceCoverage", () => {
    it("maps the snapshot by type, country and subdivision", () => {
        const mapped = mapToListingSourceCoverage(coverage());

        expect(mapped.asOf.toISOString()).toBe("2026-12-08T12:00:00.123Z");
        expect(mapped.total).toEqual({
            total: 12,
            byType: { DEALER: 9, AUCTION_HOUSE: 2, MARKETPLACE: 1, AUCTION_PLATFORM: 0 },
        });
        expect(mapped.withoutCountry.total).toBe(3);
        expect(mapped.byCountry.map((country) => country.country)).toEqual(["DE", "GB", "IT"]);

        const [de, gb, it] = mapped.byCountry;
        expect(de.sources.total).toBe(7);
        expect(de.withoutSubdivision.byType.DEALER).toBe(1);
        expect(de.bySubdivision).toEqual([
            {
                subdivision: "DE-BE",
                sources: {
                    total: 3,
                    byType: { DEALER: 1, AUCTION_HOUSE: 2, MARKETPLACE: 0, AUCTION_PLATFORM: 0 },
                },
            },
            {
                subdivision: "DE-BY",
                sources: {
                    total: 3,
                    byType: { DEALER: 3, AUCTION_HOUSE: 0, MARKETPLACE: 0, AUCTION_PLATFORM: 0 },
                },
            },
        ]);
        expect(de.estimate).toBeUndefined();
        expect(gb.estimate).toEqual({
            byType: { DEALER: 1500, AUCTION_HOUSE: 0 },
            estimatedAt: new Date("2026-12-01T09:00:00Z"),
        });
        expect(it.sources.total).toBe(0);
        expect(it.estimate?.byType).toEqual({ DEALER: 900 });
    });

    it("accepts a snapshot without any source", () => {
        const mapped = mapToListingSourceCoverage({
            asOf: "2026-12-08T12:00:00Z",
            total: counts(0),
            withoutCountry: counts(0),
            byCountry: [],
        });

        expect(mapped.total.total).toBe(0);
        expect(mapped.byCountry).toEqual([]);
    });

    it.each<[string, PublicListingSourceCoverageData]>([
        ["an unreadable time", coverage({ asOf: "yesterday" })],
        ["a negative count", coverage({ withoutCountry: counts(-1, 0, 1) })],
        ["a fractional count", coverage({ withoutCountry: counts(2.5, 0, 1) })],
        [
            "a missing count",
            coverage({
                withoutCountry: { dealers: 2, auctionHouses: 0, marketplaces: 1 } as never,
            }),
        ],
        ["a missing part", coverage({ withoutCountry: undefined as never })],
        ["countries that do not add up to the total", coverage({ total: counts(10, 2, 1) })],
        [
            "subdivisions that do not add up to their country",
            coverage({
                byCountry: [
                    germany({ withoutSubdivision: counts(2) }),
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
        ["countries out of order", coverage({ byCountry: [...coverage().byCountry].reverse() })],
        [
            "a repeated subdivision",
            coverage({
                byCountry: [
                    germany({
                        bySubdivision: [
                            { subdivision: "DE-BY", sources: counts(3) },
                            { subdivision: "DE-BY", sources: counts(1, 2) },
                        ],
                    }),
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
        [
            "an unknown country",
            coverage({
                byCountry: [
                    { ...coverage().byCountry[0], country: "XX" },
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
        [
            "a subdivision of another country",
            coverage({
                byCountry: [
                    germany({
                        bySubdivision: [
                            { subdivision: "AT-9", sources: counts(1, 2) },
                            { subdivision: "DE-BY", sources: counts(3) },
                        ],
                    }),
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
        [
            "an estimate without its time",
            coverage({
                byCountry: [
                    germany({ estimatedEligible: { dealers: 10 } }),
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
        [
            "an estimate time without an estimate",
            coverage({
                byCountry: [
                    germany({ estimatedAt: "2026-12-01T09:00:00Z" }),
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
        [
            "an estimate without an estimated type",
            coverage({
                byCountry: [
                    germany({ estimatedEligible: {}, estimatedAt: "2026-12-01T09:00:00Z" }),
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
        [
            "an estimate above the contract's maximum",
            coverage({
                byCountry: [
                    germany({
                        estimatedEligible: { dealers: 1_000_001 },
                        estimatedAt: "2026-12-01T09:00:00Z",
                    }),
                    ...coverage().byCountry.slice(1),
                ],
            }),
        ],
    ])("rejects %s", (_reason, data) => {
        expect(() => mapToListingSourceCoverage(data)).toThrow(InvalidListingSourceCoverageError);
    });
});

describe("countDealerCountries", () => {
    it("counts only countries with a monitored dealer", () => {
        // DE and GB have dealers; IT has only an estimate; FR only auction houses.
        const snapshot = coverage({
            total: counts(9, 3, 1),
            byCountry: [
                germany(),
                {
                    country: "FR",
                    sources: counts(0, 1),
                    withoutSubdivision: counts(0, 1),
                    bySubdivision: [],
                },
                ...coverage().byCountry.slice(1),
            ],
        });

        expect(countDealerCountries(mapToListingSourceCoverage(snapshot))).toBe(2);
    });
});

describe("estimatedCoverageShare", () => {
    it("divides the monitored sources by the estimate, past 1 when the estimate was low", () => {
        expect(estimatedCoverageShare(150, 1500)).toBe(0.1);
        expect(estimatedCoverageShare(30, 20)).toBe(1.5);
    });

    it("has no share without an estimate or with an estimate of 0", () => {
        expect(estimatedCoverageShare(3, undefined)).toBeUndefined();
        expect(estimatedCoverageShare(3, 0)).toBeUndefined();
    });
});
