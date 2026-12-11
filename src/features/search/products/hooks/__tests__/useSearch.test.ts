import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import { useSearch } from "@/features/search/products/hooks/useSearch.ts";
import {
    GeographySearchError,
    ShippingSearchError,
} from "@/features/search/products/lib/searchErrors.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createQuerySerializer } from "@/client/client/utils.gen.ts";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTimeZone } from "@/test/timeZone.ts";

const mockSearchListings = vi.hoisted(() => vi.fn());
const mockGetErrorMessage = vi.hoisted(() => vi.fn());
const mockPreferences = vi.hoisted(() => ({ currency: "EUR" }));

vi.mock("@/client", () => ({ simpleSearchProductListings: mockSearchListings }));
vi.mock("@/hooks/common/useApiError.ts", () => ({
    useApiError: () => ({ getErrorMessage: mockGetErrorMessage }),
}));
vi.mock("@/data/internal/hooks/ApiError.ts", () => ({
    mapToInternalApiError: (error: unknown) => error,
}));
vi.mock("@/data/internal/product/ProductListing.ts", () => ({
    mapPersonalizedProductListingSummary: (product: unknown) => product,
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ i18n: { language: "de" } }) }));
vi.mock("@/features/preferences/hooks/useUserPreferences.tsx", () => ({
    useUserPreferences: () => ({ preferences: mockPreferences }),
}));

