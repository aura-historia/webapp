import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import { mapToAdminSearchFilterOverview } from "@/data/internal/admin/AdminSearchFilterOverview.ts";
import { mapToAdminWatchlistOverview } from "@/data/internal/admin/AdminWatchlistOverview.ts";
import {
    searchFilterOverviewFixture,
    watchlistOverviewFixture,
} from "@/data/internal/admin/__tests__/adminActivityFixtures.ts";
import { AdminStatisticsRequestError } from "@/features/admin/common/lib/adminStatisticsQuery.ts";
import { AdminSearchFilterStatisticsPage } from "../AdminSearchFilterStatisticsPage.tsx";
import { AdminWatchlistStatisticsPage } from "../AdminWatchlistStatisticsPage.tsx";

const api = vi.hoisted(() => ({
    useAdminSearchFilterOverview: vi.fn(),
    useAdminWatchlistOverview: vi.fn(),
}));
// The switch needs a router; AdminSectionViews.test.tsx covers its links.
vi.mock("@/features/admin/common/components/AdminSectionViews.tsx", () => ({
    AdminSectionViews: ({ section, current }: { section: string; current: string }) => (
        <nav aria-label="section views" data-section={section} data-current={current} />
    ),
}));
vi.mock("../../api/useAdminActivityOverviews.ts", () => ({
    useAdminSearchFilterOverview: api.useAdminSearchFilterOverview,
    useAdminWatchlistOverview: api.useAdminWatchlistOverview,
}));

const t = testI18n.t.bind(testI18n);
const asOf = Date.parse("2026-11-29T08:14:00Z");
const searchFilters = mapToAdminSearchFilterOverview(searchFilterOverviewFixture);
const watchlist = mapToAdminWatchlistOverview(watchlistOverviewFixture);

type QueryState = { data?: unknown; error?: unknown; refetch?: () => void };

function queryResult(state: QueryState) {
    return { data: undefined, error: null, refetch: vi.fn(), ...state };
}

function renderSearchFilters(state: QueryState) {
    api.useAdminSearchFilterOverview.mockReturnValue(queryResult(state));
    return render(
        <AdminSearchFilterStatisticsPage
            language="en"
            historySearch={{}}
            onHistorySearchChange={vi.fn()}
        />,
    );
}

function renderWatchlist(state: QueryState) {
    api.useAdminWatchlistOverview.mockReturnValue(queryResult(state));
    return render(
        <AdminWatchlistStatisticsPage
            language="en"
            historySearch={{}}
            onHistorySearchChange={vi.fn()}
        />,
    );
}

function region(titleKey: string) {
    // The History block shares a name with the matching runs' history panel; skip the block.
    const regions = screen
        .getAllByRole("region", { name: t(titleKey) })
        .filter((element) => element.id !== "history");
    expect(regions).toHaveLength(1);
    return regions[0];
}

