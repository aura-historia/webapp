import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    PublicListingSourceCoverageData,
    PublicListingSourceData,
    PublicListingSourceSearchCollectionData,
} from "@/client";
import { client } from "@/client/client.gen.ts";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import { InvalidListingSourceCoverageError } from "@/data/internal/shop/ListingSourceCoverage.ts";
import {
    normalizeProviderDirectoryFilters,
    PROVIDER_DIRECTORY_PAGE_SIZE,
    providerCoverageQueryOptions,
    providerDirectoryListQueryOptions,
    providerDirectoryQueryKeys,
    useProviderCoverage,
    useProviderDirectoryList,
} from "../providerDirectoryQueries.ts";

const DE = "DE" as CountryCode;
const DE_BY = "DE-BY" as SubdivisionCode;

const source: PublicListingSourceData = {
    listingSourceId: "ls_01TESTSOURCE",
    listingSourceSlugId: "antique-store",
    name: "Antique Store",
    type: "DEALER",
    country: "DE",
    subdivision: "DE-BY",
    operator: { name: "Antique Operator", partner: false },
};

const coverage: PublicListingSourceCoverageData = {
    asOf: "2026-12-08T12:00:00Z",
    total: { dealers: 1, auctionHouses: 0, marketplaces: 0, auctionPlatforms: 0 },
    withoutCountry: { dealers: 0, auctionHouses: 0, marketplaces: 0, auctionPlatforms: 0 },
    byCountry: [
        {
            country: "DE",
            sources: { dealers: 1, auctionHouses: 0, marketplaces: 0, auctionPlatforms: 0 },
            withoutSubdivision: {
                dealers: 0,
                auctionHouses: 0,
                marketplaces: 0,
                auctionPlatforms: 0,
            },
            bySubdivision: [
                {
                    subdivision: "DE-BY",
                    sources: { dealers: 1, auctionHouses: 0, marketplaces: 0, auctionPlatforms: 0 },
                },
            ],
        },
    ],
};

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();
const requestedUrls = () => fetchMock.mock.calls.map(([request]) => new URL(request.url));

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": status < 400 ? "application/json" : "application/problem+json" },
    });
}

function page(
    items: PublicListingSourceData[],
    total: number,
    searchAfter?: string,
): PublicListingSourceSearchCollectionData {
    return { items, size: items.length, total, ...(searchAfter ? { searchAfter } : {}) };
}

let queryClient: QueryClient;
const originalConfig = client.getConfig();

function wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
    fetchMock.mockReset();
    client.setConfig({ baseUrl: "https://api.test", fetch: fetchMock as typeof fetch });
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
    client.setConfig({ baseUrl: originalConfig.baseUrl, fetch: originalConfig.fetch });
    queryClient.clear();
});

describe("normalizeProviderDirectoryFilters", () => {
    it("keeps types once each in a fixed order", () => {
        expect(
            normalizeProviderDirectoryFilters({
                types: ["MARKETPLACE", "DEALER", "MARKETPLACE"],
            }),
        ).toEqual({ types: ["DEALER", "MARKETPLACE"] });
    });

    it("drops a type filter that chooses none or every type, and a blank query", () => {
        expect(normalizeProviderDirectoryFilters({ types: [], query: "  " })).toEqual({});
        expect(
            normalizeProviderDirectoryFilters({
                types: ["AUCTION_PLATFORM", "MARKETPLACE", "AUCTION_HOUSE", "DEALER"],
            }),
        ).toEqual({});
    });

    it("keeps the place and trims and collapses the query text as the API does", () => {
        expect(
            normalizeProviderDirectoryFilters({
                country: DE,
                subdivision: DE_BY,
                query: " Alte \t Meister ",
            }),
        ).toEqual({ country: DE, subdivision: DE_BY, query: "Alte Meister" });
    });
});

describe("providerDirectoryQueryKeys", () => {
    it("share one entry for equal directories and include the page size", () => {
        expect(
            providerDirectoryQueryKeys.list({ types: ["DEALER", "AUCTION_HOUSE"], query: "" }),
        ).toEqual(providerDirectoryQueryKeys.list({ types: ["AUCTION_HOUSE", "DEALER"] }));
        expect(providerDirectoryQueryKeys.list({ country: DE })).toEqual([
            "providerDirectory",
            "list",
            { country: "DE", size: PROVIDER_DIRECTORY_PAGE_SIZE },
        ]);
    });

    it("keep every directory query under one root", () => {
        for (const key of [
            providerDirectoryQueryKeys.list({}),
            providerDirectoryQueryKeys.lists(),
            providerDirectoryQueryKeys.coverage(),
        ]) {
            expect(key.slice(0, 1)).toEqual(providerDirectoryQueryKeys.all);
        }
    });
});

