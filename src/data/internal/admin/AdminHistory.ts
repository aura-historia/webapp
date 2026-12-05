import type { AdminHistoryDayData, AdminHistoryRangeData } from "@/client";

/**
 * The daily history of an admin overview (`history` of the section overviews, `trends` of the
 * landing overview): figures recorded once per closed UTC day, shortly after it ended.
 *
 * A day missing from `days` was not recorded. It is a gap, never zero: nothing is backfilled.
 */

/** A UTC calendar day, `YYYY-MM-DD`. */
export type AdminCalendarDay = string;

export type AdminHistoryDay<Figures> = Figures & {
    readonly day: AdminCalendarDay;
    /** When the day was recorded; levels include changes up to then. */
    readonly asOf: Date;
};

export type AdminHistory<Figures> = {
    /** First day of the range. */
    readonly from: AdminCalendarDay;
    /** Last day of the range: the day before the read's UTC day. */
    readonly to: AdminCalendarDay;
    /** The recorded days among them, oldest first. */
    readonly days: readonly AdminHistoryDay<Figures>[];
};

const DAY_MS = 86_400_000;
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Milliseconds of the start of a UTC calendar day, or `NaN` for anything else. */
export function dayStart(day: AdminCalendarDay): number {
    const match = CALENDAR_DAY.exec(day);
    if (!match) return Number.NaN;
    const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    // Date.UTC rolls 2026-02-31 over to March; only a real date round-trips.
    return new Date(time).toISOString().slice(0, 10) === day ? time : Number.NaN;
}

export function dayAfter(day: AdminCalendarDay, offset = 1): AdminCalendarDay {
    return new Date(dayStart(day) + offset * DAY_MS).toISOString().slice(0, 10);
}

/** Days from `from` to `to`, both included. */
export function daysBetween(from: AdminCalendarDay, to: AdminCalendarDay): number {
    return Math.round((dayStart(to) - dayStart(from)) / DAY_MS) + 1;
}

/**
 * Maps a history and checks what the contract promises: real calendar days, `from` not after
 * `to`, recorded days inside the range, strictly ascending, each with a readable `asOf`. The
 * figures of each day are mapped by `figures`, which checks them as the live parts are checked.
 */
export function mapHistory<Data extends AdminHistoryDayData, Figures>(
    data: AdminHistoryRangeData & { readonly days: readonly Data[] },
    figures: (day: Data) => Figures,
    invalid: (message: string) => Error,
): AdminHistory<Figures> {
    // Required since backend#3258; a response without it is not one this client understands.
    if (!data || !Array.isArray(data.days)) throw invalid("The overview needs its history");
    const from = dayStart(data.from);
    const to = dayStart(data.to);
    if (Number.isNaN(from) || Number.isNaN(to) || from > to) {
        throw invalid("History ranges must be calendar days, from not after to");
    }
    let previous = Number.NEGATIVE_INFINITY;
    const days = data.days.map((entry) => {
        const start = dayStart(entry.day);
        if (Number.isNaN(start) || start < from || start > to || start <= previous) {
            throw invalid("History days must be calendar days inside the range, oldest first");
        }
        previous = start;
        const asOf = new Date(entry.asOf);
        if (Number.isNaN(asOf.getTime())) {
            throw invalid("History days must carry a readable asOf");
        }
        return { ...figures(entry), day: entry.day, asOf };
    });
    return { from: data.from, to: data.to, days };
}

/** Checks that named parts add up to their whole, as the contract says they do. */
export function checkParts(
    whole: number,
    parts: Readonly<Record<string, number>>,
    invalid: (message: string) => Error,
): void {
    const sum = Object.values(parts).reduce((total, part) => total + part, 0);
    if (sum !== whole) {
        throw invalid("History parts must add up to their total");
    }
}