function rowText(container: HTMLElement, label: string) {
    return within(container).getByText(label).closest("li, div")?.textContent;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Date, "now").mockReturnValue(asOf + 2 * 60 * 60 * 1000);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("AdminSearchFilterStatisticsPage", () => {
    it("titles the section with its Directory | Statistics switch", () => {
        renderSearchFilters({ data: searchFilters });

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: t("adminNavigation.items.savedSearches"),
            }),
        ).toBeTruthy();
        const views = screen.getByRole("navigation", { name: "section views" });
        expect(views.getAttribute("data-section")).toBe("saved-searches");
        expect(views.getAttribute("data-current")).toBe("statistics");
    });

    it("shows the live counts by state, evidence and criteria", () => {
        renderSearchFilters({ data: searchFilters });
        const filters = region("adminStatistics.searchFilters.heading");

        expect(within(filters).getByText(t("adminStatistics.live"))).toBeTruthy();
        expect(
            rowText(
                region("adminStatistics.activity.byState"),
                t("adminStatistics.activity.states.inactiveByRestrictedPlan"),
            ),
        ).toContain("318");
        expect(
            rowText(
                region("adminStatistics.searchFilters.policy"),
                t("adminStatistics.searchFilters.policies.enhancedTextAndFourImages"),
            ),
        ).toContain("300");
        const criteria = screen.getByRole("list", {
            name: t("adminStatistics.searchFilters.criteriaUsed"),
        });
        expect(within(criteria).getAllByRole("listitem")).toHaveLength(11);
        expect(
            rowText(criteria, t("adminStatistics.searchFilters.criteriaKeys.geography")),
        ).toContain("18.7%");
    });

    it("lists the mean, median, P90 and max of saved searches per user", () => {
        renderSearchFilters({ data: searchFilters });
        const list = screen.getByRole("list", { name: t("adminStatistics.searchFilters.perUser") });

        expect(
            within(list)
                .getAllByRole("definition")
                .map((cell) => cell.textContent),
        ).toEqual(["2.4", "2", "5", "25"]);
        expect(region("adminStatistics.activity.atQuota")).toHaveTextContent("412");
    });

    it("shows the latest run with its status, and says when there is none yet", () => {
        const withRun = renderSearchFilters({ data: searchFilters });
        const latest = region("adminStatistics.searchFilters.latestRun");
        expect(latest).toHaveTextContent(t("adminStatistics.searchFilters.runStatuses.COMPLETED"));
        expect(latest).toHaveTextContent("4,790");
        withRun.unmount();

        renderSearchFilters({
            data: mapToAdminSearchFilterOverview({
                ...searchFilterOverviewFixture,
                matching: { interruptedRunsLast30Days: 0 },
            }),
        });
        expect(screen.getByText(t("adminStatistics.searchFilters.noRun"))).toBeTruthy();
    });

    it("shows a running run beside the last completed window", () => {
        renderSearchFilters({
            data: mapToAdminSearchFilterOverview({
                ...searchFilterOverviewFixture,
                matching: {
                    latestRun: {
                        windowEnd: "2026-11-29T02:00:00Z",
                        status: "RUNNING",
                        filters: 4790,
                        failedFilters: 0,
                    },
                    lastCompletedRunWindowEnd: "2026-11-28T02:00:00Z",
                    interruptedRunsLast30Days: 0,
                },
            }),
        });

        expect(region("adminStatistics.searchFilters.latestRun")).toHaveTextContent(
            t("adminStatistics.searchFilters.runStatuses.RUNNING"),
        );
        expect(region("adminStatistics.searchFilters.runHistory")).toHaveTextContent(
            /Nov 28, 2026/,
        );
    });

    it("labels the stored match statistics with their time and shows feedback by evidence", () => {
        renderSearchFilters({ data: searchFilters });
        const matches = region("adminStatistics.searchFilters.matches");

        expect(within(matches).getByTitle(t("adminStatistics.calculatedHint"))).toHaveTextContent(
            /2 hr\. ago/,
        );
        expect(within(matches).queryByText(t("adminStatistics.stale"))).toBeNull();
        expect(region("adminStatistics.searchFilters.kept")).toHaveTextContent("186,420");
        expect(
            rowText(
                region("adminStatistics.searchFilters.feedback"),
                t("adminStatistics.searchFilters.feedbackKeys.negative"),
            ),
        ).toContain("1,388");
        expect(region("adminStatistics.searchFilters.feedbackByPolicy")).toHaveTextContent(
            `${t("adminStatistics.searchFilters.feedbackKeys.negative")} 2.2%`,
        );
    });

    it("says the matches are not calculated yet and still shows the live counts", () => {
        const { matchStatistics: _absent, ...withoutCalculation } = searchFilterOverviewFixture;
        renderSearchFilters({ data: mapToAdminSearchFilterOverview(withoutCalculation) });

        expect(
            within(region("adminStatistics.searchFilters.matches")).getByText(
                t("adminStatistics.notCalculated"),
            ),
        ).toBeTruthy();
        expect(screen.getByText("5,604")).toBeTruthy();
    });

    it("flags a calculation older than twelve hours", () => {
        vi.spyOn(Date, "now").mockReturnValue(asOf + 14 * 60 * 60 * 1000);
        renderSearchFilters({ data: searchFilters });

        expect(screen.getByText(t("adminStatistics.stale"))).toBeTruthy();
    });

    it("shows a loading state, then errors with Try again unless access is gone", async () => {
        const user = userEvent.setup();
        const loading = renderSearchFilters({});
        expect(screen.getByText(t("adminStatistics.searchFilters.loading"))).toBeTruthy();
        loading.unmount();

        const refetch = vi.fn();
        const failed = renderSearchFilters({
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.requestFailed"), 500),
            refetch,
        });
        await user.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(refetch).toHaveBeenCalledTimes(1);
        failed.unmount();

        renderSearchFilters({
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.forbidden"), 403),
        });
        expect(screen.queryByRole("button", { name: t("adminCommon.retry") })).toBeNull();
    });
});

describe("AdminWatchlistStatisticsPage", () => {
    it("shows entries, watched listings and the stored alerts", () => {
        renderWatchlist({ data: watchlist });

        expect(
            screen.getByRole("heading", { level: 1, name: t("adminNavigation.items.watchlist") }),
        ).toBeTruthy();
        expect(region("adminStatistics.watchlist.entries")).toHaveTextContent("21,904");
        expect(
            rowText(
                region("adminStatistics.watchlist.bySourceType"),
                t("adminStatistics.scopes.auctionHouse"),
            ),
        ).toContain("5,110");
        expect(region("adminStatistics.watchlist.byLifecycle")).toHaveTextContent(
            t("adminStatistics.watchlist.soldOrUnavailable", {
                count: 2388,
                value: "2,388",
            }).replace(/<\/?strong>/g, ""),
        );
        const table = screen.getByRole("table", {
            name: t("adminStatistics.watchlist.notifications"),
        });
        const price = within(table).getByRole("row", {
            name: new RegExp(t("adminStatistics.watchlist.priceChanged")),
        });
        expect(
            within(price)
                .getAllByRole("cell")
                .map((cell) => cell.textContent),
        ).toEqual(["212", "1,488", "6,120"]);
    });

    it("says the alerts are not calculated yet", () => {
        const { alerts: _absent, ...withoutCalculation } = watchlistOverviewFixture;
        renderWatchlist({ data: mapToAdminWatchlistOverview(withoutCalculation) });

        expect(
            within(region("adminStatistics.watchlist.alerts")).getByText(
                t("adminStatistics.notCalculated"),
            ),
        ).toBeTruthy();
        expect(
            screen.queryByRole("table", { name: t("adminStatistics.watchlist.notifications") }),
        ).toBeNull();
    });

    it("keeps earlier figures with an out-of-date line when a refresh fails", () => {
        renderWatchlist({
            data: watchlist,
            error: new AdminStatisticsRequestError(t("adminStatistics.errors.requestFailed"), 500),
        });

        expect(screen.getByRole("alert")).toHaveTextContent(t("adminStatistics.errors.outOfDate"));
        expect(screen.getByText("21,904")).toBeTruthy();
    });
});