describe("providerDirectoryListQueryOptions", () => {
    it("requests only monitored sources with the filters as the API expects them", async () => {
        fetchMock.mockResolvedValueOnce(json(page([source], 1)));

        await queryClient.fetchInfiniteQuery(
            providerDirectoryListQueryOptions({
                types: ["AUCTION_HOUSE", "DEALER"],
                country: DE,
                subdivision: DE_BY,
                query: "Antik",
            }),
        );

        const [url] = requestedUrls();
        expect(url.pathname).toBe("/v1/listing-sources");
        expect(url.searchParams.get("ingested")).toBe("true");
        expect(url.searchParams.getAll("type")).toEqual(["DEALER", "AUCTION_HOUSE"]);
        expect(url.searchParams.get("country")).toBe("DE");
        expect(url.searchParams.get("subdivision")).toBe("DE-BY");
        expect(url.searchParams.get("query")).toBe("Antik");
        expect(url.searchParams.get("size")).toBe(String(PROVIDER_DIRECTORY_PAGE_SIZE));
        expect(url.searchParams.has("searchAfter")).toBe(false);
    });

    it("sends no credentials, so signed-in visitors get the shared public response", async () => {
        client.setConfig({ auth: () => "signed-in-token" });
        fetchMock.mockResolvedValueOnce(json(page([source], 1)));

        try {
            await queryClient.fetchInfiniteQuery(providerDirectoryListQueryOptions({}));
        } finally {
            client.setConfig({ auth: originalConfig.auth });
        }

        expect(fetchMock.mock.calls[0][0].headers.has("Authorization")).toBe(false);
    });

    it("maps pages for components and follows the opaque continuation", async () => {
        fetchMock
            .mockResolvedValueOnce(json(page([source], 2, "opaque/cursor")))
            .mockResolvedValueOnce(json(page([{ ...source, listingSourceSlugId: "second" }], 2)));

        const { result } = renderHook(() => useProviderDirectoryList({ country: DE }), {
            wrapper,
        });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(result.current.data?.pages[0]).toMatchObject({
            total: 2,
            searchAfter: "opaque/cursor",
            sources: [
                { slugId: "antique-store", type: "DEALER", country: "DE", subdivision: "DE-BY" },
            ],
        });
        expect(result.current.hasNextPage).toBe(true);

        await act(async () => {
            await result.current.fetchNextPage();
        });

        await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
        expect(requestedUrls()[1].searchParams.get("searchAfter")).toBe("opaque/cursor");
        expect(requestedUrls()[1].searchParams.get("country")).toBe("DE");
        expect(result.current.data?.pages.map((item) => item.sources[0].slugId)).toEqual([
            "antique-store",
            "second",
        ]);
        expect(result.current.hasNextPage).toBe(false);
    });

    it("reuses what a route loader fetched instead of requesting it again", async () => {
        fetchMock.mockResolvedValueOnce(json(page([source], 1)));
        const loaded = await queryClient.ensureInfiniteQueryData(
            providerDirectoryListQueryOptions({ types: ["DEALER"] }),
        );

        const { result } = renderHook(() => useProviderDirectoryList({ types: ["DEALER"] }), {
            wrapper,
        });

        expect(loaded.pages[0]).toEqual(page([source], 1));
        expect(result.current.data?.pages[0].sources[0].slugId).toBe("antique-store");
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("throws the API problem", async () => {
        fetchMock.mockResolvedValueOnce(json({ status: 400, title: "Bad Request" }, 400));

        await expect(
            queryClient.fetchInfiniteQuery(providerDirectoryListQueryOptions({})),
        ).rejects.toMatchObject({ status: 400 });
    });
});

describe("providerCoverageQueryOptions", () => {
    it("reads the coverage without query parameters and maps it for components", async () => {
        fetchMock.mockResolvedValueOnce(json(coverage));

        const { result } = renderHook(() => useProviderCoverage(), { wrapper });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const [url] = requestedUrls();
        expect(url.pathname).toBe("/v1/listing-sources/coverage");
        expect(url.search).toBe("");
        expect(result.current.data?.asOf).toEqual(new Date("2026-12-08T12:00:00Z"));
        expect(result.current.data?.byCountry[0].bySubdivision[0].subdivision).toBe("DE-BY");
    });

    it("keeps the response body in the cache, which a loader shares with the page", async () => {
        fetchMock.mockResolvedValueOnce(json(coverage));

        expect(await queryClient.ensureQueryData(providerCoverageQueryOptions())).toEqual(coverage);

        const { result } = renderHook(() => useProviderCoverage(), { wrapper });
        expect(result.current.data?.total.total).toBe(1);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("reports an unreadable snapshot as the query's error", async () => {
        fetchMock.mockResolvedValueOnce(
            json({ ...coverage, total: { ...coverage.total, dealers: 2 } }),
        );

        const { result } = renderHook(() => useProviderCoverage(), { wrapper });
        await waitFor(() => expect(result.current.isError).toBe(true));

        expect(result.current.error).toBeInstanceOf(InvalidListingSourceCoverageError);
    });
});
