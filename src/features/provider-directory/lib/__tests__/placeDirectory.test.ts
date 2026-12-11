import { QueryClient } from "@tanstack/react-query";
import { beforeAll, describe, expect, it } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    CountryCoverage,
    ListingSourceCoverage,
    ListingSourceTypeCounts,
} from "@/data/internal/shop/ListingSourceCoverage.ts";
import {
    countryPlacesQueryOptions,
    type Place,
    type SubdivisionPlace,
    subdivisionPlacesQueryOptions,
} from "@/features/geography/api/placeQueries.ts";
import {
    buildPlaceDirectory,
    OTHER_COUNTRY_CHIPS,
    type PlaceTrail,
    parsePlaceSegments,
    placeAncestors,
    placeLabel,
    placeSegments,
    resolveCountrySlug,
    resolveRegionSlugs,
    subdivisionDealerCounts,
} from "@/features/provider-directory/lib/placeDirectory.ts";

function dealers(count: number): ListingSourceTypeCounts {
    return {
        total: count,
        byType: { DEALER: count, AUCTION_HOUSE: 0, MARKETPLACE: 0, AUCTION_PLATFORM: 0 },
    };
}

function countryCoverage(
    country: string,
    bySubdivision: Record<string, number>,
    withoutSubdivision = 0,
    estimate?: number,
): CountryCoverage {
    const inSubdivisions = Object.values(bySubdivision).reduce((sum, value) => sum + value, 0);
    return {
        country: country as CountryCode,
        sources: dealers(inSubdivisions + withoutSubdivision),
        withoutSubdivision: dealers(withoutSubdivision),
        bySubdivision: Object.entries(bySubdivision).map(([subdivision, count]) => ({
            subdivision: subdivision as SubdivisionCode,
            sources: dealers(count),
        })),
        ...(estimate !== undefined && {
            estimate: { byType: { DEALER: estimate }, estimatedAt: new Date("2026-12-01") },
        }),
    };
}

function coverage(...countries: CountryCoverage[]): ListingSourceCoverage {
    const total = countries.reduce((sum, entry) => sum + entry.sources.total, 0);
    return {
        asOf: new Date("2026-12-08T12:00:00Z"),
        total: dealers(total),
        withoutCountry: dealers(0),
        byCountry: countries,
    };
}

let countries: readonly Place<CountryCode>[];
let french: readonly SubdivisionPlace[];
let german: readonly SubdivisionPlace[];

beforeAll(async () => {
    const queryClient = new QueryClient();
    countries = await queryClient.fetchQuery(countryPlacesQueryOptions("en"));
    french = await queryClient.fetchQuery(subdivisionPlacesQueryOptions("en", "FR" as CountryCode));
    german = await queryClient.fetchQuery(subdivisionPlacesQueryOptions("en", "DE" as CountryCode));
});

function trailOf(country: string, ...regions: string[]): PlaceTrail {
    const subdivisions = country === "FR" ? french : german;
    return {
        country: countries.find((place) => place.code === country) as Place<CountryCode>,
        regions: regions.map(
            (code) => subdivisions.find((place) => place.code === code) as SubdivisionPlace,
        ),
    };
}

describe("parsePlaceSegments", () => {
    it("splits a place path into its slugs", () => {
        expect(parsePlaceSegments("germany")).toEqual(["germany"]);
        expect(parsePlaceSegments("france/ile-de-france/paris")).toEqual([
            "france",
            "ile-de-france",
            "paris",
        ]);
    });

    it("refuses empty segments, an empty path and paths deeper than any place", () => {
        expect(parsePlaceSegments(undefined)).toBeUndefined();
        expect(parsePlaceSegments("")).toBeUndefined();
        expect(parsePlaceSegments("germany/")).toBeUndefined();
        expect(parsePlaceSegments("germany//bavaria")).toBeUndefined();
        expect(parsePlaceSegments("a/b/c/d/e")).toBeUndefined();
    });
});

