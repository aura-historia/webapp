import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";

const mocks = vi.hoisted(() => ({
    auth: { user: undefined as { userId: string } | undefined, isResolved: true },
    destination: {
        isPending: false,
        isError: false,
        data: undefined as { destination: { kind: string } } | undefined,
    },
    fetching: 0,
    useBrowsingDestination: vi.fn(),
}));

vi.mock("@/features/authentication/hooks/useResolvedAuth.ts", () => ({
    useResolvedAuth: () => mocks.auth,
}));

vi.mock("@/features/account-management/hooks/useBrowsingDestination.ts", () => ({
    useBrowsingDestination: (...args: unknown[]) => {
        mocks.useBrowsingDestination(...args);
        return mocks.destination;
    },
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@tanstack/react-query")>()),
    useIsFetching: () => mocks.fetching,
}));

function viewer(hasAssessment = false, hasPublicShipping = true, enabled = true) {
    return renderHook(() => useShippingViewer({ hasAssessment, hasPublicShipping, enabled })).result
        .current;
}

describe("useShippingViewer", () => {
    beforeEach(() => {
        mocks.auth = { user: { userId: "user-1" }, isResolved: true };
        mocks.destination = {
            isPending: false,
            isError: false,
            data: { destination: { kind: "ADDRESS" } },
        };
        mocks.fetching = 0;
        mocks.useBrowsingDestination.mockClear();
    });

    it("is assessed with a search location and an assessment", () => {
        expect(viewer(true)).toBe("assessed");
        mocks.destination = {
            ...mocks.destination,
            data: { destination: { kind: "COUNTRY_POSTAL" } },
        };
        expect(viewer(true)).toBe("assessed");
    });

    it("never shows a cached assessment before sign-in resolves", () => {
        mocks.auth = { user: undefined, isResolved: false };
        expect(viewer(true)).toBe("checking");
    });

    it("never shows a cached assessment to a signed-out viewer", () => {
        mocks.auth = { user: undefined, isResolved: true };
        expect(viewer(true)).toBe("signedOut");
    });

    it("never shows a cached assessment once the search location is cleared", () => {
        mocks.destination = { ...mocks.destination, data: { destination: { kind: "NONE" } } };
        expect(viewer(true)).toBe("noLocation");
    });

    it("is checking while sign-in resolves", () => {
        mocks.auth = { user: undefined, isResolved: false };
        expect(viewer()).toBe("checking");
    });

    it("is signed out without a user and does not read the destination", () => {
        mocks.auth = { user: undefined, isResolved: true };
        expect(viewer()).toBe("signedOut");
        expect(mocks.useBrowsingDestination).toHaveBeenCalledWith("", false);
    });

    it("reads the signed-in user's destination", () => {
        viewer();
        expect(mocks.useBrowsingDestination).toHaveBeenCalledWith("user-1", true);
    });

    it("reads no destination when disabled (withdrawn listings)", () => {
        viewer(false, true, false);
        expect(mocks.useBrowsingDestination).toHaveBeenCalledWith("user-1", false);
    });

    it("is checking while the destination loads", () => {
        mocks.destination = { ...mocks.destination, isPending: true, data: undefined };
        expect(viewer()).toBe("checking");
    });

    it("is unavailable when the destination fails to load", () => {
        mocks.destination = { ...mocks.destination, isError: true, data: undefined };
        expect(viewer()).toBe("unavailable");
    });

    it("has no location without a destination or with kind NONE", () => {
        mocks.destination = { ...mocks.destination, data: undefined };
        expect(viewer()).toBe("noLocation");
        mocks.destination = { ...mocks.destination, data: { destination: { kind: "NONE" } } };
        expect(viewer()).toBe("noLocation");
    });

    it("is checking while the listing detail refetches with a destination", () => {
        mocks.fetching = 1;
        expect(viewer()).toBe("checking");
    });

    it("is unavailable when published terms got no assessment", () => {
        expect(viewer()).toBe("unavailable");
    });

    it("has no terms to assess when the listing has no public shipping", () => {
        expect(viewer(false, false)).toBe("noTerms");
    });
});
