import { afterEach, beforeEach } from "vitest";

/**
 * Runs the surrounding `describe` block's tests in the given IANA time zone. Node re-reads
 * `process.env.TZ` on change, so local-time `Date` methods and date-fns follow it.
 */
export function useTimeZone(timeZone: string): void {
    let previous: string | undefined;
    beforeEach(() => {
        previous = process.env.TZ;
        process.env.TZ = timeZone;
    });
    afterEach(() => {
        if (previous === undefined) delete process.env.TZ;
        else process.env.TZ = previous;
    });
}
