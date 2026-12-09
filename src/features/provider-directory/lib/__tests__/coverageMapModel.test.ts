import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    buildCoverageMapModel,
    getCountryOnMap,
    getCoveragePanelState,
} from "@/features/provider-directory/lib/coverageMapModel.ts";
import {
    coverageFixture,
    SAMPLE_COVERAGE,
} from "@/features/provider-directory/lib/__tests__/coverageFixture.ts";

const code = (value: string) => value as CountryCode;

describe("buildCoverageMapModel", () => {
    const dealers = buildCoverageMapModel(SAMPLE_COVERAGE, "DEALER");

    it("counts the type's monitored sources and the countries that have them", () => {
        expect(dealers.monitored).toBe(508);
        expect(dealers.monitoredInCountries).toBe(508);
        expect(dealers.coveredCountries).toBe(5);
        expect(dealers.dealerCountries).toBe(5);
    });

    it("puts a country with an estimate on the scale, capped at 100%", () => {
        expect(getCountryOnMap(dealers, code("DE"))).toEqual({
            country: "DE",
            status: "covered",
            monitored: 200,
            estimated: 1000,
            share: 0.2,
        });
        expect(getCountryOnMap(dealers, code("CH"))).toMatchObject({ status: "covered", share: 1 });
    });

    it("marks a country with sources but no estimate as no estimate yet", () => {
        expect(getCountryOnMap(dealers, code("JP"))).toEqual({
            country: "JP",
            status: "noEstimate",
            monitored: 47,
        });
    });

    it("hatches a country with only an estimate, and one the snapshot does not list", () => {
        expect(getCountryOnMap(dealers, code("PL"))).toEqual({
            country: "PL",
            status: "notCovered",
            monitored: 0,
            estimated: 300,
        });
        expect(getCountryOnMap(dealers, code("PY"))).toEqual({
            country: "PY",
            status: "notCovered",
            monitored: 0,
        });
    });

    it("counts sources without a country in all but not on the map", () => {
        const model = buildCoverageMapModel(
            coverageFixture([{ country: "DE", sources: { DEALER: 3 } }], { DEALER: 2 }),
            "DEALER",
        );
        expect(model.monitored).toBe(5);
        expect(model.monitoredInCountries).toBe(3);
    });

    it("treats an estimate of 0 as no estimate", () => {
        const model = buildCoverageMapModel(
            coverageFixture([
                { country: "DE", sources: { DEALER: 5 }, estimate: { DEALER: 0 } },
                { country: "PL", estimate: { DEALER: 0 } },
            ]),
            "DEALER",
        );
        expect(getCountryOnMap(model, code("DE"))).toEqual({
            country: "DE",
            status: "noEstimate",
            monitored: 5,
        });
        expect(getCountryOnMap(model, code("PL"))).toEqual({
            country: "PL",
            status: "notCovered",
            monitored: 0,
        });
    });

    it("counts only the map's type", () => {
        expect(getCountryOnMap(dealers, code("FR")).monitored).toBe(204);
    });

    it("shows the country with most sources of the type first", () => {
        expect(dealers.defaultCountry).toBe("FR");
    });

    it("falls back to the country with most dealers when the type has no sources", () => {
        const auctionHouses = buildCoverageMapModel(SAMPLE_COVERAGE, "AUCTION_HOUSE");
        expect(auctionHouses.monitored).toBe(0);
        expect(auctionHouses.coveredCountries).toBe(0);
        expect(auctionHouses.defaultCountry).toBe("FR");
        expect(getCountryOnMap(auctionHouses, code("DE")).status).toBe("notCovered");
    });

    it("breaks a tie by the lower country code", () => {
        const model = buildCoverageMapModel(
            coverageFixture([
                { country: "IT", sources: { DEALER: 3 } },
                { country: "AT", sources: { DEALER: 3 } },
            ]),
            "DEALER",
        );
        expect(model.defaultCountry).toBe("AT");
    });

    it("has no first country without any source", () => {
        expect(buildCoverageMapModel(coverageFixture([]), "DEALER").defaultCountry).toBeUndefined();
    });
});

describe("getCoveragePanelState", () => {
    const dealers = buildCoverageMapModel(SAMPLE_COVERAGE, "DEALER");

    it("shows figures for a country with sources (state 01)", () => {
        expect(getCoveragePanelState(dealers, code("DE"))).toEqual({
            kind: "covered",
            country: "DE",
            status: "covered",
            monitored: 200,
            estimated: 1000,
            share: 0.2,
        });
        expect(getCoveragePanelState(dealers, code("JP"))).toMatchObject({
            kind: "covered",
            status: "noEstimate",
        });
    });

    it("invites a suggestion for a country without sources (state 02)", () => {
        expect(getCoveragePanelState(dealers, code("PY"))).toEqual({
            kind: "notCovered",
            country: "PY",
            status: "notCovered",
            monitored: 0,
        });
        expect(getCoveragePanelState(dealers, code("PL"))).toMatchObject({
            kind: "notCovered",
            estimated: 300,
        });
    });

    it("says the type is not covered yet when no country has it (state 03)", () => {
        const auctionHouses = buildCoverageMapModel(SAMPLE_COVERAGE, "AUCTION_HOUSE");
        expect(getCoveragePanelState(auctionHouses, code("DE"))).toEqual({
            kind: "typeNotCovered",
            country: "DE",
        });
    });

    it("treats auction houses like dealers once some are monitored", () => {
        const model = buildCoverageMapModel(
            coverageFixture([{ country: "GB", sources: { AUCTION_HOUSE: 4 } }]),
            "AUCTION_HOUSE",
        );
        expect(getCoveragePanelState(model, code("GB")).kind).toBe("covered");
        expect(getCoveragePanelState(model, code("DE")).kind).toBe("notCovered");
    });
});
