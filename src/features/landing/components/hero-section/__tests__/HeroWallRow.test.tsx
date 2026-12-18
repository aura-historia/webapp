import { act, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { HeroShowcaseListing } from "@/data/internal/landing/HeroShowcase.ts";
import {
    HeroWallColumns,
    HeroWallRow,
    wallSlot,
    ROW_DRIFT_PX_PER_S,
    ROW_LEAVE_MS,
} from "@/features/landing/components/hero-section/HeroWall.tsx";
import { renderWithRouter, stubMatchMedia } from "@/test/utils.tsx";

type RowProps = Parameters<typeof HeroWallRow>[0];

function listings(prefix: string, count = 8): HeroShowcaseListing[] {
    return Array.from({ length: count }, (_, index) => ({
        productListingId: `${prefix}_${index}`,
        productListingTitleSlugId: `${prefix}-${index}`,
        title: `${prefix} ${index}`,
        providerName: `${prefix} dealer ${index}`,
        partner: false,
        country: "FR" as CountryCode,
        price: { amount: 100000, currency: "EUR" },
        imageUrl: `https://dealer.example/${prefix}/${index}.jpg`,
    }));
}

let setProps: (next: Partial<RowProps>) => void = () => {};

function Harness(initial: RowProps) {
    const [props, set] = useState(initial);
    setProps = (next) => set((current) => ({ ...current, ...next }));
    return <HeroWallRow {...props} />;
}

async function renderRow(overrides: Partial<RowProps> = {}) {
    const props: RowProps = {
        listings: listings("commode"),
        answered: 0,
        answerKey: "first",
        animate: true,
        still: true,
        onInteract: vi.fn(),
        ...overrides,
    };
    let container: HTMLElement | undefined;
    await act(async () => {
        container = renderWithRouter(<Harness {...props} />, { initialEntries: ["/"] }).container;
    });
    const row = (container as HTMLElement).querySelector(".catalogue-wall-row") as HTMLElement;
    const scroller = row.firstElementChild as HTMLElement;
    return { props, row, scroller };
}

/** The timers the row uses, animation frames included. */
const TIMERS = [
    "setTimeout",
    "clearTimeout",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "performance",
] as const;

/** Gives the scroller the geometry jsdom lacks: eight 140px cards in a 390px row, 866px to scroll. */
function layOut(scroller: HTMLElement) {
    let left = 0;
    Object.defineProperty(scroller, "clientWidth", { configurable: true, value: 390 });
    Object.defineProperty(scroller, "scrollWidth", { configurable: true, value: 1256 });
    Object.defineProperty(scroller, "scrollLeft", {
        configurable: true,
        get: () => left,
        set: (value: number) => {
            left = Math.max(0, Math.min(866, value));
        },
    });
}

function cardTexts(scroller: HTMLElement) {
    return [...scroller.querySelectorAll("a")].map((card) => card.textContent);
}

describe("HeroWallRow", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("scrolls sideways freely, without snap points, through at most eight cards", async () => {
        const { row, scroller } = await renderRow({ listings: listings("commode", 10) });

        expect(row).toHaveAttribute("aria-hidden", "true");
        expect(scroller).toHaveClass("overflow-x-auto");
        expect(scroller.className).not.toMatch(/snap/);
        const cards = scroller.querySelectorAll("a");
        expect(cards).toHaveLength(8);
        for (const card of cards) {
            expect(card.className).not.toMatch(/snap/);
            expect(card).toHaveAttribute("tabindex", "-1");
        }
    });

    it("hands the row to the visitor at the first touch, swipe or wheel", async () => {
        const onInteract = vi.fn();
        const { scroller } = await renderRow({ onInteract });

        fireEvent.pointerDown(scroller);
        fireEvent.touchStart(scroller);
        fireEvent.wheel(scroller);

        expect(onInteract).toHaveBeenCalledTimes(3);
    });

    it("drifts on smoothly while the demo runs, and not while it holds still", async () => {
        const { scroller } = await renderRow({ still: true });
        layOut(scroller);
        vi.useFakeTimers({ toFake: [...TIMERS] });

        act(() => vi.advanceTimersByTime(2000));
        expect(scroller.scrollLeft).toBe(0);

        act(() => setProps({ still: false }));
        act(() => vi.advanceTimersByTime(2000));
        // Two seconds at the drift's speed, give or take the first frame.
        expect(scroller.scrollLeft).toBeGreaterThanOrEqual(ROW_DRIFT_PX_PER_S * 1.9 - 1);
        expect(scroller.scrollLeft).toBeLessThanOrEqual(ROW_DRIFT_PX_PER_S * 2);

        act(() => setProps({ still: true }));
        const held = scroller.scrollLeft;
        act(() => vi.advanceTimersByTime(2000));
        expect(scroller.scrollLeft).toBe(held);
    });

    it("drifts on from wherever the row was moved, and stops at its end", async () => {
        const { scroller } = await renderRow({ still: false });
        layOut(scroller);
        vi.useFakeTimers({ toFake: [...TIMERS] });
        act(() => setProps({ still: true }));
        act(() => setProps({ still: false }));

        scroller.scrollLeft = 300;
        act(() => vi.advanceTimersByTime(1000));
        expect(scroller.scrollLeft).toBeGreaterThan(300);
        expect(scroller.scrollLeft).toBeLessThanOrEqual(300 + ROW_DRIFT_PX_PER_S);

        scroller.scrollLeft = 860;
        act(() => vi.advanceTimersByTime(5000));
        expect(scroller.scrollLeft).toBe(866);
        // At the end the drift stops asking for frames, and the cards lose their sub-pixel offset.
        expect(vi.getTimerCount()).toBe(0);
        expect((scroller.firstElementChild as HTMLElement).style.transform).toBe("");
    });

    it("moves the strip of cards by the fraction of a pixel the scroll position cannot hold", async () => {
        const { scroller } = await renderRow({ still: true });
        layOut(scroller);
        vi.useFakeTimers({ toFake: [...TIMERS] });
        act(() => setProps({ still: false }));

        // 21 frames of 16ms: 0.336s at 20px a second, 6.72px, so 6 whole pixels and a fraction.
        act(() => vi.advanceTimersByTime(21 * 16));
        const strip = scroller.firstElementChild as HTMLElement;
        expect(scroller.scrollLeft).toBe(6);
        expect(strip.style.transform).toMatch(/^translate3d\(-0\.\d+px, 0(px)?, 0(px)?\)$/);

        act(() => setProps({ still: true }));
        expect(strip.style.transform).toBe("");
    });

    it("lights the first answer's cards in place, without a swap", async () => {
        const { row, scroller } = await renderRow({ answered: -1 });

        act(() => setProps({ answered: 0 }));

        expect(row).not.toHaveAttribute("data-leaving");
        expect(scroller.querySelectorAll("[data-state='lit']")).toHaveLength(8);
        expect(scroller.querySelector("[data-deal]")).toBeNull();
    });

    it("lets the old cards leave, returns to the start and deals the next answer in", async () => {
        const { row, scroller } = await renderRow();
        layOut(scroller);
        vi.useFakeTimers({ toFake: [...TIMERS] });
        scroller.scrollLeft = 304;

        act(() => setProps({ answered: 1, answerKey: "step-1", listings: listings("meissen") }));

        expect(row).toHaveAttribute("data-leaving", "true");
        expect(cardTexts(scroller)[0]).toContain("commode dealer 0");

        act(() => vi.advanceTimersByTime(ROW_LEAVE_MS));

        expect(row).not.toHaveAttribute("data-leaving");
        expect(scroller.scrollLeft).toBe(0);
        expect(cardTexts(scroller)[0]).toContain("meissen dealer 0");
        const dealt = scroller.querySelectorAll<HTMLElement>("[data-deal]");
        expect(dealt).toHaveLength(8);
        expect(dealt[1].style.getPropertyValue("--wall-delay")).toBe("70ms");
    });

    it("shows new prices for the same listings, as after a currency switch", async () => {
        const { scroller } = await renderRow();
        const inDollars = listings("commode").map(
            (listing): HeroShowcaseListing => ({
                ...listing,
                price: { amount: 120000, currency: "USD" },
            }),
        );

        act(() => setProps({ listings: inDollars }));

        expect(cardTexts(scroller)[0]).toMatch(/\$/);
        expect(scroller.querySelector("[data-deal]")).toBeNull();
    });

    it("swaps at once, without leaving or dealing, when answers do not animate", async () => {
        const { row, scroller } = await renderRow({ animate: false });

        act(() => setProps({ answered: 1, answerKey: "step-1", listings: listings("meissen") }));

        expect(row).not.toHaveAttribute("data-leaving");
        expect(cardTexts(scroller)[0]).toContain("meissen dealer 0");
        expect(scroller.querySelector("[data-deal]")).toBeNull();
    });
});

