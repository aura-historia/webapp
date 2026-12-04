import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useDateFilterFormat } from "@/features/search/common/hooks/useFilterFormatters.ts";
import "@/i18n/i18nForTests.ts";

describe("useDateFilterFormat", () => {
    const from = new Date(2026, 10, 14);
    const to = new Date(2026, 10, 30);

    it("formats medium dates for chips and fields by default", () => {
        const { result } = renderHook(() => useDateFilterFormat());

        expect(result.current.formatDateRange(from, to)).toBe("14. Nov. 2026 – 30. Nov. 2026");
    });

    it("formats short dates for the narrow filter headings", () => {
        const { result } = renderHook(() => useDateFilterFormat());

        expect(result.current.formatDateRange(from, to, "short")).toBe("14.11.2026 – 30.11.2026");
        expect(result.current.formatDateRange(from, undefined, "short")).toBe("Ab 14.11.2026");
        expect(result.current.formatDateRange(undefined, to, "short")).toBe("Bis 30.11.2026");
    });
});
