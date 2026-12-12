import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    countryPlacesQueryOptions,
    subdivisionPlacesQueryOptions,
} from "@/features/geography/api/placeQueries.ts";
import {
    MAX_PLACE_SEGMENTS,
    resolveCountrySlug,
    resolveRegionSlugs,
} from "@/features/provider-directory/lib/placeDirectory.ts";
import { shopPlacesQueryOptions } from "../shopPlaceQueries.ts";

function places(language: string, country: string, subdivision?: string) {
    return new QueryClient().fetchQuery(
        shopPlacesQueryOptions(language, {
            country: country as CountryCode,
            ...(subdivision && { subdivision: subdivision as SubdivisionCode }),
            roles: [],
        }),
    );
}

describe("shopPlacesQueryOptions", () => {
    it("names the country and region in the page language with their place paths", async () => {
        expect(await places("de", "DE", "DE-BY")).toEqual({
            country: { name: "Deutschland", segments: ["deutschland"] },
            region: { name: "Bayern", segments: ["deutschland", "bayern"] },
        });
    });

    it("names the country alone without a subdivision", async () => {
        expect(await places("en", "CH")).toEqual({
            country: { name: "Switzerland", segments: ["switzerland"] },
        });
    });

    it("builds a nested region's path that the place route resolves", async () => {
        const result = await places("en", "FR", "FR-75C");
        expect(result?.region?.segments).toEqual(["france", "ile-de-france", "paris"]);

        // The place route (`/providers/in/$`) must find the same place from these slugs.
        const client = new QueryClient();
        const countries = await client.fetchQuery(countryPlacesQueryOptions("en"));
        const [countrySlug, ...regionSlugs] = result?.region?.segments ?? [];
        const country = resolveCountrySlug(countrySlug, countries);
        expect(country?.code).toBe("FR");
        const subdivisions = await client.fetchQuery(
            subdivisionPlacesQueryOptions("en", "FR" as CountryCode),
        );
        expect(resolveRegionSlugs(regionSlugs, subdivisions)?.at(-1)?.code).toBe("FR-75C");
    });

    it("keys the cache by language and place only", () => {
        const location = {
            country: "DE" as CountryCode,
            subdivision: "DE-BY" as SubdivisionCode,
            roles: ["WAREHOUSE" as const],
        };
        expect(shopPlacesQueryOptions("de-DE", location).queryKey).toEqual(
            shopPlacesQueryOptions("de", { ...location, roles: [] }).queryKey,
        );
    });

    it.each(["FR", "GB", "ES"])(
        "links every subdivision of %s to a path the place route resolves",
        async (code) => {
            const client = new QueryClient();
            const country = code as CountryCode;
            const subdivisions = await client.fetchQuery(
                subdivisionPlacesQueryOptions("en", country),
            );
            for (const subdivision of subdivisions) {
                const result = await client.fetchQuery(
                    shopPlacesQueryOptions("en", {
                        country,
                        subdivision: subdivision.code,
                        roles: [],
                    }),
                );
                const segments = result?.region?.segments ?? [];
                expect(segments.length).toBeLessThanOrEqual(MAX_PLACE_SEGMENTS);
                expect(resolveRegionSlugs(segments.slice(1), subdivisions)?.at(-1)?.code).toBe(
                    subdivision.code,
                );
            }
        },
    );
});
