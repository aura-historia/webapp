import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMovedFragmentRedirect } from "../useMovedFragmentRedirect.ts";

const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => mockNavigate,
}));

function visit(hash: string) {
    window.history.replaceState(null, "", `/de${hash}`);
    renderHook(() => useMovedFragmentRedirect());
}

describe("useMovedFragmentRedirect", () => {
    afterEach(() => {
        mockNavigate.mockClear();
        window.history.replaceState(null, "", "/");
    });

    it("sends the old pricing section link to the pricing page, replacing the entry", () => {
        visit("#pricing");
        expect(mockNavigate).toHaveBeenCalledWith({ to: "/$lng/pricing", replace: true });
    });

    it("sends the old dealers section link to the partner program", () => {
        visit("#dealers");
        expect(mockNavigate).toHaveBeenCalledWith({ to: "/$lng/partner-program", replace: true });
    });

    it("leaves the sections that are still on the landing page alone", () => {
        visit("#faq");
        visit("");
        visit("#toString");
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});
