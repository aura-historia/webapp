import { QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { geographyQueryKeys } from "@/data/internal/geography/GeographyQueryKeys.ts";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { useSetBrowsingDestination } from "../useBrowsingDestination.ts";

const api = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("@/client", () => ({
    getBrowsingDestination: api.get,
    setBrowsingDestination: api.set,
}));

const VIEWER = "user-1";
const context = { language: "en", currency: "EUR" } as const;
const detailKey = productListingQueryKeys.detailBySlug("vase", context);
const searchKey = productListingQueryKeys.search({ q: "vase" }, context);
const shipping = { eligibility: "OFFERED", options: [{ service: "PARCEL" }] };

describe("useSetBrowsingDestination", () => {
    let client: QueryClient;
    let unsubscribe: () => void;
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    beforeEach(() => {
        vi.clearAllMocks();
        client = new QueryClient({
            defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
        });
        // The listing page is on screen; its refetch stays pending so the cleared data is visible.
        client.setQueryData(detailKey, {
            item: { productListingId: "listing-1" },
            userState: { watchlist: { watching: true }, shipping },
        });
        client.setQueryData(searchKey, {
            pages: [{ products: [{ productListingId: "listing-1", userState: { shipping } }] }],
            pageParams: [undefined],
        });
        const observer = new QueryObserver(client, {
            queryKey: detailKey,
            queryFn: () => new Promise(() => {}),
        });
        unsubscribe = observer.subscribe(() => {});
    });

    afterEach(() => {
        unsubscribe();
        client.clear();
    });

    it("clears every cached assessment for the previous destination on success", async () => {
        api.set.mockResolvedValue({
            data: { version: 2, destination: { kind: "ADDRESS", addressId: "uaddr_2" } },
            response: { status: 200 },
        });
        const hook = renderHook(() => useSetBrowsingDestination(VIEWER), { wrapper });

        await act(() =>
            hook.result.current.mutateAsync({
                destination: { kind: "ADDRESS", addressId: "uaddr_2" },
                expectedVersion: 1,
            }),
        );

        expect(api.set).toHaveBeenCalledWith({
            body: { expectedVersion: 1, destination: { kind: "ADDRESS", addressId: "uaddr_2" } },
            cache: "no-store",
        });
        expect(client.getQueryData(geographyQueryKeys.browsingDestination(VIEWER))).toEqual({
            version: 2,
            destination: { kind: "ADDRESS", addressId: "uaddr_2" },
        });
        expect(client.getQueryData(detailKey)).toEqual({
            item: { productListingId: "listing-1" },
            userState: { watchlist: { watching: true } },
        });
        expect(client.getQueryState(detailKey)?.isInvalidated).toBe(true);
        expect(client.getQueryCache().find({ queryKey: searchKey })).toBeUndefined();
    });

    it("clears cached assessments when access to the destination is lost", async () => {
        api.set.mockResolvedValue({ error: { title: "Forbidden" }, response: { status: 403 } });
        const hook = renderHook(() => useSetBrowsingDestination(VIEWER), { wrapper });

        await act(async () => {
            await hook.result.current
                .mutateAsync({ destination: { kind: "NONE" }, expectedVersion: 1 })
                .catch(() => undefined);
        });

        expect(hook.result.current.problem).toBe("accessLost");
        expect(
            client.getQueryData<{ userState: Record<string, unknown> }>(detailKey)?.userState,
        ).not.toHaveProperty("shipping");
    });

    it("keeps cached assessments when the save conflicts", async () => {
        api.set.mockResolvedValue({ error: { title: "Conflict" }, response: { status: 409 } });
        const hook = renderHook(() => useSetBrowsingDestination(VIEWER), { wrapper });

        await act(async () => {
            await hook.result.current
                .mutateAsync({ destination: { kind: "NONE" }, expectedVersion: 1 })
                .catch(() => undefined);
        });

        expect(hook.result.current.problem).toBe("conflict");
        expect(
            client.getQueryData<{ userState: Record<string, unknown> }>(detailKey)?.userState,
        ).toHaveProperty("shipping", shipping);
    });
});