describe("slug resolution", () => {
    it("resolves a country by its exact slug in the page language", () => {
        expect(resolveCountrySlug("germany", countries)?.code).toBe("DE");
        expect(resolveCountrySlug("deutschland", countries)).toBeUndefined();
        expect(resolveCountrySlug("Germany", countries)).toBeUndefined();
        expect(resolveCountrySlug("atlantis", countries)).toBeUndefined();
    });

    it("resolves regions level by level, each inside the one before", () => {
        expect(resolveRegionSlugs([], french)).toEqual([]);
        expect(resolveRegionSlugs(["ile-de-france"], french)?.map((r) => r.code)).toEqual([
            "FR-IDF",
        ]);
        expect(
            resolveRegionSlugs(["ile-de-france", "paris"], french)?.map((region) => region.code),
        ).toEqual(["FR-IDF", "FR-75C"]);
    });

    it("refuses an unknown slug, another country's region and a place at the wrong level", () => {
        expect(resolveRegionSlugs(["atlantis"], french)).toBeUndefined();
        expect(resolveRegionSlugs(["bavaria"], french)).toBeUndefined();
        // Paris lies in Île-de-France: it has one URL, below it.
        expect(resolveRegionSlugs(["paris"], french)).toBeUndefined();
        expect(resolveRegionSlugs(["brittany", "paris"], french)).toBeUndefined();
    });
});

describe("place naming", () => {
    it("names the place in context and its path", () => {
        const paris = trailOf("FR", "FR-IDF", "FR-75C");

        expect(placeLabel(paris)).toBe("Paris, Île-de-France, France");
        expect(placeLabel(trailOf("DE"))).toBe("Germany");
        expect(placeSegments(paris)).toEqual(["france", "ile-de-france", "paris"]);
        expect(placeAncestors(paris).map(({ name, segments }) => ({ name, segments }))).toEqual([
            { name: "France", segments: ["france"] },
            { name: "Île-de-France", segments: ["france", "ile-de-france"] },
        ]);
        expect(placeAncestors(trailOf("DE"))).toEqual([]);
    });
});

describe("subdivisionDealerCounts", () => {
    it("adds a nested region's dealers to the regions it lies in", () => {
        const counts = subdivisionDealerCounts(
            countryCoverage("FR", { "FR-IDF": 316, "FR-75C": 7, "FR-BRE": 45 }),
            french,
        );

        expect(counts.get("FR-IDF" as SubdivisionCode)).toEqual({ own: 316, total: 323 });
        expect(counts.get("FR-75C" as SubdivisionCode)).toEqual({ own: 7, total: 7 });
        expect(counts.get("FR-BRE" as SubdivisionCode)).toEqual({ own: 45, total: 45 });
    });
});

describe("three levels of regions", () => {
    it("resolves and counts a department in a collectivity in a region", () => {
        const regions = resolveRegionSlugs(["grand-est", "alsace", "bas-rhin"], french);
        expect(regions?.map((region) => region.code)).toEqual(["FR-GES", "FR-6AE", "FR-67"]);

        const counts = subdivisionDealerCounts(
            countryCoverage("FR", { "FR-GES": 40, "FR-67": 9, "FR-68": 2 }),
            french,
        );
        expect(counts.get("FR-GES" as SubdivisionCode)).toEqual({ own: 40, total: 51 });
        expect(counts.get("FR-6AE" as SubdivisionCode)).toEqual({ own: 0, total: 11 });
        expect(counts.get("FR-67" as SubdivisionCode)).toEqual({ own: 9, total: 9 });
    });
});

