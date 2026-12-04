import { describe, expect, it } from "vitest";
import type { AdminHistory } from "@/data/internal/admin/AdminHistory.ts";
import {
    adminHistoryPeriods,
    adminHistoryPoint,
    effectiveAdminHistoryGroup,
    isAdminHistoryDayLate,
    isAdminHistoryGroupAvailable,
    validateAdminHistorySearch,
} from "../adminHistory.ts";

type Figures = { readonly total: number; readonly created: number; readonly run?: number };

const day = (date: string, total: number, created: number, asOf?: string) => ({
    day: date,
    asOf: new Date(asOf ?? `${date}T23:59:59Z`),
    total,
    created,
});

// Thu 26 Nov to Thu 3 Dec 2026; 30 Nov (a Monday) was not recorded.
const history: AdminHistory<Figures> = {
    from: "2026-11-26",
    to: "2026-12-03",
    days: [
        day("2026-11-26", 100, 4),
        day("2026-11-27", 102, 5),
        day("2026-11-28", 103, 1),
        day("2026-11-29", 103, 0),
        day("2026-12-01", 107, 6),
        day("2026-12-02", 108, 3),
        day("2026-12-03", 110, 2),
    ],
};

describe("grouping a daily history", () => {
    it("keeps one period per day, with a missing day as an empty period", () => {
        const periods = adminHistoryPeriods(history, "day");
        expect(periods).toHaveLength(8);
        expect(periods[4]).toMatchObject({ start: "2026-11-30", end: "2026-11-30", days: [] });
        expect(adminHistoryPoint(periods[4], "flow", (entry) => entry.created)).toEqual({
            recorded: 0,
        });
    });

    it("groups Monday-to-Sunday weeks, cut by the range at both ends", () => {
        const periods = adminHistoryPeriods(history, "week");
        expect(periods.map((period) => [period.start, period.end, period.length])).toEqual([
            ["2026-11-26", "2026-11-29", 4],
            ["2026-11-30", "2026-12-03", 4],
        ]);
        expect(periods[1].toDate).toBe(true);
        expect(periods[0].toDate).toBe(false);
        expect(periods[1].calendarLength).toBe(7);
    });

    it("groups calendar months", () => {
        const periods = adminHistoryPeriods(history, "month");
        expect(periods.map((period) => [period.start, period.end, period.calendarLength])).toEqual([
            ["2026-11-26", "2026-11-30", 30],
            ["2026-12-01", "2026-12-03", 31],
        ]);
    });

    it("sums flows, takes a level's last recorded day and averages per-day counts", () => {
        const [, week] = adminHistoryPeriods(history, "week");
        expect(adminHistoryPoint(week, "flow", (entry) => entry.created)).toMatchObject({
            value: 11,
            recorded: 3,
        });
        const level = adminHistoryPoint(week, "level", (entry) => entry.total);
        expect(level.value).toBe(110);
        expect(level.day?.day).toBe("2026-12-03");
        expect(adminHistoryPoint(week, "daily", (entry) => entry.created).value).toBeCloseTo(
            11 / 3,
        );
    });

    it("skips days without the figure, such as a day without a matching run", () => {
        const [first] = adminHistoryPeriods(history, "week");
        const point = adminHistoryPoint(first, "daily", (entry) =>
            // Only 27 Nov (created 5) carries the figure.
            entry.created === 5 ? 40 : undefined,
        );
        expect(point).toMatchObject({ value: 40, recorded: 1 });
    });
});

describe("history controls", () => {
    it("offers days up to 90 days and months from 90 days", () => {
        expect(isAdminHistoryGroupAvailable(30, "day")).toBe(true);
        expect(isAdminHistoryGroupAvailable(365, "day")).toBe(false);
        expect(isAdminHistoryGroupAvailable(30, "month")).toBe(false);
        expect(effectiveAdminHistoryGroup(365, "day")).toBe("week");
        expect(effectiveAdminHistoryGroup(30, "month")).toBe("week");
        expect(effectiveAdminHistoryGroup(90, "month")).toBe("month");
    });

    it("reads only the ranges and groupings it offers, leaving the defaults out", () => {
        expect(validateAdminHistorySearch({ historyDays: "90", group: "month" })).toEqual({
            historyDays: 90,
            group: "month",
        });
        expect(validateAdminHistorySearch({ historyDays: 30, group: "day" })).toEqual({});
        expect(validateAdminHistorySearch({ historyDays: 400, group: "year" })).toEqual({});
    });

    it("flags a day recorded more than an hour after it ended", () => {
        expect(isAdminHistoryDayLate(day("2026-12-02", 1, 1, "2026-12-03T00:00:03Z"))).toBe(false);
        expect(isAdminHistoryDayLate(day("2026-12-02", 1, 1, "2026-12-03T03:41:00Z"))).toBe(true);
    });
});
