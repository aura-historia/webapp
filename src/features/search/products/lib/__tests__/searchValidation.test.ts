import { describe, expect, it } from "vitest";
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    defaultParseSearch,
    defaultStringifySearch,
} from "@tanstack/react-router";

import {
    serializeSearchParams,
    validateSearchParams,
    validateSearchUrlParams,
    type RawSearchParams,
} from "@/features/search/products/lib/searchValidation.ts";
import { useTimeZone } from "@/test/timeZone.ts";

describe("validateSearchParams", () => {
    it("parses supported listing search filters and normalizes repeated source IDs", () => {
        const result = validateSearchParams({
            q: "antique vase",
            enhancedSearchDescription: "blue porcelain",
            excludeProductId: ["pl_1", "pl_1"],
            listingSourceId: ["ls_1", "ls_2"],
            listingSourceLabels: ["Source One", "Source Two"],
            excludeListingSourceId: "ls_3",
            excludeListingSourceLabels: "Excluded Source",
            availability: [
                "IN_STOCK",
                "SOLD_OUT",
                "RESERVED",
                "IN_STOCK",
                "UNAVAILABLE",
                "NOT_A_VALUE",
            ],
            priceFrom: "100" as unknown as number,
            creationDateFrom: "2026-01-01",
            auctionDateTo: "2026-03-01T00:00:00.000Z",
            sortField: "CREATION_DATE",
            sortOrder: "ASC",
        } as unknown as RawSearchParams);

        expect(result).toMatchObject({
            q: "antique vase",
            enhancedSearchDescription: "blue porcelain",
            excludeProductId: ["pl_1"],
            listingSourceId: ["ls_1", "ls_2"],
            listingSourceLabels: ["Source One", "Source Two"],
            excludeListingSourceId: ["ls_3"],
            excludeListingSourceLabels: ["Excluded Source"],
            availability: ["IN_STOCK", "RESERVED"],
            priceFrom: 100,
            creationDateFrom: new Date(2026, 0, 1),
            auctionDateTo: new Date(2026, 2, 1),
            sortField: "CREATION_DATE",
            sortOrder: "ASC",
        });
    });

    it("falls back to the default sort for unsupported sort fields", () => {
        const result = validateSearchParams({
            q: "vase",
            sortField: "PRICE",
            sortOrder: "ASC",
        } as unknown as RawSearchParams);

        expect(result).toMatchObject({ q: "vase", sortField: "RELEVANCE", sortOrder: "ASC" });
    });

    it("uses safe defaults for invalid dates, sort, and array parameters", () => {
        const result = validateSearchParams({
            priceFrom: "not-a-number" as unknown as number,
            availability: "IN_STOCK" as unknown as [],
            creationDateFrom: "not-a-date",
            sortField: "INVALID",
            sortOrder: "sideways",
        } as unknown as RawSearchParams);

        expect(result).toMatchObject({ q: "", sortField: "RELEVANCE", sortOrder: "DESC" });
        expect(result.priceFrom).toBeUndefined();
        expect(result.availability).toBeUndefined();
        expect(result.creationDateFrom).toBeUndefined();
    });
});

describe("validateSearchUrlParams", () => {
    it("keeps every date range URL-safe and stable after serialization and parsing", () => {
        const raw = {
            q: "chair",
            creationDateFrom: "1900-01-01",
            creationDateTo: "1950-12-31",
            updateDateFrom: "2026-01-01T12:30:00.000Z",
            updateDateTo: "2026-02-01",
            auctionDateFrom: "2026-03-01",
            auctionDateTo: "2026-04-01",
            listingSourceId: ["ls_1"],
            availability: ["IN_STOCK"],
            priceFrom: 100,
        } as RawSearchParams;
        const validated = validateSearchUrlParams(raw);
        const search = defaultStringifySearch(validated);
        const roundTrip = validateSearchUrlParams(defaultParseSearch(search) as RawSearchParams);

        expect(validated).toMatchObject({
            creationDateFrom: "1900-01-01",
            creationDateTo: "1950-12-31",
            updateDateFrom: "2026-01-01",
            updateDateTo: "2026-02-01",
            auctionDateFrom: "2026-03-01",
            auctionDateTo: "2026-04-01",
        });
        expect(roundTrip).toEqual(validated);
        expect(defaultStringifySearch(roundTrip)).toBe(search);
        expect(validateSearchParams(roundTrip).creationDateFrom).toEqual(new Date(1900, 0, 1));
    });

    it.each([
        "/de/search?q=chair&creationDateFrom=1900-01-01",
        "/de/search?q=chair&auctionDateTo=%222026-04-01T00%3A00%3A00.000Z%22",
        "/de/search?q=chair&priceFrom=invalid&updateDateFrom=invalid",
        "/de/search?q=chair&shipTo=FR&shipMax=12.5&shipCurrency=EUR&shipCompare=converted&pickup=true",
        "/de/search?q=chair&shipMax=40&shipCurrency=EUR",
    ])("stops server canonical redirects after normalizing %s", async (href) => {
        const createSearchRouter = (entry: string) => {
            const root = createRootRoute();
            const search = createRoute({
                getParentRoute: () => root,
                path: "/$lng/search",
                validateSearch: validateSearchUrlParams,
            });
            return createRouter({
                routeTree: root.addChildren([search]),
                history: createMemoryHistory({ initialEntries: [entry] }),
                isServer: true,
            });
        };

        const initial = createSearchRouter(href);
        await initial.load();
        const result = initial._serverResult;
        expect(result?.type).toBe("redirect");
        if (result?.type !== "redirect") throw new Error("Expected a canonical redirect");

        const normalized = createSearchRouter(result.redirect.options.href as string);
        await normalized.load();
        expect(normalized._serverResult?.type).toBe("render");
        expect(normalized.state.matches.every((match) => match.status === "success")).toBe(true);
    });
});

