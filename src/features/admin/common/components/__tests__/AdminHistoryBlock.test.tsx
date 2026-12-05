import { renderHook, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import { mapToAdminSearchFilterOverview } from "@/data/internal/admin/AdminSearchFilterOverview.ts";
import { mapToAdminUserOverview } from "@/data/internal/admin/AdminUserOverview.ts";
import {
    searchFilterOverviewFixture,
    userOverviewFixture,
} from "@/data/internal/admin/__tests__/adminActivityFixtures.ts";
import type { AdminDailyUserStatistics } from "@/data/internal/admin/AdminDailyStatistics.ts";
import type { AdminHistory, AdminHistoryDay } from "@/data/internal/admin/AdminHistory.ts";
import { useStatisticsFormat } from "../AdminStatistics.tsx";
import {
    AdminHistoryBlock,
    type AdminHistoryBlockProps,
    type AdminHistoryFigure,
} from "../AdminHistoryBlock.tsx";
import { useSearchFilterHistoryFigures, useUserHistoryFigures } from "../AdminHistoryFigures.tsx";

const t = testI18n.t.bind(testI18n);
const history = mapToAdminUserOverview(userOverviewFixture).history;

function UserHistory(props: Partial<AdminHistoryBlockProps<AdminDailyUserStatistics>>) {
    const figures = useUserHistoryFigures();
    const format = useStatisticsFormat("en");
    return (
        <AdminHistoryBlock
            history={history}
            figures={figures}
            range={30}
            group="day"
            onRangeChange={vi.fn()}
            onGroupChange={vi.fn()}
            language="en"
            format={format}
            {...props}
        />
    );
}

function chart() {
    return screen.getByRole("slider");
}

describe("AdminHistoryBlock", () => {
    it("leads with the first figure and reads out its latest recorded day", () => {
        render(<UserHistory />);

        const block = screen.getByRole("region", { name: t("adminStatistics.history.title") });
        const users = within(block).getByRole("button", {
            name: new RegExp(`^${t("adminStatistics.history.users.users")}`),
        });
        expect(users).toHaveAttribute("aria-pressed", "true");
        // The tile shows the latest level and its change since the first recorded day.
        expect(users).toHaveTextContent("12,440");
        expect(users).toHaveTextContent("+40");
        expect(chart()).toHaveAttribute("aria-valuenow", "5");
        expect(chart().getAttribute("aria-valuetext")).toContain("12,440");
    });

    it("says a missing day was not recorded instead of showing zero", async () => {
        const user = userEvent.setup();
        render(<UserHistory />);
        chart().focus();
        await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");

        // Index 2 is 30 Nov, which is missing from the history.
        expect(chart()).toHaveAttribute("aria-valuenow", "2");
        expect(chart().getAttribute("aria-valuetext")).toContain(
            t("adminStatistics.history.notRecorded"),
        );
        expect(chart().getAttribute("aria-valuetext")).toContain("—");
    });

    it("notes a day recorded later than usual", async () => {
        const user = userEvent.setup();
        render(<UserHistory />);
        chart().focus();
        await user.keyboard("{ArrowLeft}");

        expect(chart().getAttribute("aria-valuetext")).toContain("03:41");
    });

    it("switches the chart to another figure and to a table", async () => {
        const user = userEvent.setup();
        render(<UserHistory />);

        await user.click(
            screen.getByRole("button", {
                name: new RegExp(t("adminStatistics.history.users.signups")),
            }),
        );
        expect(
            screen.getByRole("heading", {
                level: 3,
                name: t("adminStatistics.history.users.signupsTitle"),
            }),
        ).toBeTruthy();

        await user.click(
            screen.getByRole("button", { name: t("adminStatistics.history.table.toggle") }),
        );
        const table = screen.getByRole("table");
        const rows = within(table).getAllByRole("row");
        // A header row and one row per day of the range, newest first.
        expect(rows).toHaveLength(7);
        expect(rows[1]).toHaveTextContent("34");
        expect(rows[4]).toHaveTextContent(t("adminStatistics.history.notRecorded"));
        expect(screen.queryByRole("slider")).toBeNull();
    });

    it("shows a figure's parts with their share of the whole", () => {
        render(<UserHistory />);
        const parts = screen.getByText(t("adminOverview.users.tiers.free")).closest("div");
        expect(parts).toHaveTextContent("11,858");
        expect(parts).toHaveTextContent("95.3%");
    });

    it("changes the range and keeps groupings that do not fit unavailable", async () => {
        const user = userEvent.setup();
        const onRangeChange = vi.fn();
        const onGroupChange = vi.fn();
        render(<UserHistory onRangeChange={onRangeChange} onGroupChange={onGroupChange} />);

        await user.click(
            screen.getByRole("button", { name: t("adminStatistics.history.ranges.90") }),
        );
        expect(onRangeChange).toHaveBeenCalledWith(90);

        const months = screen.getByRole("button", {
            name: new RegExp(t("adminStatistics.history.groups.month")),
        });
        expect(months).toHaveAttribute("aria-disabled", "true");
        await user.click(months);
        expect(onGroupChange).not.toHaveBeenCalled();

        await user.click(
            screen.getByRole("button", { name: t("adminStatistics.history.groups.week") }),
        );
        expect(onGroupChange).toHaveBeenCalledWith("week");
    });

    it("groups weeks, outlining a sum with days missing and naming the current week", async () => {
        const user = userEvent.setup();
        render(<UserHistory group="week" />);
        await user.click(
            screen.getByRole("button", {
                name: new RegExp(`^${t("adminStatistics.history.users.signups")}`),
            }),
        );

        // 23–29 Nov holds 28 and 29 Nov; 30 Nov – 6 Dec is cut at 3 Dec and misses 30 Nov.
        expect(chart()).toHaveAttribute("aria-valuemax", "1");
        const text = chart().getAttribute("aria-valuetext") ?? "";
        expect(text).toContain(t("adminStatistics.history.toDate", { period: "Nov 30 – Dec 3" }));
        expect(text).toContain(t("adminStatistics.history.recordedOf", { count: 4, recorded: 3 }));
    });

    it("heads weekly tables with the sum, the daily average or the value", async () => {
        const user = userEvent.setup();
        render(<UserHistory group="week" />);
        const figure = (name: string) =>
            screen.getByRole("button", {
                name: new RegExp(`^${t(`adminStatistics.history.users.${name}`)}`),
            });
        const tableToggle = () =>
            screen.getByRole("button", { name: t("adminStatistics.history.table.toggle") });

        await user.click(figure("signups"));
        await user.click(tableToggle());
        expect(
            screen.getByRole("columnheader", {
                name: t("adminStatistics.history.table.value.sum"),
            }),
        ).toBeTruthy();

        await user.click(figure("active"));
        expect(
            screen.getByRole("columnheader", {
                name: t("adminStatistics.history.table.value.average"),
            }),
        ).toBeTruthy();

        await user.click(figure("users"));
        expect(
            screen.getByRole("columnheader", {
                name: t("adminStatistics.history.table.value.value"),
            }),
        ).toBeTruthy();

        await user.click(figure("active"));
        await user.click(tableToggle());
        expect(chart().getAttribute("aria-valuetext")).toContain(
            t("adminStatistics.history.averagePerDay"),
        );
    });

    it("names the last week beside the parts that flow", async () => {
        const user = userEvent.setup();
        render(<UserHistory group="week" />);
        await user.click(
            screen.getByRole("button", {
                name: new RegExp(`^${t("adminStatistics.history.users.consent")}`),
            }),
        );
        expect(
            screen.getAllByText(t("adminStatistics.history.lastPeriod.week")).length,
        ).toBeGreaterThan(0);
    });

    it("says a recorded day has no figure", async () => {
        const user = userEvent.setup();
        const lastDay = history.days.at(-1)?.day;
        const figures: readonly AdminHistoryFigure<AdminDailyUserStatistics>[] = [
            {
                id: "share",
                label: "Share",
                title: "Share title",
                kind: "share",
                value: (day) =>
                    (day as AdminHistoryDay<AdminDailyUserStatistics>).day === lastDay
                        ? undefined
                        : 0.5,
            },
        ];
        render(<UserHistory figures={figures} />);
        chart().focus();
        await user.keyboard("{End}");

        expect(chart().getAttribute("aria-valuetext")).toContain(
            t("adminStatistics.history.noValue"),
        );
    });

    it("says nothing is recorded yet, without controls", () => {
        const empty: AdminHistory<AdminDailyUserStatistics> = { ...history, days: [] };
        render(<UserHistory history={empty} />);

        expect(screen.getByText(t("adminStatistics.history.empty"))).toBeTruthy();
        expect(screen.queryByRole("group")).toBeNull();
    });

    it("names the first recorded day when the start of the range is missing", () => {
        render(<UserHistory history={{ ...history, from: "2026-11-20" }} />);
        expect(
            screen.getByText(t("adminStatistics.history.leadingGap", { day: "Nov 28" })),
        ).toBeTruthy();
    });

    it("dims the figures while another range loads and offers a retry when it failed", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<UserHistory state={{ kind: "loading", range: 90 }} />);
        const block = screen.getByRole("region", { name: t("adminStatistics.history.title") });
        expect(block).toHaveAttribute("aria-busy", "true");
        expect(
            screen.getByRole("button", { name: t("adminStatistics.history.ranges.90") }),
        ).toHaveAttribute("aria-pressed", "true");

        const onRetry = vi.fn();
        rerender(<UserHistory state={{ kind: "failed", range: 90, onRetry }} />);
        expect(screen.getByRole("alert")).toHaveTextContent(
            t("adminStatistics.history.rangeFailed", { count: 90, shown: 30 }),
        );
        await user.click(screen.getByRole("button", { name: t("adminCommon.retry") }));
        expect(onRetry).toHaveBeenCalled();
    });

    it("shows each day's matching run for saved searches", async () => {
        const user = userEvent.setup();
        const searches = mapToAdminSearchFilterOverview(searchFilterOverviewFixture).history;
        const { result } = renderHook(() => useStatisticsFormat("en"));
        function SearchHistory() {
            const figures = useSearchFilterHistoryFigures(result.current);
            return (
                <AdminHistoryBlock
                    history={searches}
                    figures={figures}
                    range={30}
                    group="day"
                    onRangeChange={vi.fn()}
                    onGroupChange={vi.fn()}
                    language="en"
                    format={result.current}
                />
            );
        }
        render(<SearchHistory />);
        const runs = screen.getByRole("button", {
            name: new RegExp(t("adminStatistics.history.searchFilters.runs")),
        });
        // Three of five recorded days had a completed run; one was interrupted.
        expect(runs).toHaveTextContent(
            t("adminStatistics.history.runs.summary", { completed: "3", days: "5" }),
        );
        await user.click(runs);
        chart().focus();
        await user.keyboard("{Home}{ArrowRight}");
        expect(chart().getAttribute("aria-valuetext")).toContain(
            t("adminStatistics.history.runs.NONE"),
        );

        // The table repeats each day's run status, which the strip only draws.
        await user.click(
            screen.getByRole("button", { name: t("adminStatistics.history.table.toggle") }),
        );
        const rows = within(screen.getByRole("table")).getAllByRole("row");
        expect(rows[3]).toHaveTextContent(t("adminStatistics.history.runs.INTERRUPTED"));
        expect(rows[5]).toHaveTextContent(t("adminStatistics.history.runs.NONE"));
    });

    it("draws the run strip of longer ranges", async () => {
        const user = userEvent.setup();
        const searches = mapToAdminSearchFilterOverview(searchFilterOverviewFixture).history;
        const { result } = renderHook(() => useStatisticsFormat("en"));
        function SearchHistory({ from }: { readonly from: string }) {
            const figures = useSearchFilterHistoryFigures(result.current);
            return (
                <AdminHistoryBlock
                    history={{ ...searches, from }}
                    figures={figures}
                    range={365}
                    group="day"
                    onRangeChange={vi.fn()}
                    onGroupChange={vi.fn()}
                    language="en"
                    format={result.current}
                />
            );
        }
        const { rerender } = render(<SearchHistory from="2026-10-15" />);
        await user.click(
            screen.getByRole("button", {
                name: new RegExp(t("adminStatistics.history.searchFilters.runs")),
            }),
        );
        expect(screen.getByText(t("adminStatistics.history.runs.label"))).toBeTruthy();

        rerender(<SearchHistory from="2026-08-01" />);
        expect(screen.getByText(t("adminStatistics.history.runs.label"))).toBeTruthy();
    });
});
