import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HeroShowcaseListing } from "@/data/internal/landing/HeroShowcase.ts";
import { useHeroWall } from "../useHeroWall.ts";

const mockUseHeroShowcase = vi.hoisted(() => vi.fn());
const mockUseVerifiedImages = vi.hoisted(() => vi.fn());
const media = vi.hoisted(() => ({ wide: true, reduceMotion: false, inView: true }));

vi.mock("@/features/landing/hooks/useHeroShowcase.ts", () => ({
    useHeroShowcase: mockUseHeroShowcase,
}));
vi.mock("@/features/landing/hooks/useVerifiedImages.ts", () => ({
    useVerifiedImages: mockUseVerifiedImages,
}));
vi.mock("react-intersection-observer", () => ({
    useInView: () => ({ ref: () => {}, inView: media.inView }),
}));
vi.mock("@/hooks/common/useMediaQuery.ts", () => ({
    useMediaQuery: (query: string) =>
        query.includes("reduced-motion") ? media.reduceMotion : media.wide,
}));

// The German example queries from the translations the tests load.
const QUERIES = ["Louis XV Kommode", "Meissen Figur", "Madonna Ölgemälde"];

function listings(prefix: string, count = 8): HeroShowcaseListing[] {
    return Array.from({ length: count }, (_, index) => ({
        productListingId: `${prefix}_${index}`,
        productListingTitleSlugId: `${prefix}-${index}`,
        title: `${prefix} ${index}`,
        providerName: `Dealer ${index}`,
        partner: false,
        price: { amount: 100000, currency: "EUR" },
        imageUrl: `https://dealer.example/${prefix}/${index}.jpg`,
    }));
}

const SHOWCASE = {
    steps: [
        { query: QUERIES[0], listings: listings("commode") },
        { query: QUERIES[1], listings: listings("meissen") },
        { query: QUERIES[2], listings: listings("madonna") },
    ],
};

/** Every image the hook asks about loaded and fits the wall. */
function allImagesFit(urls: readonly string[]) {
    return new Map(urls.map((url) => [url, "ok" as const]));
}

function renderWall() {
    return renderHook(() => useHeroWall());
}

/** Moves the clock in small steps until the condition holds (or fails after a minute). */
function advanceUntil(condition: () => boolean) {
    for (let elapsed = 0; elapsed < 60_000 && !condition(); elapsed += 50) {
        act(() => vi.advanceTimersByTime(50));
    }
    expect(condition()).toBe(true);
}