describe.each(["America/New_York", "America/Los_Angeles", "UTC", "Europe/Berlin", "Asia/Tokyo"])(
    "date filters in %s",
    (timeZone) => {
        useTimeZone(timeZone);

        it("keeps the chosen day through the URL round trip", () => {
            const url = validateSearchUrlParams({
                q: "vase",
                creationDateFrom: "2026-11-14",
                creationDateTo: "2026-11-30",
            } as RawSearchParams);
            const args = validateSearchParams(url);

            expect(args.creationDateFrom).toEqual(new Date(2026, 10, 14));
            expect(args.creationDateTo).toEqual(new Date(2026, 10, 30));
            expect(serializeSearchParams(args)).toMatchObject({
                creationDateFrom: "2026-11-14",
                creationDateTo: "2026-11-30",
            });
            expect(validateSearchUrlParams(url as RawSearchParams)).toEqual(url);
        });
    },
);

describe("serializeSearchParams", () => {
    it("preserves supported arrays and ranges for filter and sort navigation", () => {
        const validated = validateSearchParams({
            q: "chair",
            listingSourceId: ["ls_1", "ls_2"],
            listingSourceLabels: ["Source One", "Source Two"],
            excludeListingSourceId: ["ls_3"],
            excludeListingSourceLabels: ["Excluded Source"],
            availability: ["AVAILABLE", "IN_STOCK"],
            creationDateFrom: "2026-01-01",
            sortField: "UPDATE_DATE",
        } as RawSearchParams);

        const serialized = serializeSearchParams(validated);
        expect(serialized).toMatchObject({
            q: "chair",
            listingSourceId: ["ls_1", "ls_2"],
            excludeListingSourceId: ["ls_3"],
            availability: ["AVAILABLE", "IN_STOCK"],
            creationDateFrom: "2026-01-01",
            sortField: "UPDATE_DATE",
        });
    });
});

describe("location parameters", () => {
    it("keeps a distance search and its distance order in the URL by reference only", () => {
        const url = validateSearchUrlParams({
            q: "commode",
            near: "search-location",
            radius: "25",
            unit: "MILES",
            sortField: "DISTANCE",
            sortOrder: "ASC",
        } as RawSearchParams);

        expect(url).toMatchObject({
            near: "search-location",
            radius: 25,
            unit: "MILES",
            sortField: "DISTANCE",
            sortOrder: "ASC",
        });
        expect(JSON.stringify(url)).not.toMatch(/latitude|longitude/);
        expect(validateSearchParams(url).location).toEqual({
            kind: "DISTANCE",
            near: { kind: "SEARCH_LOCATION" },
            radius: { amount: 25, unit: "MILES" },
            distanceOrder: "ASC",
        });
    });

    it("falls back to relevance when a distance order has no distance search", () => {
        const args = validateSearchParams({
            q: "commode",
            sortField: "DISTANCE",
            sortOrder: "ASC",
        });
        expect(args.sortField).toBe("RELEVANCE");
        expect(args.sortOrder).toBe("DESC");
        expect(args.location).toBeUndefined();
    });

    it("serializes a region search and keeps unrelated filters", () => {
        expect(
            serializeSearchParams({
                q: "vase",
                priceTo: 100,
                location: { kind: "REGION", countries: ["DE", "AT"] as never, subdivisions: [] },
            }),
        ).toMatchObject({ q: "vase", priceTo: 100, countries: ["DE", "AT"] });
    });

    it("restores a direct delivery link through the URL round trip", () => {
        const validated = validateSearchUrlParams(
            defaultParseSearch(
                "?q=vase&shipTo=FR&shipService=standard&shipMax=0&shipCurrency=JPY&pickup=true",
            ) as RawSearchParams,
        );
        expect(validated).toMatchObject({
            shipTo: "FR",
            shipService: "standard",
            shipMax: 0,
            shipCurrency: "JPY",
            pickup: true,
        });
        expect(validated).not.toHaveProperty("shipCompare", expect.anything());
        expect(validateSearchParams(validated).shipping).toEqual({
            country: "FR",
            referenceRelease: "iso-codes-4.20.1",
            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            service: "standard",
            maximumPerItem: { amount: 0, currency: "JPY" },
            collectionOffered: true,
        });
        expect(validateSearchUrlParams(validated as RawSearchParams)).toEqual(validated);
    });

    it("drops a malformed delivery filter as a whole and keeps the other filters", () => {
        const validated = validateSearchUrlParams({
            q: "vase",
            priceTo: 100,
            shipTo: "FR",
            shipMax: 40,
            pickup: true,
        } as RawSearchParams);
        expect(validated).toMatchObject({ q: "vase", priceTo: 100 });
        expect(validated.shipTo).toBeUndefined();
        expect(validated.pickup).toBeUndefined();
    });

    it("keeps the delivery filter when other URL filters change", () => {
        const url = serializeSearchParams({
            q: "vase",
            shipping: {
                country: "FR" as never,
                referenceRelease: "iso-codes-4.20.1",
                interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
                maximumPerItem: { amount: 4000, currency: "EUR" },
            },
        });
        expect(serializeSearchParams({ ...url, priceFrom: 5 })).toMatchObject({
            priceFrom: 5,
            shipTo: "FR",
            shipMax: 40,
            shipCurrency: "EUR",
            shipCompare: "converted",
        });
    });
});
