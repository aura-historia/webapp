import {
    type AdminCalendarDay,
    type AdminHistory,
    type AdminHistoryDay,
    dayAfter,
    dayStart,
    daysBetween,
} from "@/data/internal/admin/AdminHistory.ts";

/**
 * Grouping of a daily admin history into days, weeks or months, done in the browser because the
 * API returns daily figures only (board "Admin · Statistics — History block"). All dates are
 * UTC calendar days from the API; nothing here reads the clock.
 */

/** The `historyDays` the History block offers. */
export const ADMIN_HISTORY_RANGES = [30, 90, 365] as const;
export type AdminHistoryRange = (typeof ADMIN_HISTORY_RANGES)[number];
export const DEFAULT_ADMIN_HISTORY_RANGE: AdminHistoryRange = 30;

export const ADMIN_HISTORY_GROUPS = ["day", "week", "month"] as const;
export type AdminHistoryGroup = (typeof ADMIN_HISTORY_GROUPS)[number];
export const DEFAULT_ADMIN_HISTORY_GROUP: AdminHistoryGroup = "day";

/** Search params of a statistics view that shows a History block. */
export type AdminHistorySearch = {
    readonly historyDays?: AdminHistoryRange;
    readonly group?: AdminHistoryGroup;
};

export function validateAdminHistorySearch(search: Record<string, unknown>): AdminHistorySearch {
    const days = Number(search.historyDays);
    const historyDays = ADMIN_HISTORY_RANGES.find((range) => range === days);
    const group = ADMIN_HISTORY_GROUPS.find((value) => value === search.group);
    return {
        ...(historyDays && historyDays !== DEFAULT_ADMIN_HISTORY_RANGE && { historyDays }),
        ...(group && group !== DEFAULT_ADMIN_HISTORY_GROUP && { group }),
    };
}

/**
 * Whether a grouping fits a range: days only up to 90 days (365 bars would be too thin to read),
 * months only from 90 days (30 days hold one or two).
 */
export function isAdminHistoryGroupAvailable(
    range: AdminHistoryRange,
    group: AdminHistoryGroup,
): boolean {
    if (group === "day") return range <= 90;
    if (group === "month") return range >= 90;
    return true;
}

/** The grouping shown: the chosen one, or weeks when it does not fit the range. */
export function effectiveAdminHistoryGroup(
    range: AdminHistoryRange,
    group: AdminHistoryGroup,
): AdminHistoryGroup {
    return isAdminHistoryGroupAvailable(range, group) ? group : "week";
}

/**
 * How a figure is grouped:
 * - `level`: counted at recording (totals, states); a period shows its last recorded day.
 * - `share`: a level from 0 to 1.
 * - `flow`: created within the day; a period shows the sum of its recorded days.
 * - `daily`: a per-day count that cannot be added up across days (users active on the day,
 *   sources with new listings, a day's matching run); a period shows the average a day.
 */
export type AdminHistoryKind = "level" | "share" | "flow" | "daily";

export type AdminHistoryPeriod<Figures> = {
    /** First and last day of the period inside the range. */
    readonly start: AdminCalendarDay;
    readonly end: AdminCalendarDay;
    /** Days of the period inside the range. */
    readonly length: number;
    /** Days of the whole calendar period (1, 7, or the month's days). */
    readonly calendarLength: number;
    /** The period continues after the range's last day (the current week or month). */
    readonly toDate: boolean;
    /** The recorded days, oldest first. */
    readonly days: readonly AdminHistoryDay<Figures>[];
};

function weekStart(day: AdminCalendarDay): AdminCalendarDay {
    const weekday = new Date(dayStart(day)).getUTCDay();
    // Weeks run Monday to Sunday (ISO).
    return dayAfter(day, -((weekday + 6) % 7));
}

function monthStart(day: AdminCalendarDay): AdminCalendarDay {
    return `${day.slice(0, 7)}-01`;
}

function monthLength(day: AdminCalendarDay): number {
    const date = new Date(dayStart(day));
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
}

/** The range's days grouped into periods, oldest first, each with its recorded days. */
export function adminHistoryPeriods<Figures>(
    history: AdminHistory<Figures>,
    group: AdminHistoryGroup,
): AdminHistoryPeriod<Figures>[] {
    const recorded = new Map(history.days.map((day) => [day.day, day]));
    const periods: AdminHistoryPeriod<Figures>[] = [];
    let day = history.from;
    const last = dayStart(history.to);
    while (dayStart(day) <= last) {
        let start: AdminCalendarDay;
        let calendarLength: number;
        if (group === "day") {
            start = day;
            calendarLength = 1;
        } else if (group === "week") {
            start = weekStart(day);
            calendarLength = 7;
        } else {
            start = monthStart(day);
            calendarLength = monthLength(day);
        }
        const periodEnd = dayAfter(start, calendarLength - 1);
        const end = dayStart(periodEnd) > last ? history.to : periodEnd;
        const days: AdminHistoryDay<Figures>[] = [];
        for (let current = day; dayStart(current) <= dayStart(end); current = dayAfter(current)) {
            const entry = recorded.get(current);
            if (entry) days.push(entry);
        }
        periods.push({
            start: day,
            end,
            length: daysBetween(day, end),
            calendarLength,
            toDate: end !== periodEnd,
            days,
        });
        day = dayAfter(end);
    }
    return periods;
}

export type AdminHistoryPoint<Figures> = {
    /** The period's figure, or `undefined` when no day of it carries one. */
    readonly value?: number;
    /** The day a level was read from (its last recorded day with a value). */
    readonly day?: AdminHistoryDay<Figures>;
    /** Days of the period that carry the figure. */
    readonly recorded: number;
};

/** A period's figure, grouped as its kind says. */
export function adminHistoryPoint<Figures>(
    period: AdminHistoryPeriod<Figures>,
    kind: AdminHistoryKind,
    value: (day: Figures) => number | undefined,
): AdminHistoryPoint<Figures> {
    const entries = period.days.flatMap((day) => {
        const figure = value(day);
        return figure === undefined ? [] : [{ day, figure }];
    });
    const latest = entries.at(-1);
    if (!latest) return { recorded: 0 };
    if (kind === "level" || kind === "share") {
        return { value: latest.figure, day: latest.day, recorded: entries.length };
    }
    const sum = entries.reduce((total, entry) => total + entry.figure, 0);
    return {
        value: kind === "flow" ? sum : sum / entries.length,
        day: latest.day,
        recorded: entries.length,
    };
}

/** A recording more than an hour after the day ended includes changes made since. */
export const ADMIN_HISTORY_LATE_AFTER_MS = 60 * 60 * 1000;

export function isAdminHistoryDayLate(day: AdminHistoryDay<unknown>): boolean {
    const dayEnd = dayStart(day.day) + 86_400_000;
    return day.asOf.getTime() - dayEnd > ADMIN_HISTORY_LATE_AFTER_MS;
}
