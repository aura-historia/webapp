import { addDays, endOfDay, format, isValid, parseISO, startOfDay } from "date-fns";

/**
 * Calendar days ("2026-11-14") as the date filters, pickers and URLs use them. A day is held as a
 * `Date` at local midnight, so the date picker, `format` and these helpers agree on it in any time
 * zone. It becomes an instant only at the API boundary, through `toCalendarDayBounds`.
 */

const CALENDAR_DATE = /^(\d{4}-\d{2}-\d{2})(?:T.*)?$/;

/**
 * Parses `yyyy-MM-dd` as that day at local midnight. A full ISO timestamp keeps its written date
 * part: older search URLs stored the chosen day as UTC midnight (`2026-11-14T00:00:00.000Z`).
 */
export function parseCalendarDate(value: string | undefined): Date | undefined {
    const day = value ? CALENDAR_DATE.exec(value)?.[1] : undefined;
    if (!day) return undefined;
    const date = parseISO(day);
    // `parseISO` rolls impossible days over ("2026-02-31" is 3 March); reject them instead.
    return isValid(date) && formatCalendarDate(date) === day ? date : undefined;
}

/** The local calendar day of a date as `yyyy-MM-dd`. */
export function formatCalendarDate(date: Date): string {
    return format(date, "yyyy-MM-dd");
}

/** The local calendar day an instant falls on, at local midnight. */
export function calendarDayOfInstant(value: string | null | undefined): Date | undefined {
    if (!value) return undefined;
    const date = new Date(value);
    return isValid(date) ? startOfDay(date) : undefined;
}

/** A `yyyy-MM-dd` day moved by whole days, independent of any time zone or DST change. */
export function addCalendarDays(day: string, amount: number): string {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, date + amount)).toISOString().slice(0, 10);
}

/** A `Date` as the value of an `<input type="datetime-local">`: local wall time, to the minute. */
export function formatDateTimeLocalValue(date: Date): string {
    return format(date, "yyyy-MM-dd'T'HH:mm");
}

/**
 * The instants an API range filter needs for whole local calendar days: the start of the first day
 * and the end of the last. `inclusive` ends at the last millisecond of `to`; `exclusive` ends at
 * the start of the next day, for APIs whose maximum is exclusive. Undefined without either day.
 */
export function toCalendarDayBounds(
    range: { from?: Date; to?: Date },
    max: "inclusive" | "exclusive",
): { min?: string; max?: string } | undefined {
    if (range.from == null && range.to == null) return undefined;
    let upper: Date | undefined;
    if (range.to)
        upper = max === "inclusive" ? endOfDay(range.to) : startOfDay(addDays(range.to, 1));
    return {
        min: range.from ? startOfDay(range.from).toISOString() : undefined,
        max: upper?.toISOString(),
    };
}
