import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminStatisticsRequestError, keepPreviousStatistics } from "../adminStatisticsQuery.ts";
import { adminHistoryControls, useAdminHistoryView } from "../useAdminHistoryView.ts";

type Query = {
    data?: string;
    error: Error | null;
    isPlaceholderData: boolean;
    refetch: () => void;
};

describe("useAdminHistoryView", () => {
    it("keeps the previous range on screen while another one loads", () => {
        const refetch = vi.fn();
        const { result, rerender } = renderHook(
            ({ query, range }: { query: Query; range: 30 | 90 }) =>
                useAdminHistoryView(query, range),
            {
                initialProps: {
                    query: { data: "30 days", error: null, isPlaceholderData: false, refetch },
                    range: 30,
                },
            },
        );
        expect(result.current).toMatchObject({ data: "30 days", historyRange: 30 });

        rerender({
            query: { data: "30 days", error: null, isPlaceholderData: true, refetch },
            range: 90,
        });
        expect(result.current).toMatchObject({
            data: "30 days",
            historyRange: 30,
            historyState: { kind: "loading", range: 90 },
        });

        rerender({
            query: { data: "90 days", error: null, isPlaceholderData: false, refetch },
            range: 90,
        });
        expect(result.current).toMatchObject({
            data: "90 days",
            historyRange: 90,
            historyState: { kind: "idle" },
        });
    });

    it("falls back to the previous range when another one fails, unless access is gone", () => {
        const refetch = vi.fn();
        const { result, rerender } = renderHook(
            ({ query, range }: { query: Query; range: 30 | 90 }) =>
                useAdminHistoryView(query, range),
            {
                initialProps: {
                    query: { data: "30 days", error: null, isPlaceholderData: false, refetch },
                    range: 30,
                },
            },
        );
        rerender({
            query: {
                error: new AdminStatisticsRequestError("failed", 500),
                isPlaceholderData: false,
                refetch,
            },
            range: 90,
        });
        expect(result.current).toMatchObject({
            data: "30 days",
            historyRange: 30,
            historyState: { kind: "failed", range: 90 },
        });
        if (result.current.historyState.kind === "failed") result.current.historyState.onRetry();
        expect(refetch).toHaveBeenCalled();

        rerender({
            query: {
                error: new AdminStatisticsRequestError("forbidden", 403),
                isPlaceholderData: false,
                refetch,
            },
            range: 90,
        });
        expect(result.current.data).toBeUndefined();
        expect(result.current.error?.message).toBe("forbidden");
    });
});

describe("useAdminHistoryView after access is lost", () => {
    it("never shows the earlier figures again when a later range fails", () => {
        const refetch = vi.fn();
        const { result, rerender } = renderHook(
            ({ query, range }: { query: Query; range: 30 | 90 }) =>
                useAdminHistoryView(query, range),
            {
                initialProps: {
                    query: { data: "30 days", error: null, isPlaceholderData: false, refetch },
                    range: 30,
                },
            },
        );
        // A refetch of the shown range loses access, then another range fails for another reason.
        rerender({
            query: {
                data: "30 days",
                error: new AdminStatisticsRequestError("forbidden", 403),
                isPlaceholderData: false,
                refetch,
            },
            range: 30,
        });
        expect(result.current.data).toBeUndefined();
        rerender({
            query: {
                error: new AdminStatisticsRequestError("failed", 500),
                isPlaceholderData: false,
                refetch,
            },
            range: 90,
        });
        expect(result.current.data).toBeUndefined();
        expect(result.current.historyState.kind).toBe("idle");
    });
});

describe("adminHistoryControls", () => {
    it("writes the defaults as absent search params", () => {
        const onChange = vi.fn();
        const controls = adminHistoryControls({ historyDays: 90, group: "week" }, onChange);
        expect(controls).toMatchObject({ range: 90, group: "week" });

        controls.onRangeChange(30);
        expect(onChange).toHaveBeenLastCalledWith({ historyDays: undefined, group: "week" });
        controls.onGroupChange("day");
        expect(onChange).toHaveBeenLastCalledWith({ historyDays: 90, group: undefined });
    });
});

describe("keepPreviousStatistics", () => {
    it("keeps the previous range as a placeholder unless that read lost access", () => {
        expect(keepPreviousStatistics("30 days", { state: { error: null } })).toBe("30 days");
        expect(
            keepPreviousStatistics("30 days", {
                state: { error: new AdminStatisticsRequestError("failed", 500) },
            }),
        ).toBe("30 days");
        expect(
            keepPreviousStatistics("30 days", {
                state: { error: new AdminStatisticsRequestError("forbidden", 403) },
            }),
        ).toBeUndefined();
    });
});