describe("buildPlaceDirectory", () => {
    const snapshot = coverage(
        countryCoverage("DE", { "DE-BY": 136, "DE-BE": 86, "DE-HB": 16 }, 2, 1035),
        countryCoverage("FR", { "FR-IDF": 316, "FR-75C": 7, "FR-BRE": 45 }, 20, 1060),
        countryCoverage("JP", {}, 47),
        countryCoverage("IT", {}, 0, 595),
    );

    it("gives a country its figures, its regions most first and its unlocated dealers", () => {
        const directory = buildPlaceDirectory(snapshot, trailOf("DE"), german, countries);

        expect(directory.dealers).toBe(240);
        expect(directory.listed).toBe(240);
        expect(directory.estimated).toBe(1035);
        expect(directory.estimatedAt).toEqual(new Date("2026-12-01"));
        expect(directory.share).toBeCloseTo(240 / 1035);
        expect(directory.withoutRegion).toBe(2);
        expect(directory.subPlaces).toEqual([
            { code: "DE-BY", name: "Bavaria", segments: ["germany", "bavaria"], dealers: 136 },
            { code: "DE-BE", name: "Berlin", segments: ["germany", "berlin"], dealers: 86 },
            { code: "DE-HB", name: "Bremen", segments: ["germany", "bremen"], dealers: 16 },
        ]);
        expect(directory.others.map((place) => [place.name, place.dealers])).toEqual([
            ["France", 388],
            ["Japan", 47],
        ]);
    });

    it("counts nested regions into their region and lists only the top level on a country", () => {
        const directory = buildPlaceDirectory(snapshot, trailOf("FR"), french, countries);

        expect(directory.subPlaces.map((place) => [place.code, place.dealers])).toEqual([
            ["FR-IDF", 323],
            ["FR-BRE", 45],
        ]);
    });

    it("gives a region its nested places, its own list and its sibling regions", () => {
        const directory = buildPlaceDirectory(snapshot, trailOf("FR", "FR-IDF"), french, countries);

        expect(directory.dealers).toBe(323);
        expect(directory.listed).toBe(316);
        expect(directory.estimated).toBeUndefined();
        expect(directory.estimatedAt).toBeUndefined();
        expect(directory.share).toBeUndefined();
        expect(directory.withoutRegion).toBe(0);
        expect(directory.subPlaces).toEqual([
            {
                code: "FR-75C",
                name: "Paris",
                segments: ["france", "ile-de-france", "paris"],
                dealers: 7,
            },
        ]);
        expect(directory.others).toEqual([
            { code: "FR-BRE", name: "Brittany", segments: ["france", "brittany"], dealers: 45 },
        ]);
    });

    it("gives a nested region the other places of its region as siblings", () => {
        const directory = buildPlaceDirectory(
            snapshot,
            trailOf("FR", "FR-IDF", "FR-75C"),
            french,
            countries,
        );

        expect(directory.dealers).toBe(7);
        expect(directory.listed).toBe(7);
        expect(directory.subPlaces).toEqual([]);
        expect(directory.others).toEqual([]);
    });

    it("goes straight to the dealers of a country without region data", () => {
        const japan: PlaceTrail = {
            country: countries.find((place) => place.code === "JP") as Place<CountryCode>,
            regions: [],
        };
        const directory = buildPlaceDirectory(snapshot, japan, [], countries);

        expect(directory.dealers).toBe(47);
        expect(directory.subPlaces).toEqual([]);
        expect(directory.withoutRegion).toBe(47);
        expect(directory.estimated).toBeUndefined();
    });

    it("finds no dealers in a place without any, estimated or not", () => {
        expect(buildPlaceDirectory(snapshot, trailOf("DE", "DE-NW"), german, countries)).toEqual({
            dealers: 0,
            listed: 0,
            subPlaces: [],
            withoutRegion: 0,
            others: [
                expect.objectContaining({ code: "DE-BY" }),
                expect.objectContaining({ code: "DE-BE" }),
                expect.objectContaining({ code: "DE-HB" }),
            ],
        });
        const italy: PlaceTrail = {
            country: countries.find((place) => place.code === "IT") as Place<CountryCode>,
            regions: [],
        };
        const directory = buildPlaceDirectory(snapshot, italy, [], countries);
        expect(directory.dealers).toBe(0);
        expect(directory.estimated).toBe(595);
        expect(directory.share).toBeUndefined();
    });

    it("links at most a few other countries, most dealers first", () => {
        const many = coverage(
            ...["AT", "BE", "CH", "DE", "DK", "ES", "FR", "GB", "IT", "NL", "SE"].map(
                (code, index) => countryCoverage(code, {}, index + 1),
            ),
        );
        const directory = buildPlaceDirectory(many, trailOf("DE"), german, countries);

        expect(directory.others).toHaveLength(OTHER_COUNTRY_CHIPS);
        expect(directory.others[0].code).toBe("SE");
        expect(directory.others.map((place) => place.code)).not.toContain("DE");
    });
});