describe("useHeroWall", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        media.wide = true;
        media.reduceMotion = false;
        media.inView = true;
        mockUseHeroShowcase.mockReturnValue({ data: SHOWCASE, isError: false, isSuccess: true });
        mockUseVerifiedImages.mockImplementation(allImagesFit);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it("fetches once hydrated", () => {
        renderWall();

        expect(mockUseHeroShowcase).toHaveBeenCalledWith(true);
    });

    it("shows the first query while the listings load", () => {
        mockUseHeroShowcase.mockReturnValue({ data: undefined, isError: false, isSuccess: false });
        const { result } = renderWall();

        expect(result.current).toMatchObject({ status: "pending", placeholder: QUERIES[0] });
    });

    it("stays pending, not off, while the first step's images are still loading", () => {
        mockUseVerifiedImages.mockImplementation(
            (urls: readonly string[]) =>
                new Map(urls.slice(0, 2).map((url) => [url, "ok" as const])),
        );
        const { result } = renderWall();

        expect(result.current.status).toBe("pending");
    });

    it("checks the first step's images first, and the others once the wall is up", () => {
        renderWall();
        const calls = mockUseVerifiedImages.mock.calls.map(([urls]) => urls as string[]);

        expect(calls[0].every((url) => url.includes("commode"))).toBe(true);
        expect(calls.at(-1)?.some((url) => url.includes("meissen"))).toBe(true);
    });

    it("keeps a wall that is up when a later request fails", () => {
        const { result, rerender } = renderWall();
        mockUseHeroShowcase.mockReturnValue({ data: SHOWCASE, isError: true, isSuccess: false });
        rerender();

        expect(result.current.status).toBe("shown");
    });

    it("stays off with Save-Data, without fetching", () => {
        vi.stubGlobal("navigator", { ...navigator, connection: { saveData: true } });
        const { result } = renderWall();

        expect(result.current.status).toBe("off");
        expect(result.current.placeholder).toBeUndefined();
        expect(mockUseHeroShowcase).toHaveBeenCalledWith(false);
    });

    it("stays off when the listings cannot be loaded, so the field types its own examples", () => {
        mockUseHeroShowcase.mockReturnValue({ data: undefined, isError: true, isSuccess: false });
        const { result } = renderWall();

        expect(result.current).toMatchObject({ status: "off", placeholder: undefined });
    });

    it("stays off when too few of the first step's images fit the wall", () => {
        mockUseVerifiedImages.mockImplementation(
            (urls: readonly string[]) => new Map(urls.map((url) => [url, "rejected" as const])),
        );
        const { result } = renderWall();

        expect(result.current.status).toBe("off");
    });

    it("plays every query, then the first again, where the wall rests", () => {
        const { result } = renderWall();

        expect(result.current).toMatchObject({
            status: "shown",
            layout: "wide",
            answered: -1,
            showControl: true,
            still: false,
        });
        expect(result.current.listings[0].title).toBe("commode 0");

        advanceUntil(() => result.current.answered === 0);
        expect(result.current).toMatchObject({ placeholder: QUERIES[0], answerKey: "first" });

        advanceUntil(() => result.current.answered === 1);
        expect(result.current.placeholder).toBe(QUERIES[1]);
        expect(result.current.listings[0].title).toBe("meissen 0");
        expect(result.current.answerKey).toBe("step-1");

        advanceUntil(() => result.current.answered === 2);
        expect(result.current.listings[0].title).toBe("madonna 0");

        advanceUntil(() => result.current.answered === 3);
        // The typewriter marks itself finished a tick after the last query is complete.
        advanceUntil(() => !result.current.showControl);
        expect(result.current).toMatchObject({
            placeholder: QUERIES[0],
            answerKey: "step-3",
            showControl: false,
            still: true,
        });
        expect(result.current.listings[0].title).toBe("commode 0");
    });

    it("plays every query on phones too, and rests on the first", () => {
        media.wide = false;
        const { result } = renderWall();

        advanceUntil(() => result.current.answered === 1);
        expect(result.current).toMatchObject({ layout: "narrow", answerKey: "step-1" });
        expect(result.current.listings[0].title).toBe("meissen 0");

        advanceUntil(() => result.current.answered === 3);
        advanceUntil(() => !result.current.showControl);
        expect(result.current).toMatchObject({
            layout: "narrow",
            placeholder: QUERIES[0],
            answerKey: "step-3",
            showControl: false,
            still: true,
        });
        expect(result.current.listings[0].title).toBe("commode 0");
    });

    it("holds the wall and the typing while paused", () => {
        const { result } = renderWall();
        advanceUntil(() => result.current.placeholder === "Lou");

        act(() => result.current.togglePause());
        act(() => vi.advanceTimersByTime(10_000));

        expect(result.current).toMatchObject({ paused: true, still: true, placeholder: "Lou" });
    });

    it("ends the demo for good when the visitor uses the search field", () => {
        const { result } = renderWall();
        advanceUntil(() => result.current.answered === 0);

        act(() => result.current.stop());
        act(() => vi.advanceTimersByTime(30_000));

        expect(result.current).toMatchObject({
            answered: 0,
            placeholder: QUERIES[0],
            showControl: false,
            still: true,
        });
    });

    it("ends the demo when the visitor uses the field before the wall has appeared", () => {
        mockUseHeroShowcase.mockReturnValue({ data: undefined, isError: false, isSuccess: false });
        const { result, rerender } = renderWall();

        act(() => result.current.stop());
        mockUseHeroShowcase.mockReturnValue({ data: SHOWCASE, isError: false, isSuccess: true });
        rerender();
        act(() => vi.advanceTimersByTime(30_000));

        expect(result.current).toMatchObject({
            status: "shown",
            answered: -1,
            placeholder: QUERIES[0],
            showControl: false,
            still: true,
        });
    });

    it("holds the typing while the hero is off screen", () => {
        const { result, rerender } = renderWall();
        advanceUntil(() => result.current.placeholder === "Lou");

        media.inView = false;
        rerender();
        act(() => vi.advanceTimersByTime(10_000));

        expect(result.current).toMatchObject({ placeholder: "Lou", still: true });
    });

    it("shows the first answer still under reduced motion, without a control", () => {
        media.reduceMotion = true;
        const { result } = renderWall();

        expect(result.current).toMatchObject({
            status: "shown",
            answered: 0,
            placeholder: QUERIES[0],
            animate: false,
            still: true,
            showControl: false,
        });
        // The later steps never show, so their images are never loaded.
        const urls = mockUseVerifiedImages.mock.calls.flatMap(([checked]) => checked as string[]);
        expect(urls.some((url) => url.includes("meissen"))).toBe(false);
    });

    it("leaves the previous answer standing when a step has too few usable images", () => {
        mockUseVerifiedImages.mockImplementation(
            (urls: readonly string[]) =>
                new Map(
                    urls.map((url) => [url, url.includes("meissen") ? "rejected" : "ok"] as const),
                ),
        );
        const { result } = renderWall();

        advanceUntil(() => result.current.answered === 1);

        expect(result.current.listings[0].title).toBe("commode 0");
        expect(result.current.answerKey).toBe("first");
    });
});
