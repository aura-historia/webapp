import { describe, expect, it } from "vitest";

import {
    addCalendarDays,
    calendarDayOfInstant,
    formatCalendarDate,
    formatDateTimeLocalValue,
    parseCalendarDate,
    toCalendarDayBounds,
} from "@/lib/calendarDate.ts";
import { useTimeZone } from "@/test/timeZone.ts";

describe.each(["America/New_York", "UTC", "Europe/Berlin", "Pacific/Auckland"])(
    "calendar days in %s",
    (timeZone) => {
        useTimeZone(timeZone);

        it("parses a day as local midnight and formats it back unchanged", () => {
            const date = parseCalendarDate("2026-11-14");

            expect(date).toEqual(new Date(2026, 10, 14));
            expect(formatCalendarDate(date as Date)).toBe("2026-11-14");
        });

        it("keeps the written day of a legacy UTC-midnight timestamp", () => {
            expect(parseCalendarDate("2026-11-14T00:00:00.000Z")).toEqual(new Date(2026, 10, 14));
        });

        it("reads the local day an instant falls on", () => {
            const instant = new Date(2026, 10, 14, 23, 59).toISOString();
            expect(calendarDayOfInstant(instant)).toEqual(new Date(2026, 10, 14));
        });

        it("bounds whole days, including the last one", () => {
            const range = { from: new Date(2026, 10, 1), to: new Date(2026, 10, 14) };

            expect(toCalendarDayBounds(range, "inclusive")).toEqual({
                min: new Date(2026, 10, 1).toISOString(),
                max: new Date(2026, 10, 14, 23, 59, 59, 999).toISOString(),
            });
            expect(toCalendarDayBounds(range, "exclusive")).toEqual({
                min: new Date(2026, 10, 1).toISOString(),
                max: new Date(2026, 10, 15).toISOString(),
            });
        });

        it("round-trips a saved inclusive maximum to the chosen day", () => {
            const bounds = toCalendarDayBounds({ to: new Date(2026, 10, 14) }, "inclusive");
            expect(calendarDayOfInstant(bounds?.max)).toEqual(new Date(2026, 10, 14));
        });
    },
);

describe("parseCalendarDate", () => {
    it.each([undefined, "", "not-a-date", "2026-02-31", "2026-13-01", "14.11.2026"])(
        "rejects %s",
        (value) => {
            expect(parseCalendarDate(value)).toBeUndefined();
        },
    );
});

describe("toCalendarDayBounds", () => {
    it("is undefined without either day and one-sided with one", () => {
        expect(toCalendarDayBounds({}, "inclusive")).toBeUndefined();
        expect(toCalendarDayBounds({ from: new Date(2026, 0, 1) }, "inclusive")).toEqual({
            min: new Date(2026, 0, 1).toISOString(),
            max: undefined,
        });
    });

    describe("across a DST change", () => {
        useTimeZone("America/New_York");

        it("ends the day the clocks fall back at its own local midnight", () => {
            const bounds = toCalendarDayBounds({ to: new Date(2026, 10, 1) }, "exclusive");
            // 1 Nov 2026 has 25 hours in New York: the next midnight is 05:00 UTC, not 04:00.
            expect(bounds?.max).toBe("2026-11-02T05:00:00.000Z");
        });
    });
});

describe("addCalendarDays", () => {
    it("moves across month, year and DST boundaries by calendar days", () => {
        expect(addCalendarDays("2026-11-04", -6)).toBe("2026-10-29");
        expect(addCalendarDays("2026-01-03", -6)).toBe("2025-12-28");
        expect(addCalendarDays("2024-03-01", -1)).toBe("2024-02-29");
    });
});

describe("formatDateTimeLocalValue", () => {
    useTimeZone("America/New_York");

    it("formats local wall time to the minute", () => {
        expect(formatDateTimeLocalValue(new Date("2026-03-08T07:30:45Z"))).toBe("2026-03-08T03:30");
    });
});
