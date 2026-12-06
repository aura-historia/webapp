import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";
import { ADMIN_STATISTICS_QUERY_KEYS } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { Route as SavedSearchesIndex } from "@/routes/$lng._auth.admin.saved-searches.index.tsx";
import { Route as SavedSearchesStatistics } from "@/routes/$lng._auth.admin.saved-searches.statistics.tsx";
import { Route as UsersStatistics } from "@/routes/$lng._auth.admin.users.statistics.tsx";
import { Route as WatchlistIndex } from "@/routes/$lng._auth.admin.watchlist.index.tsx";
import { Route as WatchlistStatistics } from "@/routes/$lng._auth.admin.watchlist.statistics.tsx";

vi.mock("../AdminSearchFilterStatisticsPage.tsx", () => ({
    AdminSearchFilterStatisticsPage: () => null,
}));
vi.mock("@/features/admin/search-filter-management/pages/AdminSearchFiltersPage.tsx", () => ({
    AdminSearchFiltersPage: () => null,
}));
vi.mock("../AdminWatchlistStatisticsPage.tsx", () => ({
    AdminWatchlistStatisticsPage: () => null,
}));
vi.mock("@/features/admin/user-management/pages/AdminUserStatisticsPage.tsx", () => ({
    AdminUserStatisticsPage: () => null,
}));

type Loader = (args: {
    deps: { historyDays: number };
    cause?: "enter" | "stay";
    context: { queryClient: QueryClient };
    params: { lng: string };
}) => Promise<void>;

function redirectOf(route: { options: { beforeLoad?: unknown } }) {
    const beforeLoad = route.options.beforeLoad as (args: { params: { lng: string } }) => void;
    try {
        beforeLoad({ params: { lng: "en" } });
    } catch (thrown) {
        if (isRedirect(thrown)) return thrown.options;
        throw thrown;
    }
    throw new Error("Expected a redirect");
}

describe("admin activity and user statistics routes", () => {
    it("serves the statistics views under the authenticated admin route", () => {
        const routeTree = readFileSync(resolve(process.cwd(), "src/routeTree.gen.ts"), "utf8");

        for (const path of [
            "/$lng/admin/users/",
            "/$lng/admin/users/statistics",
            "/$lng/admin/saved-searches/",
            "/$lng/admin/saved-searches/statistics",
            "/$lng/admin/watchlist/",
            "/$lng/admin/watchlist/statistics",
        ]) {
            expect(routeTree).toContain(`fullPath: '${path}'`);
        }
    });

    it("serves the saved-search directory at the bare path (#1460)", () => {
        expect(SavedSearchesIndex.options.beforeLoad).toBeUndefined();
        const validate = SavedSearchesIndex.options.validateSearch as (
            search: Record<string, unknown>,
        ) => unknown;
        expect(validate({ userId: "usr_1", state: "ACTIVE", searchAfter: "cursor" })).toEqual({
            userId: "usr_1",
            state: "ACTIVE",
        });
    });

    it("sends the bare watchlist path to its statistics", () => {
        expect(redirectOf(WatchlistIndex)).toMatchObject({
            to: "/$lng/admin/watchlist/statistics",
            params: { lng: "en" },
            replace: true,
        });
    });

    it.each([
        ["users", UsersStatistics, ADMIN_STATISTICS_QUERY_KEYS.users],
        ["saved searches", SavedSearchesStatistics, ADMIN_STATISTICS_QUERY_KEYS.searchFilters],
        ["watchlist", WatchlistStatistics, ADMIN_STATISTICS_QUERY_KEYS.watchlist],
    ])("prefetches the %s statistics", async (_name, route, queryKey) => {
        const queryClient = new QueryClient();
        const prefetch = vi.spyOn(queryClient, "prefetchQuery").mockResolvedValue(undefined);

        await (route.options.loader as unknown as Loader)({
            context: { queryClient },
            deps: { historyDays: 90 },
            params: { lng: "en" },
        });

        // The range from the URL is part of the key, so each range is its own read.
        expect(prefetch).toHaveBeenCalledWith(
            expect.objectContaining({ queryKey: [...queryKey, 90] }),
        );
    });

    it("does not hold back a range change on the same page until the read arrives", async () => {
        const queryClient = new QueryClient();
        const prefetch = vi.spyOn(queryClient, "prefetchQuery").mockResolvedValue(undefined);

        const result = await (UsersStatistics.options.loader as unknown as Loader)({
            context: { queryClient },
            deps: { historyDays: 365 },
            params: { lng: "en" },
            cause: "stay",
        });

        // The read still starts, so the placeholder can give way to it.
        expect(prefetch).toHaveBeenCalledTimes(1);
        expect(result).toBeUndefined();
    });
});
