import { describe, expect, it } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import { makePublicListingSource } from "@/test/fixtures.ts";
import {
    applyDirectorySearchChange,
    isNarrowedDirectory,
    PROVIDER_DIRECTORY_QUERY_MAX_LENGTH,
    providerDirectoryFilters,
    regionCodesOf,
    validateProviderDirectorySearch,
    validateProviderPlaceSearch,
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

    it("never cuts a character in half, so the name can still be encoded", () => {
        const { q = "" } = validateProviderDirectorySearch({
            q: `${"a".repeat(PROVIDER_DIRECTORY_QUERY_MAX_LENGTH - 1)}🏺🏺`,
        });
        expect(Array.from(q)).toHaveLength(PROVIDER_DIRECTORY_QUERY_MAX_LENGTH);
        expect(q.endsWith("🏺")).toBe(true);
        expect(() => encodeURIComponent(q)).not.toThrow();
    });
});

describe("applyDirectorySearchChange", () => {
    it("starts the list again from its first dealer on a new name or country", () => {
        expect(
            applyDirectorySearchChange({ q: "Antik", country: DE, after: "abc" }, { q: "Galerie" }),
        ).toEqual({ q: "Galerie", country: DE });
    });

    it("drops a name or country that is cleared", () => {
        expect(
            applyDirectorySearchChange({ q: "Antik", country: DE }, { country: undefined }),
        ).toEqual({ q: "Antik" });
        expect(applyDirectorySearchChange({ q: "Antik" }, { q: undefined })).toEqual({});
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

describe("place pages", () => {
    it("keep the name and the continuation, never a country, which the path fixes", () => {
        expect(
            validateProviderPlaceSearch({
                q: " Antik ",
                country: "FR",
                after: "abc_-1=",
                page: "2",
            }),
        ).toEqual({ q: "Antik", after: "abc_-1=" });
    });

    it("fix the list to the page's country and region", () => {
        expect(
            providerDirectoryFilters(
                { q: "Antik", country: "FR" as CountryCode },
                { country: "DE" as CountryCode, subdivision: "DE-BY" as SubdivisionCode },
            ),
        ).toEqual({ types: ["DEALER"], country: "DE", subdivision: "DE-BY", query: "Antik" });
    });
});
