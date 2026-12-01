import { describe, expect, it } from "vitest";
import {
    mapToInternalUserSearchFilter,
    mapToBackendCreateUserSearchFilter,
    mapToBackendPatchUserSearchFilter,
    mapToBackendPreviewUserSearchFilter,
    mapProductSearchDataToSearchFilterArguments,
    mapSearchFilterArgumentsToProductSearchData,
} from "../UserSearchFilter.ts";
import type { GeographicSearchData, UserSearchFilterData } from "@/client";
import {
    mapToGeographicSearch,
    type GeographicSearch,
} from "@/data/internal/geography/GeographicSearch.ts";
import { SEARCHABLE_LISTING_AVAILABILITIES } from "@/data/internal/product/ListingAvailability.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";

const baseFilterData: UserSearchFilterData = {
    userId: "user-1",
    userSearchFilterId: "filter-1",
    name: "Barock Test",
    notifications: true,
    state: "ACTIVE",
    search: {
        productQuery: ["Tisch"],
        price: { min: 1000, max: 5000 },
        availability: ["AVAILABLE"],
        orderability: ["ORDERABLE_NOW"],
        includeUnspecifiedAvailability: false,
        listingSourceId: ["source-1"],
    },
    created: "2024-01-15T10:00:00Z",
    updated: "2024-03-20T12:00:00Z",
    listingSources: [],
};

describe("mapToInternalUserSearchFilter", () => {
    it("maps userId and id correctly", () => {
        const result = mapToInternalUserSearchFilter(baseFilterData);
        expect(result.userId).toBe("user-1");
        expect(result.id).toBe("filter-1");
    });

    it("maps name and notifications", () => {
        const result = mapToInternalUserSearchFilter(baseFilterData);
        expect(result.name).toBe("Barock Test");
        expect(result.notifications).toBe(true);
    });

    it("converts created/updated strings to Date objects", () => {
        const result = mapToInternalUserSearchFilter(baseFilterData);
        expect(result.created).toBeInstanceOf(Date);
        expect(result.updated).toBeInstanceOf(Date);
        expect(result.created.toISOString()).toBe("2024-01-15T10:00:00.000Z");
    });

    it("converts price from cents to euros", () => {
        const result = mapToInternalUserSearchFilter(baseFilterData);
        expect(result.search.priceFrom).toBe(10);
        expect(result.search.priceTo).toBe(50);
    });

    it("maps currency and converts minor units using that currency", () => {
        const result = mapProductSearchDataToSearchFilterArguments({
            currency: "JPY",
            price: { min: 2500, max: 9000 },
        });
        expect(result.currency).toBe("JPY");
        expect(result.priceFrom).toBe(2500);
        expect(result.priceTo).toBe(9000);
    });

    it("maps productQuery to q", () => {
        const result = mapToInternalUserSearchFilter(baseFilterData);
        expect(result.search.q).toBe("Tisch");
    });

    it("maps canonical availability and source IDs", () => {
        const result = mapToInternalUserSearchFilter(baseFilterData);
        expect(result.search.availability).toEqual(["AVAILABLE"]);
        expect(result.search.orderability).toEqual(["ORDERABLE_NOW"]);
        expect(result.search.includeUnspecifiedAvailability).toBe(false);
        expect(result.search.listingSourceId).toEqual(["source-1"]);
    });

    it("drops out-of-stock, unavailable and sold-out from a saved availability selection", () => {
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            search: {
                ...baseFilterData.search,
                availability: ["SOLD_OUT", "IN_STOCK", "UNAVAILABLE", "OUT_OF_STOCK", "RESERVED"],
            },
        });
        expect(result.search.availability).toEqual(["IN_STOCK", "RESERVED"]);
    });

    it("keeps the saved orderability predicate when only removed states were selected", () => {
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            search: { ...baseFilterData.search, availability: ["SOLD_OUT"] },
        });
        expect(result.search.availability).toEqual([]);
        expect(result.search.orderability).toEqual(["ORDERABLE_NOW"]);
        expect(result.search.includeUnspecifiedAvailability).toBe(false);
    });

    it("names included and excluded sources from the listingSources cards", () => {
        const operator = {
            partner: false,
            name: "Operator",
        } as UserSearchFilterData["listingSources"][number]["operator"];
        const card = (listingSourceId: string, name: string) => ({
            listingSourceId,
            listingSourceSlugId: `${listingSourceId}-slug`,
            name,
            type: "DEALER" as const,
            operator,
        });
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            search: {
                ...baseFilterData.search,
                listingSourceId: ["source-2", "source-1"],
                excludeListingSourceId: ["source-3"],
            },
            listingSources: [card("source-1", "Kunsthandel A"), card("source-2", "Galerie B")],
        });
        expect(result.search.listingSourceId).toEqual(["source-2", "source-1"]);
        expect(result.search.listingSourceLabels).toEqual(["Galerie B", "Kunsthandel A"]);
        // A source that no longer exists has no card and keeps its ID as the label.
        expect(result.search.excludeListingSourceLabels).toEqual(["source-3"]);
    });

    it("leaves source labels unset when the filter references no sources", () => {
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            search: { ...baseFilterData.search, listingSourceId: undefined },
        });
        expect(result.search.listingSourceLabels).toBeUndefined();
        expect(result.search.excludeListingSourceLabels).toBeUndefined();
    });

    it("maps optional enhancedSearchDescription", () => {
        const data = {
            ...baseFilterData,
            search: { ...baseFilterData.search, enhancedSearchDescription: "Barocke Möbel" },
        };
        const result = mapToInternalUserSearchFilter(data);
        expect(result.enhancedSearchDescription).toBe("Barocke Möbel");
    });

    it("maps undefined enhancedSearchDescription to undefined", () => {
        const result = mapToInternalUserSearchFilter(baseFilterData);
        expect(result.enhancedSearchDescription).toBeUndefined();
    });

    it("maps state ACTIVE", () => {
        const result = mapToInternalUserSearchFilter({ ...baseFilterData, state: "ACTIVE" });
        expect(result.state).toBe("ACTIVE");
    });

    it("maps state INACTIVE_BY_USER", () => {
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            state: "INACTIVE_BY_USER",
        });
        expect(result.state).toBe("INACTIVE_BY_USER");
    });

    it("maps state INACTIVE_BY_RESTRICTED_PLAN", () => {
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            state: "INACTIVE_BY_RESTRICTED_PLAN",
        });
        expect(result.state).toBe("INACTIVE_BY_RESTRICTED_PLAN");
    });
});

