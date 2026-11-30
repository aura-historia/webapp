import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useClientNow } from "@/hooks/common/useClientNow.ts";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 8, 12, 0, 0);

describe("useClientNow", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("reads the clock after data arrives and again on each refresh", () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(NOW);
        const { result, rerender } = renderHook(({ key }) => useClientNow(key), {
            initialProps: { key: 0 },
        });
        expect(result.current).toBeNull();

        rerender({ key: 1 });
        expect(result.current).toBe(NOW);

        act(() => vi.setSystemTime(NOW + DAY));
        rerender({ key: 2 });
        expect(result.current).toBe(NOW + DAY);
    });
});
