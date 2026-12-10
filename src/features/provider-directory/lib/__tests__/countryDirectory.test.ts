import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { Place } from "@/features/geography/api/placeQueries.ts";
import { buildCoverageMapModel } from "@/features/provider-directory/lib/coverageMapModel.ts";
import { buildCountryDirectory, compareNames, dealerCountryOptions } from "../countryDirectory.ts";
import { coverageFixture, SAMPLE_COVERAGE } from "./coverageFixture.ts";

const NAMES: Record<string, string> = {
    CH: "Schweiz",
    DE: "Deutschland",
    FR: "Frankreich",
    JP: "Japan",
    PL: "Polen",
    US: "Vereinigte Staaten",
    AT: "Österreich",
    BE: "Belgien",
};

const places = new Map<CountryCode, Place<CountryCode>>(
    Object.entries(NAMES).map(([code, name]) => [
        code as CountryCode,
        { code: code as CountryCode, name, slug: name.toLowerCase() },
    ]),
);

describe("buildCountryDirectory", () => {
    it("lists the countries with sources of the type, most first, with their status", () => {
        const rows = buildCountryDirectory(
            buildCoverageMapModel(SAMPLE_COVERAGE, "DEALER"),
            places,
        );

        expect(rows.map((row) => [row.place.name, row.monitored, row.status])).toEqual([
            ["Frankreich", 204, "covered"],
            ["Deutschland", 200, "covered"],
            ["Schweiz", 56, "covered"],
            ["Japan", 47, "noEstimate"],
            ["Vereinigte Staaten", 1, "covered"],
        ]);
        expect(rows[1]).toMatchObject({ estimated: 1000, share: 0.2 });
    });

    it("orders a tie by name, accents folded", () => {
        const coverage = coverageFixture([
            { country: "BE", sources: { DEALER: 3 } },
            { country: "AT", sources: { DEALER: 3 } },
            { country: "CH", sources: { DEALER: 3 } },
        ]);
        const rows = buildCountryDirectory(buildCoverageMapModel(coverage, "DEALER"), places);
        expect(rows.map((row) => row.place.name)).toEqual(["Belgien", "Österreich", "Schweiz"]);
    });

    it("is empty for a type without sources and leaves out countries it cannot name", () => {
        expect(
            buildCountryDirectory(buildCoverageMapModel(SAMPLE_COVERAGE, "AUCTION_HOUSE"), places),
        ).toEqual([]);
        expect(
            buildCountryDirectory(buildCoverageMapModel(SAMPLE_COVERAGE, "DEALER"), new Map()),
        ).toEqual([]);
    });
});

describe("dealerCountryOptions", () => {
    it("offers the countries with dealers alphabetically", () => {
        expect(
            dealerCountryOptions(SAMPLE_COVERAGE, places, undefined).map((place) => place.code),
        ).toEqual(["DE", "FR", "JP", "CH", "US"]);
    });

    it("keeps a selected country without dealers, and works without coverage", () => {
        expect(
            dealerCountryOptions(undefined, places, "PL" as CountryCode).map((place) => place.name),
        ).toEqual(["Polen"]);
    });
});

describe("compareNames", () => {
    it("orders folded names and falls back to code points", () => {
        expect(["Zypern", "Ägypten", "Albanien"].sort(compareNames)).toEqual([
            "Ägypten",
            "Albanien",
            "Zypern",
        ]);
        expect(compareNames("a", "a")).toBe(0);
    });
});