describe("HeroWallColumns", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    async function columnsAt(width: number) {
        stubMatchMedia((query) => {
            const min = /min-width: (\d+)px/.exec(query);
            return min ? width >= Number(min[1]) : false;
        });
        let container: HTMLElement | undefined;
        await act(async () => {
            container = renderWithRouter(
                <HeroWallColumns
                    listings={listings("commode")}
                    answered={0}
                    answerKey="first"
                    animate={false}
                    still
                />,
                { initialEntries: ["/"] },
            ).container;
        });
        return (container as HTMLElement).querySelectorAll(".catalogue-wall-track");
    }

    it.each([
        [768, 5],
        [1024, 7],
        [1440, 9],
        [1920, 11],
    ])("draws only the columns a %ipx screen shows: %i", async (width, count) => {
        expect(await columnsAt(width)).toHaveLength(count);
    });

    it("keeps the three columns behind the copy dim at every width", async () => {
        const columns = await columnsAt(768);
        const dim = [...columns].map(
            (column) => column.querySelector("[data-state]")?.getAttribute("data-state") === "dim",
        );

        expect(dim).toEqual([false, true, true, true, false]);
    });
});

describe("wallSlot", () => {
    it.each([6, 8, 10, 11, 12, 15, 20])(
        "never repeats a listing down a column, nor starts two columns alike, with %i listings",
        (count) => {
            const columns = Array.from({ length: 11 }, (_, column) =>
                Array.from({ length: 6 }, (_, row) => wallSlot(row, column, count)),
            );
            for (const column of columns) expect(new Set(column).size).toBe(6);
            const starts = columns.map((column) => column[0]);
            expect(new Set(starts).size).toBe(Math.min(count, 11));
        },
    );
});