describe("mapProductSearchDataToSearchFilterArguments", () => {
    it("maps empty search data to args with empty q", () => {
        const result = mapProductSearchDataToSearchFilterArguments({});
        expect(result.q).toBe("");
    });

    it("maps price min/max from cents to euros", () => {
        const result = mapProductSearchDataToSearchFilterArguments({
            price: { min: 2000, max: 10000 },
        });
        expect(result.priceFrom).toBe(20);
        expect(result.priceTo).toBe(100);
    });

    it("maps date strings to Date objects", () => {
        const result = mapProductSearchDataToSearchFilterArguments({
            created: { min: "2024-01-01T00:00:00Z", max: "2024-12-31T00:00:00Z" },
        });
        expect(result.creationDateFrom).toBeInstanceOf(Date);
        expect(result.creationDateTo).toBeInstanceOf(Date);
    });

    it("leaves price undefined when not provided", () => {
        const result = mapProductSearchDataToSearchFilterArguments({ productQuery: ["Tisch"] });
        expect(result.priceFrom).toBeUndefined();
        expect(result.priceTo).toBeUndefined();
    });

    it("maps productQuery to queryTerms and uses the first term as q", () => {
        const result = mapProductSearchDataToSearchFilterArguments({
            productQuery: ["Tisch", "Stuhl"],
        });
        expect(result.queryTerms).toEqual(["Tisch", "Stuhl"]);
        expect(result.q).toBe("Tisch");
    });

    it("leaves queryTerms undefined when productQuery is not provided", () => {
        const result = mapProductSearchDataToSearchFilterArguments({});
        expect(result.queryTerms).toBeUndefined();
    });
});

