import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HeroShowcaseListing } from "@/data/internal/landing/HeroShowcase.ts";
import {
    FIRST_STEP_GRACE_MS,
    NARROW_IMAGES_PER_STEP,
    useHeroWall,
    WIDE_IMAGES_PER_STEP,
} from "../useHeroWall.ts";
import i18n from "@/i18n/i18nForTests";
import translationEN from "@/i18n/locales/en/translation.json";

const mockUseHeroShowcase = vi.hoisted(() => vi.fn());
const mockUseVerifiedImages = vi.hoisted(() => vi.fn());
const checkedGroups = vi.hoisted(() => ({
    last: [] as { urls: readonly string[]; wanted: number }[],
}));
const media = vi.hoisted(() => ({ wide: true, reduceMotion: false, inView: true }));

vi.mock("@/features/landing/hooks/useHeroShowcase.ts", () => ({
    useHeroShowcase: mockUseHeroShowcase,
}));
// The tests answer by URL: every candidate of the groups the hook asks to check, in order.
vi.mock("@/features/landing/hooks/useVerifiedImages.ts", () => ({
    useVerifiedImages: (
        groups: { urls: readonly string[]; wanted: number }[],
        concurrency: number,
    ) => {
        checkedGroups.last = groups;
        return mockUseVerifiedImages(
            [...new Set(groups.flatMap((group) => group.urls))],
            concurrency,
        );
    },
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
const EN_QUERIES = ["Louis XV commode", "Meissen figurine", "virgin mary oil painting"];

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

    afterEach(async () => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        await i18n.changeLanguage("de");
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

    it("checks a later step's images only while the step before it is on show", () => {
        const { result } = renderWall();
        const lastUrls = () => mockUseVerifiedImages.mock.calls.at(-1)?.[0] as string[];

        expect(lastUrls().some((url) => url.includes("madonna"))).toBe(false);
        advanceUntil(() => result.current.answered === 1);
        expect(lastUrls().some((url) => url.includes("madonna"))).toBe(true);
    });

    it.each([
        [true, WIDE_IMAGES_PER_STEP],
        [false, NARROW_IMAGES_PER_STEP],
    ])("wants as many fitting images per step as the wall shows (wide: %s)", (wide, wanted) => {
        media.wide = wide;
        renderWall();

        expect(checkedGroups.last[0].wanted).toBe(wanted);
        expect(WIDE_IMAGES_PER_STEP).toBe(20);
        expect(NARROW_IMAGES_PER_STEP).toBe(8);
    });

    it("checks the first 20 candidates on wide screens, and every one as a stand-in on phones", () => {
        mockUseHeroShowcase.mockReturnValue({
            data: {
                steps: SHOWCASE.steps.map((step, index) => ({
                    ...step,
                    listings: listings(["commode", "meissen", "madonna"][index], 30),
                })),
            },
            isError: false,
            isSuccess: true,
        });

        renderWall();
        expect(checkedGroups.last[0]).toMatchObject({ wanted: 20 });
        expect(checkedGroups.last[0].urls).toHaveLength(20);

        media.wide = false;
        renderWall();
        expect(checkedGroups.last[0]).toMatchObject({ wanted: 8 });
        expect(checkedGroups.last[0].urls).toHaveLength(30);
    });

    it("gives up on the first step once its open images can no longer make up its minimum", () => {
        // Eight images: three fit, three are refused, two are still loading; six are needed.
        mockUseVerifiedImages.mockImplementation(
            (urls: readonly string[]) =>
                new Map(
                    urls
                        .slice(0, 6)
                        .map((url, index) => [
                            url,
                            index < 3 ? ("ok" as const) : ("rejected" as const),
                        ]),
                ),
        );
        const { result } = renderWall();

        expect(result.current.status).toBe("off");
    });

    it("waits briefly for the rest of the first step's images, then keeps its cards in place", () => {
        let settled = 6;
        mockUseVerifiedImages.mockImplementation(
            (urls: readonly string[]) =>
                new Map(urls.slice(0, settled).map((url) => [url, "ok" as const])),
        );
        const { result, rerender } = renderWall();

        expect(result.current.status).toBe("pending");
        act(() => vi.advanceTimersByTime(FIRST_STEP_GRACE_MS));
        expect(result.current.status).toBe("shown");
        const shownListings = result.current.listings;
        expect(shownListings).toHaveLength(6);

        // The last two images check out after the wall has appeared: no card changes place.
        settled = 8;
        rerender();
        expect(result.current.listings).toBe(shownListings);
    });

    it("shows the wall at once when all of the first step's images have answered", () => {
        const { result } = renderWall();

        expect(result.current.status).toBe("shown");
        expect(result.current.listings).toHaveLength(8);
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

        // It rests on the first answer: lit outside the copy, dim behind it, not half lit.
        expect(result.current).toMatchObject({
            status: "shown",
            answered: 0,
            answerKey: "first",
            placeholder: QUERIES[0],
            showControl: false,
            still: true,
        });
    });

    it("waits through a language switch, then starts the demo over in the new language", async () => {
        const { result, rerender } = renderWall();
        advanceUntil(() => result.current.answered === 1);

        // The new language's listings are loading; the old ones are kept as placeholder data.
        mockUseHeroShowcase.mockReturnValue({
            data: SHOWCASE,
            isError: false,
            isSuccess: true,
            isPlaceholderData: true,
        });
        // The test setup loads German only.
        i18n.addResourceBundle("en", "translation", translationEN);
        await act(async () => {
            await i18n.changeLanguage("en");
        });
        rerender();
        expect(result.current.status).toBe("pending");
        expect(result.current.placeholder).toBe(EN_QUERIES[0]);

        mockUseHeroShowcase.mockReturnValue({
            data: {
                steps: SHOWCASE.steps.map((step, index) => ({ ...step, query: EN_QUERIES[index] })),
            },
            isError: false,
            isSuccess: true,
        });
        rerender();
        expect(result.current).toMatchObject({ status: "shown", answered: -1 });

        advanceUntil(() => result.current.answered === 0);
        expect(result.current.placeholder).toBe(EN_QUERIES[0]);
    });

    it("shows the new prices once a currency switch has loaded them", () => {
        const { result, rerender } = renderWall();
        advanceUntil(() => result.current.answered === 0);
        expect(result.current.listings[0].price.currency).toBe("EUR");

        mockUseHeroShowcase.mockReturnValue({
            data: {
                steps: SHOWCASE.steps.map((step) => ({
                    ...step,
                    listings: step.listings.map((listing) => ({
                        ...listing,
                        price: { amount: 120000, currency: "USD" },
                    })),
                })),
            },
            isError: false,
            isSuccess: true,
        });
        rerender();

        expect(result.current.listings[0].price.currency).toBe("USD");
        expect(result.current.listings.map((listing) => listing.productListingId)).toEqual(
            SHOWCASE.steps[0].listings.map((listing) => listing.productListingId),
        );
    });

    it("keeps a shown wall when the screen narrows, with the images already checked", () => {
        // Wide: the first step's twelve images are checked; only the last six fit.
        mockUseHeroShowcase.mockReturnValue({
            data: {
                steps: SHOWCASE.steps.map((step, index) => ({
                    ...step,
                    listings: listings(["commode", "meissen", "madonna"][index], 16),
                })),
            },
            isError: false,
            isSuccess: true,
        });
        mockUseVerifiedImages.mockImplementation(
            (urls: readonly string[]) =>
                new Map(
                    urls.map((url, index) => [
                        url,
                        index >= 6 && index < 12 ? ("ok" as const) : ("rejected" as const),
                    ]),
                ),
        );
        const { result, rerender } = renderWall();
        expect(result.current.status).toBe("shown");

        media.wide = false;
        rerender();

        expect(result.current).toMatchObject({ status: "shown", layout: "narrow" });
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
