import { act, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { HeroShowcaseListing } from "@/data/internal/landing/HeroShowcase.ts";
import {
    HeroWallRow,
    ROW_GLIDE_MS,
    ROW_LEAVE_MS,
} from "@/features/landing/components/hero-section/HeroWall.tsx";
import { renderWithRouter } from "@/test/utils.tsx";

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

/** Gives the scroller the geometry jsdom lacks: 140px cards 12px apart, in a 390px row. */
function layOut(scroller: HTMLElement) {
    Object.defineProperty(scroller, "clientWidth", { configurable: true, value: 390 });
    Object.defineProperty(scroller, "scrollWidth", { configurable: true, value: 1256 });
    [...scroller.children].forEach((card, index) => {
        Object.defineProperty(card, "offsetLeft", { configurable: true, value: 20 + index * 152 });
    });
    const scrollBy = vi.fn();
    scroller.scrollBy = scrollBy;
    return scrollBy;
}

function cardTexts(scroller: HTMLElement) {
    return [...scroller.querySelectorAll("a")].map((card) => card.textContent);
}

describe("HeroWallRow", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("scrolls sideways and snaps to each of at most eight cards", async () => {
        const { row, scroller } = await renderRow({ listings: listings("commode", 10) });

        expect(row).toHaveAttribute("aria-hidden", "true");
        expect(scroller).toHaveClass("overflow-x-auto", "snap-x", "snap-mandatory");
        const cards = scroller.querySelectorAll("a");
        expect(cards).toHaveLength(8);
        for (const card of cards) {
            expect(card).toHaveClass("snap-start");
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

    it("glides on by one card while the demo runs, and not while it holds still", async () => {
        const { scroller } = await renderRow({ still: true });
        const scrollBy = layOut(scroller);
        vi.useFakeTimers();

        act(() => vi.advanceTimersByTime(ROW_GLIDE_MS * 2));
        expect(scrollBy).not.toHaveBeenCalled();

        act(() => setProps({ still: false }));
        act(() => vi.advanceTimersByTime(ROW_GLIDE_MS));
        expect(scrollBy).toHaveBeenCalledWith({ left: 152, behavior: "smooth" });

        // At the end of the row it waits for the next answer.
        scroller.scrollLeft = 1256 - 390;
        scrollBy.mockClear();
        act(() => vi.advanceTimersByTime(ROW_GLIDE_MS));
        expect(scrollBy).not.toHaveBeenCalled();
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
        vi.useFakeTimers();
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

    it("swaps at once, without leaving or dealing, when answers do not animate", async () => {
        const { row, scroller } = await renderRow({ animate: false });

        act(() => setProps({ answered: 1, answerKey: "step-1", listings: listings("meissen") }));

        expect(row).not.toHaveAttribute("data-leaving");
        expect(cardTexts(scroller)[0]).toContain("meissen dealer 0");
        expect(scroller.querySelector("[data-deal]")).toBeNull();
    });
});
