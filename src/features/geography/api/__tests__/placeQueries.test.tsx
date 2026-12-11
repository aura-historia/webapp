import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    countryPlacesQueryOptions,
    placeQueryKeys,
    subdivisionPlacesQueryOptions,
    useCountryPlaces,
    useSubdivisionPlaces,
} from "../placeQueries.ts";

const DE = "DE" as CountryCode;

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe("place queries", () => {
    it("list every country with its name and slug in the language", async () => {
        const countries = await queryClient.fetchQuery(countryPlacesQueryOptions("de"));

        expect(countries).toHaveLength(249);
        expect(countries.find((place) => place.code === "DE")).toEqual({
            code: "DE",
            name: "Deutschland",
            slug: "deutschland",
        });
    });

    it("list the subdivisions of one country with their names and slugs", async () => {
        const subdivisions = await queryClient.fetchQuery(subdivisionPlacesQueryOptions("en", DE));

        expect(subdivisions).toHaveLength(16);
        expect(subdivisions.every((place) => place.code.startsWith("DE-"))).toBe(true);
        expect(subdivisions.find((place) => place.code === "DE-BY")).toEqual({
            code: "DE-BY",
            name: "Bavaria",
            slug: "bavaria",
        });
    });

    it("name the subdivision a nested subdivision lies in", async () => {
        const subdivisions = await queryClient.fetchQuery(
            subdivisionPlacesQueryOptions("fr", "FR" as CountryCode),
        );

        expect(subdivisions.find((place) => place.code === "FR-75C")).toEqual({
            code: "FR-75C",
            name: "Paris",
            slug: "paris",
            parent: "FR-IDF",
        });
        expect(subdivisions.find((place) => place.code === "FR-IDF")?.parent).toBeUndefined();
    });

    it("key by the language whose tables serve the page", () => {
        expect(placeQueryKeys.countries("de-AT")).toEqual(placeQueryKeys.countries("de"));
        expect(placeQueryKeys.subdivisions("pt", DE)).toEqual([
            "places",
            "en",
            "subdivisions",
            "DE",
        ]);
    });

    it("serve components what a loader prefetched, as plain data", async () => {
        const loaded = await queryClient.ensureQueryData(countryPlacesQueryOptions("fr"));
        const { result } = renderHook(() => useCountryPlaces("fr"), { wrapper });

        expect(result.current.data).toBe(loaded);
        expect(JSON.parse(JSON.stringify(loaded))).toEqual(loaded);
    });

    it("load no subdivisions until a country is known", async () => {
        const { result, rerender } = renderHook(
            ({ country }: { country?: CountryCode }) => useSubdivisionPlaces("it", country),
            { wrapper, initialProps: {} },
        );
        expect(result.current.fetchStatus).toBe("idle");

        rerender({ country: DE });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data?.find((place) => place.code === "DE-BY")?.slug).toBe("baviera");
    });
});
