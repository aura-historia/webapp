import { describe, expect, it } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    ListingShippingArea,
    ListingShippingCoverage,
    PersonalizedShippingDetail,
    ShippingDestination,
} from "@/data/internal/shipping/ListingShipping.ts";
import { destinationZoneIndex } from "@/lib/shipping/destinationZone.ts";

const release = "iso-codes-4.20.1" as never;
const country = (code: string): ListingShippingArea => ({
    kind: "COUNTRY",
    code: code as CountryCode,
    referenceRelease: release,
});
const subdivision = (code: string): ListingShippingArea => ({
    kind: "SUBDIVISION",
    code: code as SubdivisionCode,
    referenceRelease: release,
});

function coverage(...zones: [ListingShippingArea[], string[]][]): ListingShippingCoverage {
    return {
        referenceRelease: release,
        completeness: "COMPLETE",
        zones: zones.map(([areas, services]) => ({
            areas,
            services: services.map((code) => ({ code })),
        })),
    };
}

function personal(
    destination: Omit<ShippingDestination, "referenceRelease">,
    services: string[] = ["PARCEL"],
): PersonalizedShippingDetail {
    return {
        destination: { referenceRelease: release, ...destination },
        eligibility: "OFFERED",
        options: services.map((service) => ({ service, eligibility: "OFFERED" })),
    };
}

const DE = { country: "DE" as CountryCode };

describe("destinationZoneIndex", () => {
    it("finds the first zone that surely holds the destination", () => {
        const terms = coverage([[country("GB")], ["PARCEL"]], [[country("DE")], ["PARCEL"]]);
        expect(destinationZoneIndex(terms, personal(DE))).toBe(1);
    });

    it("matches a subdivision by code, and rules out one of another country", () => {
        const terms = coverage(
            [[subdivision("AT-9")], ["PARCEL"]],
            [[{ kind: "ANYWHERE" }], ["PARCEL"]],
        );
        expect(destinationZoneIndex(terms, personal(DE))).toBe(1);
        expect(
            destinationZoneIndex(
                terms,
                personal({ country: "AT" as CountryCode, subdivision: "AT-9" as SubdivisionCode }),
            ),
        ).toBe(0);
    });

    it.each<[string, ListingShippingArea]>([
        ["a domestic zone, whose origin is never disclosed", { kind: "DOMESTIC" }],
        [
            "a subdivision of the destination's country without its subdivision",
            subdivision("DE-BY"),
        ],
    ])("keeps the provider's order after %s", (_, area) => {
        const terms = coverage([[area], ["PARCEL"]], [[country("DE")], ["PARCEL"]]);
        expect(destinationZoneIndex(terms, personal(DE))).toBeUndefined();
    });

    it("keeps the provider's order when the backend's options are not that zone's services", () => {
        const terms = coverage([[country("DE")], ["PARCEL"]]);
        expect(destinationZoneIndex(terms, personal(DE, ["FREIGHT"]))).toBeUndefined();
    });

    it("needs an assessment with options", () => {
        const terms = coverage([[country("DE")], ["PARCEL"]]);
        expect(destinationZoneIndex(terms, undefined)).toBeUndefined();
        expect(destinationZoneIndex(terms, personal(DE, []))).toBeUndefined();
    });
});
