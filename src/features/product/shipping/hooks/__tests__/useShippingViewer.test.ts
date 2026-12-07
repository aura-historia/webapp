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

function viewer(hasAssessment = false) {
    return renderHook(() => useShippingViewer(hasAssessment)).result.current;
}

describe("useShippingViewer", () => {
    beforeEach(() => {
        mocks.auth = { user: { userId: "user-1" }, isResolved: true };
        mocks.destination = {
            isPending: false,
            isError: false,
            data: { destination: { kind: "SAVED_ADDRESS" } },
        };
        mocks.fetching = 0;
        mocks.useBrowsingDestination.mockClear();
    });

    it("is assessed whenever the assessment is there", () => {
        mocks.auth = { user: undefined, isResolved: false };
        expect(viewer(true)).toBe("assessed");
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

    it("is unavailable when a destination is set but no assessment came back", () => {
        expect(viewer()).toBe("unavailable");
    });
});