describe("mapSearchFilterArgumentsToProductSearchData", () => {
    it("converts empty q to empty productQuery array", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({ q: "" });
        expect(result.productQuery).toEqual([]);
    });

    it("converts non-empty q to productQuery", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({ q: "Tisch" });
        expect(result.productQuery).toEqual(["Tisch"]);
    });

    it("converts price from euros to cents", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({
            q: "",
            priceFrom: 20,
            priceTo: 100,
        });
        expect(result.price?.min).toBe(2000);
        expect(result.price?.max).toBe(10000);
    });

    it("maps currency and converts amounts to currency minor units", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({
            q: "",
            currency: "JPY",
            priceFrom: 2500,
            priceTo: 9000,
        });
        expect(result.currency).toBe("JPY");
        expect(result.price?.min).toBe(2500);
        expect(result.price?.max).toBe(9000);
    });

    it("omits price when neither priceFrom nor priceTo is set", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({ q: "" });
        expect(result.price).toBeUndefined();
    });

    it("sets only min when only priceFrom is provided", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({ q: "", priceFrom: 50 });
        expect(result.price?.min).toBe(5000);
        expect(result.price?.max).toBeUndefined();
    });

    it("prefers queryTerms over q when both are set", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({
            q: "Tisch",
            queryTerms: ["Tisch", "Stuhl"],
        });
        expect(result.productQuery).toEqual(["Tisch", "Stuhl"]);
    });

    it("falls back to q when queryTerms is empty", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({
            q: "Tisch",
            queryTerms: [],
        });
        expect(result.productQuery).toEqual(["Tisch"]);
    });

    it("falls back to q when queryTerms is undefined", () => {
        const result = mapSearchFilterArgumentsToProductSearchData({ q: "Sofa" });
        expect(result.productQuery).toEqual(["Sofa"]);
    });
});

describe("mapToBackendCreateUserSearchFilter", () => {
    it("maps name and search correctly", () => {
        const result = mapToBackendCreateUserSearchFilter({
            name: "Test",
            search: { q: "Sofa" },
        });
        expect(result.name).toBe("Test");
        expect(result.search.productQuery).toEqual(["Sofa"]);
    });

    it("maps optional enhancedSearchDescription", () => {
        const result = mapToBackendCreateUserSearchFilter({
            name: "Test",
            enhancedSearchDescription: "KI-Beschreibung",
            search: { q: "" },
        });
        expect(result.search.enhancedSearchDescription).toBe("KI-Beschreibung");
    });

    it("sends the notification choice only when one was made", () => {
        expect(
            mapToBackendCreateUserSearchFilter({ name: "Test", search: { q: "Sofa" } }),
        ).not.toHaveProperty("notifications");
        expect(
            mapToBackendCreateUserSearchFilter({
                name: "Test",
                notifications: false,
                search: { q: "Sofa" },
            }).notifications,
        ).toBe(false);
    });
});

describe("mapToBackendPreviewUserSearchFilter", () => {
    it("maps search with the same mapping mapToBackendCreateUserSearchFilter uses, without name", () => {
        const search = { q: "Sofa", enhancedSearchDescription: "KI-Beschreibung" };
        const preview = mapToBackendPreviewUserSearchFilter(search);
        const created = mapToBackendCreateUserSearchFilter({
            name: "Test",
            enhancedSearchDescription: search.enhancedSearchDescription,
            search,
        });

        expect(preview).not.toHaveProperty("name");
        expect(preview.search).toEqual(created.search);
    });
});