describe("useSearch", () => {
    useTimeZone("America/New_York");
    let queryClient: QueryClient;

    const createWrapper =
        () =>
        ({ children }: { children: React.ReactNode }) =>
            createElement(QueryClientProvider, { client: queryClient }, children);

    beforeEach(() => {
        vi.clearAllMocks();
        mockSearchListings.mockReset();
        mockPreferences.currency = "EUR";
        queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        mockGetErrorMessage.mockReturnValue("Unknown error");
        mockSearchListings.mockResolvedValue({
            data: { items: [], size: 0 },
            error: null,
        });
    });

    it("serializes deep ranges, repeated arrays, and the complete FX cursor as one value", () => {
        const cursor = { fxRateId: "fx_abc", searchAfter: ["score", "pl_123", 17] };
        const query = createQuerySerializer()({
            productQuery: ["antique", "vase"],
            listingSourceId: ["ls_1", "ls_2"],
            price: { min: 1000, max: 2000 },
            created: { min: "2026-01-01T00:00:00.000Z" },
            availability: ["IN_STOCK", "RESERVED"],
            searchAfter: JSON.stringify(cursor),
        });

        expect(query).toContain("price[min]=1000");
        expect(query).toContain("price[max]=2000");
        const params = new URLSearchParams(query);
        expect(params.getAll("productQuery")).toEqual(["antique", "vase"]);
        expect(params.getAll("listingSourceId")).toEqual(["ls_1", "ls_2"]);
        expect(params.get("created[min]")).toBe("2026-01-01T00:00:00.000Z");
        expect(params.get("searchAfter")).toBe(JSON.stringify(cursor));
    });

    it("sends canonical listing filters and maps a nullable total", async () => {
        const args: SearchFilterArguments = {
            q: "antique vase",
            queryTerms: ["antique", "vase"],
            enhancedSearchDescription: "blue porcelain",
            excludeProductId: ["pl_123"],
            listingSourceId: ["ls_1", "ls_2"],
            excludeListingSourceId: ["ls_3"],
            priceFrom: 10,
            priceTo: 20,
            availability: ["IN_STOCK", "RESERVED"],
            // Calendar days as the date picker and URL parsing hold them: local midnight.
            creationDateFrom: new Date(2024, 0, 1),
            creationDateTo: new Date(2024, 11, 31),
            updateDateFrom: new Date(2025, 0, 1),
            updateDateTo: new Date(2025, 5, 30),
            auctionDateFrom: new Date(2026, 0, 1),
            auctionDateTo: new Date(2026, 1, 1),
            orderability: ["NOT_ORDERABLE"],
            includeUnspecifiedAvailability: false,
            sortField: "CREATION_DATE",
            sortOrder: "ASC",
        };

        const { result } = renderHook(() => useSearch(args), { wrapper: createWrapper() });
        await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));

        const query = mockSearchListings.mock.calls[0][0].query;
        expect(query).toMatchObject({
            language: "de",
            currency: "EUR",
            productQuery: ["antique", "vase"],
            enhancedSearchDescription: "blue porcelain",
            excludeProductListingId: ["pl_123"],
            listingSourceId: ["ls_1", "ls_2"],
            excludeListingSourceId: ["ls_3"],
            size: 30,
            sort: "created",
            order: "asc",
            price: { min: 1000, max: 2000 },
            availability: ["IN_STOCK", "RESERVED"],
            // Whole New York days; each range includes its last day.
            created: { min: "2024-01-01T05:00:00.000Z", max: "2025-01-01T04:59:59.999Z" },
            updated: { min: "2025-01-01T05:00:00.000Z", max: "2025-07-01T03:59:59.999Z" },
            // `lotBiddingOpens` has an exclusive maximum: the start of the next day.
            lotBiddingOpens: { min: "2026-01-01T05:00:00.000Z", max: "2026-02-02T05:00:00.000Z" },
            orderability: ["NOT_ORDERABLE"],
            includeUnspecifiedAvailability: false,
        });
        expect(query).not.toHaveProperty("state");
        expect(query).not.toHaveProperty("shopName");
        expect(query).not.toHaveProperty("sellerName");
        expect(query).not.toHaveProperty("shopType");
        expect(result.current.data?.pages[0]?.total).toBeUndefined();
    });

    it("preserves the complete FX cursor unchanged through a page chain", async () => {
        const cursor = { fxRateId: "fx_abc", searchAfter: ["score", "pl_123", 17] };
        mockSearchListings
            .mockResolvedValueOnce({
                data: { items: [], size: 30, searchAfter: cursor },
                error: null,
            })
            .mockResolvedValueOnce({
                data: { items: [], size: 0 },
                error: null,
            });

        const { result } = renderHook(() => useSearch({ q: "vase" }), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data?.pages[0]?.searchAfter).toEqual(cursor);

        await result.current.fetchNextPage();

        await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(2));
        expect(mockSearchListings.mock.calls[1]?.[0].query.searchAfter).toBe(
            JSON.stringify(cursor),
        );
    });

    it("sends zero-exponent KRW price bounds without minor-unit scaling", async () => {
        mockPreferences.currency = "KRW";

        renderHook(() => useSearch({ q: "vase", priceFrom: 12345, priceTo: 99999 }), {
            wrapper: createWrapper(),
        });
        await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));

        const query = mockSearchListings.mock.calls[0][0].query;
        expect(query.currency).toBe("KRW");
        expect(query.price).toEqual({ min: 12345, max: 99999 });
    });

    it.each([
        ["SEK", 123.45, 12345],
        ["HUF", 123.45, 12345],
        ["TWD", 0.1, 10],
    ])("scales %s price bounds by 100 into integer minor units", async (currency, from, min) => {
        mockPreferences.currency = currency;

        renderHook(() => useSearch({ q: "vase", priceFrom: from }), { wrapper: createWrapper() });
        await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));

        const query = mockSearchListings.mock.calls[0][0].query;
        expect(query.currency).toBe(currency);
        expect(query.price).toEqual({ min, max: undefined });
        expect(Number.isInteger(query.price.min)).toBe(true);
    });

    it("restarts pagination without the previous currency's cursor when the currency changes", async () => {
        const eurCursor = { fxRateId: "fx_eur", searchAfter: ["score", "pl_123", 17] };
        mockSearchListings.mockImplementation(async ({ query }) => ({
            data: {
                items: [],
                size: 30,
                searchAfter: query.currency === "EUR" ? eurCursor : null,
            },
            error: null,
        }));

        const { result, rerender } = renderHook(() => useSearch({ q: "vase", priceFrom: 10 }), {
            wrapper: createWrapper(),
        });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data?.pages[0]?.searchAfter).toEqual(eurCursor);

        mockPreferences.currency = "SEK";
        rerender();

        await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(2));
        const sekQuery = mockSearchListings.mock.calls[1]?.[0].query;
        expect(sekQuery.currency).toBe("SEK");
        expect(sekQuery.searchAfter).toBeUndefined();
        expect(sekQuery.price).toEqual({ min: 1000, max: undefined });

        await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
        expect(result.current.data?.pages[0]?.searchAfter).toBeUndefined();
        expect(
            queryClient
                .getQueryCache()
                .findAll({ queryKey: ["productListings", "search"] })
                .map((q) => q.queryKey[4]),
        ).toEqual(["EUR", "SEK"]);
    });

    it("maps API errors to the internal error message", async () => {
        mockSearchListings.mockResolvedValueOnce({ data: null, error: { message: "api failure" } });
        mockGetErrorMessage.mockReturnValue("Mapped API Error");

        const { result } = renderHook(() => useSearch({ q: "test" }), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.message).toBe("Mapped API Error");
    });

    describe("location", () => {
        const origin = {
            status: "ready" as const,
            point: { latitude: 51.3397, longitude: 12.3731 },
            label: "Home",
            key: "address:useraddress_01:3",
        };
        const distanceArgs: SearchFilterArguments = {
            q: "commode",
            sortField: "RELEVANCE",
            sortOrder: "DESC",
            location: {
                kind: "DISTANCE",
                near: { kind: "SEARCH_LOCATION" },
                radius: { amount: 50, unit: "KILOMETERS" },
                distanceOrder: "ASC",
            },
        };

        it("sends the distance predicate as a deep object and replaces the ordinary sort", async () => {
            renderHook(() => useSearch(distanceArgs, origin), { wrapper: createWrapper() });
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));

            const options = mockSearchListings.mock.calls[0][0];
            expect(options.query).not.toHaveProperty("sort");
            expect(options.query).not.toHaveProperty("order");
            expect(options.query.geography).toEqual({
                origin: { latitude: 51.3397, longitude: 12.3731 },
                radius: { amount: 50, unit: "KILOMETERS" },
                mode: "APPROXIMATE",
                distanceOrder: "ASC",
            });
            const serialized = options.querySerializer(options.query);
            expect(serialized).toContain("geography[origin][latitude]=51.3397");
            expect(serialized).toContain("geography[radius][unit]=KILOMETERS");
        });

        it("names the starting point in the query key by reference, never by coordinates", async () => {
            renderHook(() => useSearch(distanceArgs, origin), { wrapper: createWrapper() });
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));

            const keys = JSON.stringify(
                queryClient
                    .getQueryCache()
                    .getAll()
                    .map((q) => q.queryKey),
            );
            expect(keys).toContain("address:useraddress_01:3");
            expect(keys).not.toContain("51.3397");
            expect(keys).not.toContain("12.3731");
        });

        it("waits while the starting point loads", async () => {
            renderHook(() => useSearch(distanceArgs, { status: "loading" }), {
                wrapper: createWrapper(),
            });
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(mockSearchListings).not.toHaveBeenCalled();
        });

        it("searches without the distance limit and with the ordinary sort when there is no starting point", async () => {
            renderHook(
                () => useSearch(distanceArgs, { status: "unavailable", problem: "currentNotKept" }),
                { wrapper: createWrapper() },
            );
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));
            const query = mockSearchListings.mock.calls[0][0].query;
            expect(query).not.toHaveProperty("geography");
            expect(query).toMatchObject({ sort: "score", order: "desc" });
        });

        it("sends a region search as code sets", async () => {
            renderHook(
                () =>
                    useSearch({
                        q: "",
                        location: {
                            kind: "REGION",
                            countries: [],
                            subdivisions: ["DE-SN"] as never,
                        },
                    }),
                { wrapper: createWrapper() },
            );
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));
            expect(mockSearchListings.mock.calls[0][0].query.geography).toEqual({
                subdivisions: ["DE-SN"],
            });
        });

        it("marks a rejected location predicate", async () => {
            mockSearchListings.mockResolvedValue({
                data: undefined,
                error: { status: 400, source: { field: "geography[radius]", type: "QUERY" } },
            });
            const { result } = renderHook(() => useSearch(distanceArgs, origin), {
                wrapper: createWrapper(),
            });
            await waitFor(() => expect(result.current.isError).toBe(true));
            expect(result.current.error).toBeInstanceOf(GeographySearchError);
        });
    });
    describe("shipping", () => {
        const shipping: ShippingSearch = {
            country: "FR" as CountryCode,
            referenceRelease: "iso-codes-4.20.1",
            interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
            service: "standard",
            maximumPerItem: { amount: 4000, currency: "GBP" },
            collectionOffered: true,
        };

        it("sends the whole predicate as a nested deep object, apart from the display currency", async () => {
            mockPreferences.currency = "USD";
            renderHook(() => useSearch({ q: "commode", shipping }), {
                wrapper: createWrapper(),
            });
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));

            const options = mockSearchListings.mock.calls[0][0];
            expect(options.query.currency).toBe("USD");
            expect(options.query.shipping).toEqual({
                destination: { kind: "COUNTRY", country: "FR" },
                referenceRelease: "iso-codes-4.20.1",
                interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
                service: "standard",
                maximumPerItem: { amount: 4000, currency: "GBP" },
                collectionOffered: true,
            });
            const params = new URLSearchParams(options.querySerializer(options.query));
            expect(params.get("shipping[destination][kind]")).toBe("COUNTRY");
            expect(params.get("shipping[destination][country]")).toBe("FR");
            expect(params.get("shipping[maximumPerItem][amount]")).toBe("4000");
            expect(params.get("shipping[maximumPerItem][currency]")).toBe("GBP");
            expect(params.get("shipping[interpretation]")).toBe("WHOLE_COUNTRY_PER_ITEM_FX_V1");
            expect(params.get("shipping[collectionOffered]")).toBe("true");
            expect(params.has("shipping")).toBe(false);
        });

        it("sends no shipping member without a predicate", async () => {
            renderHook(() => useSearch({ q: "commode" }), { wrapper: createWrapper() });
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));
            const options = mockSearchListings.mock.calls[0][0];
            expect(options.query).not.toHaveProperty("shipping");
            expect(options.querySerializer(options.query)).not.toContain("shipping");
        });

        it("sends a pick-up-only predicate without a destination", async () => {
            renderHook(
                () =>
                    useSearch({
                        q: "",
                        shipping: {
                            referenceRelease: "iso-codes-4.20.1",
                            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
                            collectionOffered: true,
                        },
                    }),
                { wrapper: createWrapper() },
            );
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));
            expect(mockSearchListings.mock.calls[0][0].query.shipping).toEqual({
                referenceRelease: "iso-codes-4.20.1",
                interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
                collectionOffered: true,
            });
        });

        it("keys the cache by every predicate member, so a change restarts pagination", async () => {
            const { rerender } = renderHook(({ args }) => useSearch(args), {
                wrapper: createWrapper(),
                initialProps: { args: { q: "commode", shipping } as SearchFilterArguments },
            });
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(1));
            rerender({
                args: {
                    q: "commode",
                    shipping: { ...shipping, maximumPerItem: { amount: 4001, currency: "GBP" } },
                },
            });
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(2));
            expect(mockSearchListings.mock.calls[1][0].query.searchAfter).toBeUndefined();
            const keys = queryClient
                .getQueryCache()
                .getAll()
                .map((query) => JSON.stringify(query.queryKey));
            expect(keys).toHaveLength(2);
            expect(keys.some((key) => key.includes("4001"))).toBe(true);
        });

        it("keeps the first page's FX cursor when loading the next page", async () => {
            const cursor = { fxRateId: "fx_pinned", searchAfter: ["score", "pl_9"] };
            mockSearchListings.mockResolvedValueOnce({
                data: { items: [], size: 30, searchAfter: cursor },
                error: null,
            });
            const { result } = renderHook(() => useSearch({ q: "commode", shipping }), {
                wrapper: createWrapper(),
            });
            await waitFor(() => expect(result.current.hasNextPage).toBe(true));
            await result.current.fetchNextPage();
            await waitFor(() => expect(mockSearchListings).toHaveBeenCalledTimes(2));
            const next = mockSearchListings.mock.calls[1][0].query;
            expect(JSON.parse(next.searchAfter)).toEqual(cursor);
            expect(next.shipping.maximumPerItem).toEqual({ amount: 4000, currency: "GBP" });
        });

        it("marks a rejected shipping predicate", async () => {
            mockSearchListings.mockResolvedValue({
                data: undefined,
                error: {
                    status: 400,
                    source: { field: "shipping[maximumPerItem]", type: "QUERY" },
                },
            });
            const { result } = renderHook(() => useSearch({ q: "", shipping }), {
                wrapper: createWrapper(),
            });
            await waitFor(() => expect(result.current.isError).toBe(true));
            expect(result.current.error).toBeInstanceOf(ShippingSearchError);
        });
    });
});
