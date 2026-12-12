import { describe, expect, it } from "vitest";
import { GEOGRAPHIC_REFERENCE_RELEASE } from "@/data/internal/geography/GeographicCodes.ts";
import type { UserAddress } from "@/data/internal/geography/UserAddress.ts";
import {
    editShippingSearch,
    withoutShippingService,
} from "@/data/internal/search/SearchShipping.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import {
    effectiveShipping,
    initialShippingValue,
    isShippingDestinationRejection,
    resolveShippingChange,
    shippingDestinationChoices,
} from "@/features/saved-searches/lib/savedSearchShipping.ts";
import { ApiProblemError } from "@/lib/api/requestError.ts";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";

const cc = (code: string) => code as CountryCode;

const FX: ShippingSearch = {
    country: cc("DE"),
    referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
    interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
    maximumPerItem: { amount: 4000, currency: "EUR" },
};

const SOURCE: ShippingSearch = {
    country: cc("FR"),
    referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
    interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
    service: "EXPRESS",
    maximumPerItem: { amount: 4000, currency: "EUR" },
};

function address(overrides: Partial<UserAddress>): UserAddress {
    return {
        addressId: "a1",
        label: "Home",
        geography: { hasUnsupportedValues: false },
        inputRevision: 1,
        version: 1,
        preferred: false,
        resolution: { status: "ACCEPTED" },
        ...overrides,
    };
}

describe("shippingDestinationChoices", () => {
    it("offers addresses by their stated country, the search location first", () => {
        const choices = shippingDestinationChoices(
            [
                address({
                    addressId: "a1",
                    label: "Studio",
                    geography: { country: cc("AT"), hasUnsupportedValues: false },
                }),
                address({
                    addressId: "a2",
                    label: "Home",
                    preferred: true,
                    geography: {
                        subdivision: "DE-BY" as SubdivisionCode,
                        hasUnsupportedValues: false,
                    },
                }),
            ],
            { kind: "ADDRESS", addressId: "a2" },
            "Search location",
        );
        expect(choices).toEqual([
            {
                key: "address:a2",
                label: "Home",
                country: cc("DE"),
                searchLocation: true,
                acceptance: { kind: "ADDRESS", addressId: "a2" },
            },
            {
                key: "address:a1",
                label: "Studio",
                country: cc("AT"),
                searchLocation: false,
                acceptance: { kind: "ADDRESS", addressId: "a1" },
            },
        ]);
    });

    it("never takes a country a provider derived", () => {
        const choices = shippingDestinationChoices(
            [
                address({
                    resolution: {
                        status: "ACCEPTED",
                        derivedGeography: { country: cc("DE"), hasUnsupportedValues: false },
                    },
                }),
            ],
            undefined,
            "Search location",
        );
        expect(choices).toEqual([]);
    });

    it("offers a country preference as the search location", () => {
        expect(
            shippingDestinationChoices(
                [],
                { kind: "COUNTRY_POSTAL", country: cc("IT") },
                "Search location",
            ),
        ).toEqual([
            {
                key: "preference",
                label: "Search location",
                country: cc("IT"),
                searchLocation: true,
                acceptance: { kind: "PREFERENCE" },
            },
        ]);
    });
});

describe("editShippingSearch", () => {
    it("compares a new maximum in any currency, converted", () => {
        expect(
            editShippingSearch(undefined, {
                country: cc("DE"),
                maximumPerItem: { amount: 4000, currency: "EUR" },
                pickup: false,
            }),
        ).toEqual(FX);
    });

    it("keeps a source-currency interpretation and service while the offer stays", () => {
        expect(
            editShippingSearch(SOURCE, {
                country: cc("FR"),
                maximumPerItem: { amount: 5000, currency: "CHF" },
                pickup: true,
            }),
        ).toEqual({
            ...SOURCE,
            maximumPerItem: { amount: 5000, currency: "CHF" },
            collectionOffered: true,
        });
    });

    it("drops the offer, service included, for Any country and keeps pick-up", () => {
        expect(
            editShippingSearch(SOURCE, {
                country: undefined,
                maximumPerItem: undefined,
                pickup: true,
            }),
        ).toEqual({
            referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            collectionOffered: true,
        });
    });

    it("selects nothing without a country or pick-up", () => {
        expect(
            editShippingSearch(FX, {
                country: undefined,
                maximumPerItem: undefined,
                pickup: false,
            }),
        ).toBeUndefined();
    });

    it("removes a stored service and keeps the rest", () => {
        const { service: _service, ...rest } = SOURCE;
        expect(withoutShippingService(SOURCE)).toEqual(rest);
    });
});

describe("resolveShippingChange", () => {
    it("omits an untouched predicate on edit, so it stays exactly as saved", () => {
        expect(
            resolveShippingChange({ mode: "edit", stored: SOURCE, value: SOURCE, touched: false }),
        ).toEqual({ kind: "keep" });
        expect(effectiveShipping({ kind: "keep" }, "UNSUPPORTED", "edit")).toBe("UNSUPPORTED");
    });

    it("clears the whole predicate with null when removed on edit", () => {
        const change = resolveShippingChange({
            mode: "edit",
            stored: FX,
            value: undefined,
            touched: true,
        });
        expect(change).toEqual({ kind: "set", shipping: null });
        expect(effectiveShipping(change, FX, "edit")).toBeUndefined();
    });

    it("sends a changed predicate with the chosen destination's acceptance", () => {
        expect(
            resolveShippingChange({
                mode: "create",
                stored: undefined,
                value: FX,
                touched: true,
                acceptance: { kind: "PREFERENCE" },
            }),
        ).toEqual({ kind: "set", shipping: FX, acceptance: { kind: "PREFERENCE" } });
    });

    it("copies a readable predicate on duplicate, never an unreadable one", () => {
        expect(
            resolveShippingChange({ mode: "duplicate", stored: FX, value: FX, touched: false }),
        ).toEqual({ kind: "set", shipping: FX });
        expect(
            resolveShippingChange({
                mode: "duplicate",
                stored: "UNSUPPORTED",
                value: undefined,
                touched: false,
            }),
        ).toEqual({ kind: "keep" });
    });

    it("starts the controls from a readable stored predicate only", () => {
        expect(initialShippingValue(FX, "edit")).toBe(FX);
        expect(initialShippingValue(FX, "create")).toBeUndefined();
        expect(initialShippingValue("UNSUPPORTED", "edit")).toBeUndefined();
    });
});

describe("isShippingDestinationRejection", () => {
    it.each([
        [400, "BAD_BODY_VALUE", true],
        [404, "USER_ADDRESS_NOT_FOUND", true],
        [403, "FORBIDDEN", true],
        [403, "SEARCH_FILTER_RESTRICTED_FEATURE", false],
        [409, "SEARCH_FILTER_QUOTA_EXCEEDED", false],
        [500, "INTERNAL_SERVER_ERROR", false],
    ])("status %i with %s → %s", (status, code, expected) => {
        expect(isShippingDestinationRejection(new ApiProblemError("x", status, code))).toBe(
            expected,
        );
    });

    it("ignores errors without a problem body", () => {
        expect(isShippingDestinationRejection(new Error("offline"))).toBe(false);
    });
});