describe("mapToBackendPatchUserSearchFilter", () => {
    it("maps name", () => {
        const result = mapToBackendPatchUserSearchFilter({ name: "Neuer Name" });
        expect(result.name).toBe("Neuer Name");
    });

    it("maps notifications", () => {
        const result = mapToBackendPatchUserSearchFilter({ notifications: false });
        expect(result.notifications).toBe(false);
    });

    it("omits search when not provided", () => {
        const result = mapToBackendPatchUserSearchFilter({ name: "Test" });
        expect(result.search).toBeUndefined();
    });

    it("maps search when provided", () => {
        const result = mapToBackendPatchUserSearchFilter({ search: { q: "Lampe" } });
        expect(result.search?.productQuery).toEqual(["Lampe"]);
        expect(result.search).toMatchObject({
            availability: null,
            orderability: null,
            includeUnspecifiedAvailability: null,
        });
    });

    it("clears included sources with an empty array, which the backend accepts, never null", () => {
        const result = mapToBackendPatchUserSearchFilter({ search: { q: "Lampe" } });
        expect(result.search?.listingSourceId).toEqual([]);
        expect(result.search?.excludeListingSourceId).toEqual([]);
        expect(
            mapToBackendPatchUserSearchFilter({
                search: { q: "Lampe", listingSourceId: ["source-1"] },
            }).search?.listingSourceId,
        ).toEqual(["source-1"]);
    });

    it("sends the complete saved-search availability tuple when a subset is selected", () => {
        const result = mapToBackendPatchUserSearchFilter({
            search: {
                q: "Lampe",
                availability: ["IN_STOCK"],
                orderability: ["ORDERABLE_NOW"],
                includeUnspecifiedAvailability: false,
            },
        });

        expect(result.search).toMatchObject({
            availability: ["IN_STOCK"],
            orderability: ["ORDERABLE_NOW"],
            includeUnspecifiedAvailability: false,
        });
    });

    it("clears the complete saved-search availability tuple when all values are selected", () => {
        const result = mapToBackendPatchUserSearchFilter({
            search: {
                q: "Lampe",
                orderability: ["ORDERABLE_NOW"],
                includeUnspecifiedAvailability: false,
            },
        });

        expect(result.search).toMatchObject({
            availability: null,
            orderability: null,
            includeUnspecifiedAvailability: null,
        });
    });

    it("creates a search object for enhancedSearchDescription alone when no other search criteria change", () => {
        const result = mapToBackendPatchUserSearchFilter({
            enhancedSearchDescription: "Neue Beschreibung",
        });
        expect(result.search?.enhancedSearchDescription).toBe("Neue Beschreibung");
    });

    it("maps state when provided", () => {
        const result = mapToBackendPatchUserSearchFilter({ state: "INACTIVE_BY_USER" });
        expect(result.state).toBe("INACTIVE_BY_USER");
    });

    it("omits state when not provided", () => {
        const result = mapToBackendPatchUserSearchFilter({ name: "Test" });
        expect(result.state).toBeUndefined();
    });
});

describe("isDefaultOrEmpty behaviour in mapToBackendCreateUserSearchFilter", () => {
    it("preserves canonical listing availability and source IDs", () => {
        const result = mapToBackendCreateUserSearchFilter({
            name: "Test",
            search: {
                q: "",
                availability: [...SEARCHABLE_LISTING_AVAILABILITIES],
                listingSourceId: ["source-1"],
            },
        });
        expect(result.search.availability).toEqual([...SEARCHABLE_LISTING_AVAILABILITIES]);
        expect(result.search.orderability).toBeNull();
        expect(result.search.includeUnspecifiedAvailability).toBeNull();
        expect(result.search.listingSourceId).toEqual(["source-1"]);
    });
});

describe("search filter currency round trips", () => {
    it.each([
        // [currency, stored minor units, expected major amount in the form]
        ["KRW", 12345, 12345],
        ["SEK", 12345, 123.45],
        ["HUF", 12345, 123.45],
    ] as const)(
        "reads and writes %s prices with the backend exponent",
        (currency, minor, major) => {
            const filter = mapToInternalUserSearchFilter({
                ...baseFilterData,
                search: {
                    ...baseFilterData.search,
                    currency,
                    price: { min: minor, max: minor * 2 },
                },
            });
            expect(filter.search.currency).toBe(currency);
            expect(filter.search.priceFrom).toBe(major);
            expect(filter.search.priceTo).toBe(major * 2);

            const created = mapToBackendCreateUserSearchFilter({
                name: filter.name,
                search: filter.search,
            });
            expect(created.search.currency).toBe(currency);
            expect(created.search.price).toEqual({ min: minor, max: minor * 2 });

            const patched = mapToBackendPatchUserSearchFilter({ search: filter.search });
            expect(patched.search?.currency).toBe(currency);
            expect(patched.search?.price).toEqual({ min: minor, max: minor * 2 });
        },
    );
});

function toGeographicSearch(data: GeographicSearchData): GeographicSearch {
    const search = mapToGeographicSearch(data);
    if (!search || search === "UNSUPPORTED") throw new Error("Invalid test geography");
    return search;
}

