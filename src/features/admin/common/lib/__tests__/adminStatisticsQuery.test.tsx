import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import {
    searchFilterOverviewFixture,
    userOverviewFixture,
    watchlistOverviewFixture,
} from "@/data/internal/admin/__tests__/adminActivityFixtures.ts";
import {
    listingSourceOverviewFixture,
    productListingOverviewFixture,
} from "@/data/internal/admin/__tests__/adminStatisticsFixtures.ts";
import {
    useAdminSearchFilterOverview,
    useAdminWatchlistOverview,
} from "@/features/admin/activity/api/useAdminActivityOverviews.ts";
import { useAdminListingSourceOverview } from "@/features/admin/listing-source-management/api/useAdminListingSourceOverview.ts";
import { ADMIN_OVERVIEW_QUERY_KEY } from "@/features/admin/overview/api/useAdminOverview.ts";
import { useAdminProductListingOverview } from "@/features/admin/product-listing-management/api/useAdminProductListingOverview.ts";
import { useAdminUserOverview } from "@/features/admin/user-management/api/useAdminUserOverview.ts";
import {
    ADMIN_STATISTICS_QUERY_KEYS,
    type AdminStatisticsRequestError,
} from "../adminStatisticsQuery.ts";

const api = vi.hoisted(() => ({
    sources: vi.fn(),
    listings: vi.fn(),
    users: vi.fn(),
    searchFilters: vi.fn(),
    watchlist: vi.fn(),
}));
vi.mock("@/client", () => ({
    getAdminListingSourceOverview: api.sources,
    getAdminProductListingOverview: api.listings,
    getAdminUserOverview: api.users,
    getAdminSearchFilterOverview: api.searchFilters,
    getAdminWatchlistOverview: api.watchlist,
}));

const ok = (data: unknown) => ({ data, response: { status: 200, ok: true } });
const failure = (status: number) => ({
    error: { status, title: "Problem", error: "PROBLEM", detail: "internal detail" },
    response: { status, ok: false },
});

describe("admin statistics queries", () => {
    let client: QueryClient;
    const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children);

    beforeEach(() => {
        vi.clearAllMocks();
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    });

    it("reads each section's endpoint without browser caching and maps it", async () => {
        api.sources.mockResolvedValue(ok(listingSourceOverviewFixture));
        api.listings.mockResolvedValue(ok(productListingOverviewFixture));

        const sources = renderHook(() => useAdminListingSourceOverview(), { wrapper });
        const listings = renderHook(() => useAdminProductListingOverview(), { wrapper });

        await waitFor(() => expect(sources.result.current.isSuccess).toBe(true));
        await waitFor(() => expect(listings.result.current.isSuccess).toBe(true));
        for (const call of [api.sources, api.listings]) {
            expect(call).toHaveBeenCalledTimes(1);
            expect(call).toHaveBeenCalledWith(
                expect.objectContaining({ cache: "no-store", signal: expect.any(AbortSignal) }),
            );
        }
        expect(sources.result.current.data?.sources.total).toBe(1927);
        expect(listings.result.current.data?.measurement).toBe("EXACT");
    });

    it("reads the user, saved-search and watchlist endpoints the same way", async () => {
        api.users.mockResolvedValue(ok(userOverviewFixture));
        api.searchFilters.mockResolvedValue(ok(searchFilterOverviewFixture));
        api.watchlist.mockResolvedValue(ok(watchlistOverviewFixture));

        const users = renderHook(() => useAdminUserOverview(), { wrapper });
        const searchFilters = renderHook(() => useAdminSearchFilterOverview(), { wrapper });
        const watchlist = renderHook(() => useAdminWatchlistOverview(), { wrapper });

        await waitFor(() => expect(users.result.current.isSuccess).toBe(true));
        await waitFor(() => expect(searchFilters.result.current.isSuccess).toBe(true));
        await waitFor(() => expect(watchlist.result.current.isSuccess).toBe(true));
        for (const call of [api.users, api.searchFilters, api.watchlist]) {
            expect(call).toHaveBeenCalledWith(
                expect.objectContaining({ cache: "no-store", signal: expect.any(AbortSignal) }),
            );
        }
        expect(users.result.current.data?.accounts.total).toBe(12480);
        expect(searchFilters.result.current.data?.filters.total).toBe(5604);
        expect(watchlist.result.current.data?.entries.total).toBe(21904);

        // Their keys sit under the overview's, so overview invalidations refresh them too.
        await client.invalidateQueries({ queryKey: ADMIN_OVERVIEW_QUERY_KEY });
        expect(api.users).toHaveBeenCalledTimes(2);
        expect(api.searchFilters).toHaveBeenCalledTimes(2);
        expect(api.watchlist).toHaveBeenCalledTimes(2);
    });

    it("refreshes when the overview's aggregates are invalidated", async () => {
        api.sources.mockResolvedValue(ok(listingSourceOverviewFixture));
        api.listings.mockResolvedValue(ok(productListingOverviewFixture));
        const sources = renderHook(() => useAdminListingSourceOverview(), { wrapper });
        const listings = renderHook(() => useAdminProductListingOverview(), { wrapper });
        await waitFor(() => expect(sources.result.current.isSuccess).toBe(true));
        await waitFor(() => expect(listings.result.current.isSuccess).toBe(true));

        await client.invalidateQueries({ queryKey: ADMIN_OVERVIEW_QUERY_KEY });

        expect(api.sources).toHaveBeenCalledTimes(2);
        expect(api.listings).toHaveBeenCalledTimes(2);
        expect(
            client.getQueryData([...ADMIN_STATISTICS_QUERY_KEYS.listingSources, 30]),
        ).toBeDefined();
    });

    it.each([
        [401, "adminStatistics.errors.forbidden", true],
        [403, "adminStatistics.errors.forbidden", true],
        [503, "adminStatistics.errors.unavailable", false],
        [500, "adminStatistics.errors.requestFailed", false],
    ])("maps a %i response to fixed localized copy", async (status, key, forbidden) => {
        api.sources.mockResolvedValue(failure(status));

        const { result } = renderHook(() => useAdminListingSourceOverview(), { wrapper });

        await waitFor(() => expect(result.current.isError).toBe(true));
        const error = result.current.error as AdminStatisticsRequestError;
        expect(error.message).toBe(testI18n.t(key));
        expect(error.message).not.toContain("internal detail");
        expect(error.forbidden).toBe(forbidden);
    });

    it("treats a response it cannot read as a failed request", async () => {
        api.listings.mockResolvedValue(ok({ ...productListingOverviewFixture, schemaVersion: 2 }));

        const { result } = renderHook(() => useAdminProductListingOverview(), { wrapper });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error?.message).toBe(
            testI18n.t("adminStatistics.errors.requestFailed"),
        );
    });
});
