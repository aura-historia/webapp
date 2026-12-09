import { describe, expect, it } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import { makePublicListingSource } from "@/test/fixtures.ts";
import {
    isNarrowedDirectory,
    PROVIDER_DIRECTORY_QUERY_MAX_LENGTH,
    providerDirectoryFilters,
    regionCodesOf,
    validateProviderDirectorySearch,
} from "../providerDirectorySearch.ts";

const DE = "DE" as CountryCode;

describe("validateProviderDirectorySearch", () => {
    it("keeps a trimmed name, a known country code and a continuation", () => {
        expect(
            validateProviderDirectorySearch({
                q: "  Antik ",
                country: "DE",
                after: "eyJuIjoiQSJ9",
            }),
        ).toEqual({ q: "Antik", country: DE, after: "eyJuIjoiQSJ9" });
    });

    it("drops blank, unknown and malformed values instead of sending them to the API", () => {
        expect(
            validateProviderDirectorySearch({
                q: "   ",
                country: "de",
                after: "not a cursor!",
                page: 2,
            }),
        ).toEqual({});
        expect(validateProviderDirectorySearch({ country: "XX", q: 42 })).toEqual({});
    });

    it("cuts the name to the API's maximum length", () => {
        const { q } = validateProviderDirectorySearch({ q: "a".repeat(400) });
        expect(q).toHaveLength(PROVIDER_DIRECTORY_QUERY_MAX_LENGTH);
    });
});

describe("providerDirectoryFilters", () => {
    it("always lists dealers, narrowed by name and country", () => {
        expect(providerDirectoryFilters({})).toEqual({ types: ["DEALER"] });
        expect(providerDirectoryFilters({ q: "Antik", country: DE, after: "abc" })).toEqual({
            types: ["DEALER"],
            country: DE,
            query: "Antik",
        });
    });
});

describe("isNarrowedDirectory", () => {
    it("is false only for the plain directory", () => {
        expect(isNarrowedDirectory({})).toBe(false);
        expect(isNarrowedDirectory({ q: "Antik" })).toBe(true);
        expect(isNarrowedDirectory({ country: DE })).toBe(true);
        expect(isNarrowedDirectory({ after: "abc" })).toBe(true);
    });
});

describe("regionCodesOf", () => {
    it("lists the regions the sources are located in", () => {
        expect(
            regionCodesOf([
                makePublicListingSource({ subdivision: "DE-BY" as SubdivisionCode }),
                makePublicListingSource({ subdivision: undefined }),
            ]),
        ).toEqual(["DE-BY"]);
    });
});
