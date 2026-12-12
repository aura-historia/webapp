import { describe, expect, it } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { PublicListingSourceLocation } from "@/data/internal/shop/PublicListingSource.ts";
import type { Place, SubdivisionPlace } from "@/features/geography/api/placeQueries.ts";
import { resolveShopPlaces } from "../shopLocation.ts";

const COUNTRIES: Place<CountryCode>[] = [
    { code: "DE" as CountryCode, name: "Deutschland", slug: "deutschland" },
    { code: "FR" as CountryCode, name: "Frankreich", slug: "frankreich" },
];

const FRENCH: SubdivisionPlace[] = [
    { code: "FR-IDF" as SubdivisionCode, name: "Île-de-France", slug: "ile-de-france" },
    {
        code: "FR-75C" as SubdivisionCode,
        name: "Paris",
        slug: "paris",
        parent: "FR-IDF" as SubdivisionCode,
    },
];

function location(overrides: Partial<PublicListingSourceLocation>): PublicListingSourceLocation {
    return { country: "FR" as CountryCode, roles: [], ...overrides };
}

describe("resolveShopPlaces", () => {
    it("waits for the country's name", () => {
        expect(resolveShopPlaces(location({}), undefined, undefined)).toBeUndefined();
        expect(
            resolveShopPlaces(location({ country: "IT" as CountryCode }), COUNTRIES, []),
        ).toBeUndefined();
    });

    it("names the country alone without a subdivision", () => {
        expect(resolveShopPlaces(location({}), COUNTRIES, undefined)).toEqual({
            country: { name: "Frankreich", segments: ["frankreich"] },
        });
    });

    it("links a top-level region under its country", () => {
        expect(
            resolveShopPlaces(
                location({ subdivision: "FR-IDF" as SubdivisionCode }),
                COUNTRIES,
                FRENCH,
            ),
        ).toEqual({
            country: { name: "Frankreich", segments: ["frankreich"] },
            region: { name: "Île-de-France", segments: ["frankreich", "ile-de-france"] },
        });
    });

    it("links a nested region under every subdivision it lies in", () => {
        expect(
            resolveShopPlaces(
                location({ subdivision: "FR-75C" as SubdivisionCode }),
                COUNTRIES,
                FRENCH,
            )?.region,
        ).toEqual({ name: "Paris", segments: ["frankreich", "ile-de-france", "paris"] });
    });

    it("leaves the region out while its names load or when its chain is broken", () => {
        const paris = location({ subdivision: "FR-75C" as SubdivisionCode });
        expect(resolveShopPlaces(paris, COUNTRIES, undefined)?.region).toBeUndefined();
        expect(resolveShopPlaces(paris, COUNTRIES, [FRENCH[1]])?.region).toBeUndefined();
    });

    it("stops at a cycle in the parent table instead of looping", () => {
        const cyclic: SubdivisionPlace[] = [
            { ...FRENCH[0], parent: "FR-75C" as SubdivisionCode },
            FRENCH[1],
        ];
        expect(
            resolveShopPlaces(
                location({ subdivision: "FR-75C" as SubdivisionCode }),
                COUNTRIES,
                cyclic,
            )?.region,
        ).toBeUndefined();
    });
});
