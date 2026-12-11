import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import {
    discardPrivateShipping,
    stripPrivateShipping,
} from "@/data/internal/shipping/PrivateShippingCache.ts";

const shipping = { eligibility: "OFFERED", pricePreview: { service: "PARCEL" } };

function listing(productListingId: string, withShipping = true) {
    return {
        productListingId,
        shipping: { eligibility: "SUBJECT_TO_CONFIRMATION" },
        userState: {
            watchlist: { watching: false, notifications: false },
            ...(withShipping ? { shipping } : {}),
        },
    };
}

describe("stripPrivateShipping", () => {
    it("removes the personal shipping from a detail read and keeps the public one", () => {
        const detail = {
            item: { productListingId: "listing-1", title: "Vase" },
            shipping: { eligibility: "OFFERED" },
            userState: { watchlist: { watching: true }, shipping },
        };

        const stripped = stripPrivateShipping(detail);

        expect(stripped).toEqual({
            item: { productListingId: "listing-1", title: "Vase" },
            shipping: { eligibility: "OFFERED" },
            userState: { watchlist: { watching: true } },
        });
        expect(stripped.item).toBe(detail.item);
        expect(detail.userState.shipping).toBe(shipping);
    });

    it("removes it from every listing in infinite pages", () => {
        const data = {
            pages: [
                { products: [listing("listing-1"), listing("listing-2", false)], size: 2 },
                { products: [listing("listing-3", false)], size: 1 },
            ],
            pageParams: [undefined, "cursor"],
        };

        const stripped = stripPrivateShipping(data);

        const states = stripped.pages.flatMap((page) =>
            page.products.map((product) => product.userState),
        );
        expect(states.every((state) => !("shipping" in state))).toBe(true);
        expect(stripped.pages[0].products[1]).toBe(data.pages[0].products[1]);
        expect(stripped.pages[1]).toBe(data.pages[1]);
        expect(stripped.pageParams).toBe(data.pageParams);
        expect(stripped.pages[0].products[0].shipping).toEqual({
            eligibility: "SUBJECT_TO_CONFIRMATION",
        });
    });

    it("removes it from a plain array of listings", () => {
        const data = [listing("listing-1"), listing("listing-2")];

        const stripped = stripPrivateShipping(data);

        expect(stripped).not.toBe(data);
        expect(stripped.map((entry) => "shipping" in entry.userState)).toEqual([false, false]);
    });

    it("keeps the identity of data without a personal assessment", () => {
        const pages = {
            pages: [{ products: [listing("listing-1", false)] }],
            pageParams: [undefined],
        };
        const array = [listing("listing-1", false)];
        const date = new Date("2026-01-01T00:00:00Z");
        const withDate = { capturedAt: date, userState: null };

        expect(stripPrivateShipping(pages)).toBe(pages);
        expect(stripPrivateShipping(array)).toBe(array);
        expect(stripPrivateShipping(withDate)).toBe(withDate);
        expect(stripPrivateShipping(undefined)).toBeUndefined();
        expect(stripPrivateShipping("text")).toBe("text");
    });
});

describe("discardPrivateShipping", () => {
    const context = { language: "en", currency: "EUR" } as const;
    const activeKey = productListingQueryKeys.detailBySlug("vase", context);
    const inactiveKey = productListingQueryKeys.search({ q: "vase" }, context);
    const otherKey = ["geography", "addresses"] as const;
    let queryClient: QueryClient;
    let unsubscribe: () => void;
    const fetchActive = vi.fn();

    beforeEach(() => {
        fetchActive.mockReset();
        // The refetch never resolves, so the test sees the stripped data the invalidation keeps.
        fetchActive.mockReturnValue(new Promise(() => {}));
        queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
        });
        queryClient.setQueryData(activeKey, {
            item: { productListingId: "listing-1" },
            userState: { shipping },
        });
        queryClient.setQueryData(inactiveKey, {
            pages: [{ products: [listing("listing-1")] }],
            pageParams: [undefined],
        });
        queryClient.setQueryData(otherKey, [{ addressId: "address-1" }]);
        const observer = new QueryObserver(queryClient, {
            queryKey: activeKey,
            queryFn: fetchActive,
        });
        unsubscribe = observer.subscribe(() => {});
    });

    afterEach(() => {
        unsubscribe();
        queryClient.clear();
    });

    it("removes inactive listing reads, strips and refetches the shown ones", () => {
        discardPrivateShipping(queryClient);

        expect(queryClient.getQueryCache().find({ queryKey: inactiveKey })).toBeUndefined();
        expect(queryClient.getQueryData(activeKey)).toEqual({
            item: { productListingId: "listing-1" },
            userState: {},
        });
        expect(queryClient.getQueryState(activeKey)?.isInvalidated).toBe(true);
        expect(fetchActive).toHaveBeenCalledTimes(1);
        expect(queryClient.getQueryData(otherKey)).toEqual([{ addressId: "address-1" }]);
        expect(queryClient.getQueryState(otherKey)?.isInvalidated).toBe(false);
    });
});

describe("discardPrivateShipping with a first load in flight", () => {
    it("strips and refetches a listing whose first load lands afterwards", async () => {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const key = productListingQueryKeys.detailBySlug("vase", {
            language: "en",
            currency: "EUR",
        });
        let land: (value: unknown) => void = () => undefined;
        const queryFn = vi
            .fn()
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        land = resolve;
                    }),
            )
            .mockReturnValue(new Promise(() => {}));
        const observer = new QueryObserver(queryClient, { queryKey: key, queryFn });
        const unsubscribe = observer.subscribe(() => {});

        discardPrivateShipping(queryClient);
        // The response was read for the previous search location.
        land({ item: { productListingId: "listing-1" }, userState: { shipping } });

        await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
        expect(queryClient.getQueryData(key)).toEqual({
            item: { productListingId: "listing-1" },
            userState: {},
        });
        unsubscribe();
        queryClient.clear();
    });
});
