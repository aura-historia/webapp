import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import {
    parseSearchShipping,
    serializeSearchShipping,
    toShippingMinorAmount,
    withoutShippingOffer,
    withoutShippingPickup,
} from "@/data/internal/search/SearchShipping.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";

const FR = "FR" as CountryCode;
const RELEASE = "iso-codes-4.20.1";

describe("toShippingMinorAmount", () => {
    it("converts exact boundaries in the currency's own minor units", () => {
        expect(toShippingMinorAmount(40, "EUR")).toBe(4000);
        expect(toShippingMinorAmount(12.5, "EUR")).toBe(1250);
        expect(toShippingMinorAmount(0.1 + 0.2, "EUR")).toBe(30);
        expect(toShippingMinorAmount(0, "EUR")).toBe(0);
        expect(toShippingMinorAmount(1500, "JPY")).toBe(1500);
    });

    it("rejects more decimals than the currency has, negatives and non-finite values", () => {
        expect(toShippingMinorAmount(12.345, "EUR")).toBeUndefined();
        expect(toShippingMinorAmount(10.5, "JPY")).toBeUndefined();
        expect(toShippingMinorAmount(-1, "EUR")).toBeUndefined();
        expect(toShippingMinorAmount(Number.POSITIVE_INFINITY, "EUR")).toBeUndefined();
    });
});

describe("parseSearchShipping", () => {
    it("reads nothing when no delivery parameter is set", () => {
        expect(parseSearchShipping({})).toBeUndefined();
        expect(parseSearchShipping({ pickup: false })).toBeUndefined();
    });

    it("reads a complete offer predicate with an explicit release", () => {
        expect(
            parseSearchShipping({
                shipTo: "FR",
                shipService: " standard ",
                shipMax: 40,
                shipCurrency: "GBP",
                shipCompare: "converted",
                pickup: true,
            }),
        ).toEqual({
            country: FR,
            referenceRelease: RELEASE,
            interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
            service: "standard",
            maximumPerItem: { amount: 4000, currency: "GBP" },
            collectionOffered: true,
        });
    });

    it("compares listed prices by default and finds free delivery with an explicit currency", () => {
        expect(parseSearchShipping({ shipTo: "FR", shipMax: "0", shipCurrency: "EUR" })).toEqual({
            country: FR,
            referenceRelease: RELEASE,
            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            maximumPerItem: { amount: 0, currency: "EUR" },
        });
    });

    it("reads pick-up alone, without a destination", () => {
        expect(parseSearchShipping({ pickup: "true" })).toEqual({
            referenceRelease: RELEASE,
            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            collectionOffered: true,
        });
    });

    it("ignores the conversion choice without a maximum", () => {
        expect(parseSearchShipping({ shipTo: "FR", shipCompare: "converted" })).toMatchObject({
            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
        });
    });

    it.each([
        ["an unknown country", { shipTo: "XX" }],
        ["a lower-case country", { shipTo: "fr" }],
        ["a service without a country", { shipService: "standard", pickup: true }],
        ["a maximum without a country", { shipMax: 40, shipCurrency: "EUR" }],
        ["a maximum without a currency", { shipTo: "FR", shipMax: 40 }],
        ["an unsupported currency", { shipTo: "FR", shipMax: 40, shipCurrency: "XYZ" }],
        ["too many decimals", { shipTo: "FR", shipMax: 12.345, shipCurrency: "EUR" }],
        ["a negative maximum", { shipTo: "FR", shipMax: -5, shipCurrency: "EUR" }],
        ["a text maximum", { shipTo: "FR", shipMax: "forty", shipCurrency: "EUR" }],
        ["an unknown comparison", { shipTo: "FR", shipCompare: "cheapest" }],
        ["an unreadable pick-up value", { shipTo: "FR", pickup: "yes" }],
    ])("drops the whole filter for %s", (_case, raw) => {
        expect(parseSearchShipping(raw)).toBeUndefined();
    });
});

describe("serializeSearchShipping", () => {
    it("round-trips every member through the URL", () => {
        const shipping: ShippingSearch = {
            country: FR,
            referenceRelease: RELEASE,
            interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
            service: "standard",
            maximumPerItem: { amount: 1250, currency: "EUR" },
            collectionOffered: true,
        };
        const params = serializeSearchShipping(shipping);
        expect(params).toEqual({
            shipTo: "FR",
            shipService: "standard",
            shipMax: 12.5,
            shipCurrency: "EUR",
            shipCompare: "converted",
            pickup: true,
        });
        expect(parseSearchShipping(params)).toEqual(shipping);
    });

    it("writes nothing without a filter", () => {
        expect(serializeSearchShipping(undefined)).toEqual({});
    });
});

describe("removing parts of the filter", () => {
    const both: ShippingSearch = {
        country: FR,
        referenceRelease: RELEASE,
        interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
        maximumPerItem: { amount: 4000, currency: "EUR" },
        collectionOffered: true,
    };

    it("removes the offer as a whole and keeps pick-up", () => {
        expect(withoutShippingOffer(both)).toEqual({
            referenceRelease: RELEASE,
            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            collectionOffered: true,
        });
        expect(withoutShippingOffer({ ...both, collectionOffered: undefined })).toBeUndefined();
    });

    it("removes pick-up and keeps the offer", () => {
        const { collectionOffered: _collectionOffered, ...offer } = both;
        expect(withoutShippingPickup(both)).toEqual(offer);
        expect(withoutShippingPickup(withoutShippingOffer(both))).toBeUndefined();
    });
});