describe("saved-search geography", () => {
    const geography = {
        countries: ["DE"],
        subdivisions: ["DE-BY"],
        origin: { latitude: 48.137, longitude: 11.575 },
        radius: { amount: 25, unit: "MILES" as const },
        mode: "APPROXIMATE" as const,
    };

    it("maps the stored snapshot and preserves the supplied radius unit", () => {
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            search: { ...baseFilterData.search, geography },
        });
        expect(result.geography).toEqual(geography);
    });

    it("keeps an absent snapshot absent", () => {
        expect(mapToInternalUserSearchFilter(baseFilterData)).not.toHaveProperty("geography");
    });

    it("marks a snapshot with unrecognized values as unsupported instead of narrowing it", () => {
        const result = mapToInternalUserSearchFilter({
            ...baseFilterData,
            search: { ...baseFilterData.search, geography: { countries: ["DE", "XX"] } },
        });
        expect(result.geography).toBe("UNSUPPORTED");
    });

    it("sends geography on create only when supplied", () => {
        const search = { q: "Tisch" };
        expect(mapToBackendCreateUserSearchFilter({ name: "A", search }).search).not.toHaveProperty(
            "geography",
        );
        const result = mapToBackendCreateUserSearchFilter({
            name: "A",
            search,
            geography: toGeographicSearch(geography),
        });
        expect(result.search.geography).toEqual(geography);
    });

    it("omits geography from patches that do not change it, so the snapshot stays unchanged", () => {
        const result = mapToBackendPatchUserSearchFilter({ search: { q: "Lampe" } });
        expect(result.search).not.toHaveProperty("geography");
    });

    it("sends null to clear and a complete predicate to replace the snapshot", () => {
        expect(mapToBackendPatchUserSearchFilter({ geography: null }).search).toEqual({
            geography: null,
        });
        const replaced = mapToBackendPatchUserSearchFilter({
            geography: toGeographicSearch({ countries: ["FR"] }),
        });
        expect(replaced.search?.geography).toEqual({ countries: ["FR"] });
    });

    it("previews with the geography the save will send", () => {
        const preview = mapToBackendPreviewUserSearchFilter(
            { q: "vase" },
            toGeographicSearch(geography),
        );
        expect(preview.search.geography).toEqual(geography);
        expect(mapToBackendPreviewUserSearchFilter({ q: "vase" }).search).not.toHaveProperty(
            "geography",
        );
    });

    it("never sends geography with a rename, pause or email-alert change", () => {
        for (const patch of [
            { name: "Renamed" },
            { state: "INACTIVE_BY_USER" as const },
            { notifications: true },
        ]) {
            expect(mapToBackendPatchUserSearchFilter(patch).search).toBeUndefined();
        }
    });
});

describe("saved-search shipping", () => {
    const shipping = {
        destination: { kind: "COUNTRY" as const, country: "DE" },
        referenceRelease: "iso-codes-4.20.1" as const,
        interpretation: "WHOLE_COUNTRY_PER_ITEM_V1" as const,
        maximumPerItem: { amount: 2000, currency: "EUR" as const },
    };
    const predicate = {
        country: "DE",
        referenceRelease: "iso-codes-4.20.1",
        interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
        maximumPerItem: { amount: 2000, currency: "EUR" },
    } as unknown as ShippingSearch;

    it("maps the stored predicate and keeps an absent one absent", () => {
        expect(
            mapToInternalUserSearchFilter({
                ...baseFilterData,
                search: { ...baseFilterData.search, shipping },
            }).shipping,
        ).toEqual(predicate);
        expect(mapToInternalUserSearchFilter(baseFilterData)).not.toHaveProperty("shipping");
    });

    it("sends the predicate and destination guard on create and preview", () => {
        const created = mapToBackendCreateUserSearchFilter({
            name: "A",
            search: { q: "Tisch" },
            shipping: predicate,
            acceptShippingDestination: { kind: "PREFERENCE" },
        });
        expect(created.search.shipping).toEqual(shipping);
        expect(created.acceptShippingDestination).toEqual({ kind: "PREFERENCE" });
        expect(
            mapToBackendCreateUserSearchFilter({ name: "A", search: { q: "Tisch" } }),
        ).not.toHaveProperty("acceptShippingDestination");
        expect(
            mapToBackendPreviewUserSearchFilter({ q: "vase" }, undefined, predicate).search
                .shipping,
        ).toEqual(shipping);
    });

    it("omits shipping from patches that do not change it and sends null to clear it", () => {
        expect(
            mapToBackendPatchUserSearchFilter({ search: { q: "Lampe" } }).search,
        ).not.toHaveProperty("shipping");
        expect(mapToBackendPatchUserSearchFilter({ shipping: null }).search).toEqual({
            shipping: null,
        });
        expect(mapToBackendPatchUserSearchFilter({ shipping: predicate }).search).toEqual({
            shipping,
        });
    });
});
