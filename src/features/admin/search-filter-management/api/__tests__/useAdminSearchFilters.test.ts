import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import testI18n from "@/i18n/i18nForTests";
import {
    type AdminSearchFilterRequestError,
    useAdminSearchFilter,
    useAdminSearchFilters,
} from "../useAdminSearchFilters.ts";

const api = vi.hoisted(() => ({ search: vi.fn(), detail: vi.fn() }));
vi.mock("@/client", () => ({
    adminSearchSearchFilters: api.search,
    adminGetSearchFilter: api.detail,
}));

const item = {
    userId: "usr_owner",
    userSearchFilterId: "sf_1",
    name: "Biedermeier secretaries",
    notifications: true,
    state: "ACTIVE",
    search: { productQuery: ["Biedermeier secretary"] },
    created: "2026-10-14T09:21:00Z",
    updated: "2026-12-06T14:02:00Z",
};
const ok = (data: unknown) => ({ data, response: { status: 200, ok: true } });
const failure = (status: number) => ({
    error: { status, title: "Problem", error: "PROBLEM", detail: "usr_secret@example.com" },
    response: { status, ok: false },
});

describe("admin search filter API", () => {
    let client: QueryClient;
    const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children);

    beforeEach(() => {
        vi.clearAllMocks();
        client = new QueryClient();
    });

    it("searches with the filters, no-store, and resends the cursor with the same scope", async () => {
        api.search
            .mockResolvedValueOnce(ok({ items: [item], size: 1, searchAfter: "next" }))
            .mockResolvedValueOnce(ok({ items: [], size: 0 }));
        const hook = renderHook(
            () => useAdminSearchFilters({ userId: "usr_owner", state: "ACTIVE", order: "asc" }),
            { wrapper },
        );

        await waitFor(() => expect(hook.result.current.data?.pages).toHaveLength(1));
        const query = {
            size: 21,
            userId: "usr_owner",
            state: "ACTIVE",
            sort: "updated",
            order: "asc",
        };
        expect(api.search).toHaveBeenLastCalledWith({
            query,
            signal: expect.any(AbortSignal),
            cache: "no-store",
        });
        expect(hook.result.current.data?.pages[0]?.items[0]?.id).toBe("sf_1");
        expect(hook.result.current.hasNextPage).toBe(true);

        await act(async () => {
            await hook.result.current.fetchNextPage();
        });
        expect(api.search).toHaveBeenLastCalledWith({
            query: { ...query, searchAfter: "next" },
            signal: expect.any(AbortSignal),
            cache: "no-store",
        });
        await waitFor(() => expect(hook.result.current.data?.pages).toHaveLength(2));
        expect(hook.result.current.hasNextPage).toBe(false);
    });

    it("turns a rejected filter into fixed copy without retrying", async () => {
        api.search.mockResolvedValue(failure(400));
        const hook = renderHook(() => useAdminSearchFilters({ userId: "bad" }), { wrapper });

        await waitFor(() => expect(hook.result.current.error).toBeTruthy());
        const error = hook.result.current.error as AdminSearchFilterRequestError;
        expect(error.status).toBe(400);
        expect(error.message).toBe(testI18n.t("adminSearchFilters.errors.filterRejected"));
        expect(error.message).not.toContain("usr_secret");
        expect(api.search).toHaveBeenCalledTimes(1);
    });

    it("reports missing access with its own copy", async () => {
        api.search.mockResolvedValue(failure(403));
        const hook = renderHook(() => useAdminSearchFilters({}), { wrapper });

        await waitFor(() => expect(hook.result.current.error).toBeTruthy());
        expect(hook.result.current.error?.message).toBe(
            testI18n.t("adminSearchFilters.errors.forbidden"),
        );
    });

    it("uses the generic copy for server failures", async () => {
        client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
        api.search.mockResolvedValue(failure(503));
        const hook = renderHook(() => useAdminSearchFilters({}), { wrapper });

        await waitFor(() => expect(hook.result.current.error).toBeTruthy());
        expect(hook.result.current.error?.message).toBe(
            testI18n.t("adminSearchFilters.errors.requestFailed"),
        );
        // A temporary failure is retried.
        expect(api.search.mock.calls.length).toBeGreaterThan(1);
    });

    it("loads one saved search by ID only while enabled", async () => {
        api.detail.mockResolvedValue(ok(item));
        const disabled = renderHook(() => useAdminSearchFilter("sf_1", false), { wrapper });
        expect(disabled.result.current.fetchStatus).toBe("idle");
        expect(api.detail).not.toHaveBeenCalled();

        const hook = renderHook(() => useAdminSearchFilter("sf_1"), { wrapper });
        await waitFor(() => expect(hook.result.current.data?.id).toBe("sf_1"));
        expect(api.detail).toHaveBeenCalledWith({
            path: { userSearchFilterId: "sf_1" },
            signal: expect.any(AbortSignal),
            cache: "no-store",
        });
        expect(hook.result.current.data?.userId).toBe("usr_owner");
    });

    it("reports a missing saved search without retrying", async () => {
        api.detail.mockResolvedValue(failure(404));
        const hook = renderHook(() => useAdminSearchFilter("sf_gone"), { wrapper });

        await waitFor(() => expect(hook.result.current.error).toBeTruthy());
        const error = hook.result.current.error as AdminSearchFilterRequestError;
        expect(error.status).toBe(404);
        expect(error.message).toBe(testI18n.t("adminSearchFilters.errors.missing"));
        expect(api.detail).toHaveBeenCalledTimes(1);
    });
});
