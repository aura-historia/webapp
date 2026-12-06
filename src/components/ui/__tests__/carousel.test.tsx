import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/utils.tsx";

const scrollPrev = vi.fn();
const scrollNext = vi.fn();

vi.mock("embla-carousel-react", () => ({
    default: () => [
        () => {},
        {
            scrollPrev,
            scrollNext,
            canScrollPrev: () => true,
            canScrollNext: () => true,
            on: () => {},
            off: () => {},
        },
    ],
}));

const { Carousel, CarouselContent, CarouselItem } = await import("@/components/ui/carousel.tsx");

function renderCarousel() {
    render(
        <Carousel aria-label="Similar items">
            <CarouselContent>
                <CarouselItem>
                    <a href="/a">First</a>
                    <input aria-label="Note" />
                    <div role="slider" aria-label="Zoom" aria-valuenow={1} tabIndex={0} />
                </CarouselItem>
            </CarouselContent>
        </Carousel>,
    );
}

describe("Carousel", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("is a named carousel region", () => {
        renderCarousel();

        expect(screen.getByRole("region", { name: "Similar items" })).toHaveAttribute(
            "aria-roledescription",
            "carousel",
        );
    });

    it("pages with the arrow keys from a slide", () => {
        renderCarousel();
        scrollPrev.mockClear();
        scrollNext.mockClear();

        fireEvent.keyDown(screen.getByRole("link", { name: "First" }), { key: "ArrowRight" });
        fireEvent.keyDown(screen.getByRole("link", { name: "First" }), { key: "ArrowLeft" });

        expect(scrollNext).toHaveBeenCalledTimes(1);
        expect(scrollPrev).toHaveBeenCalledTimes(1);
    });

    it("leaves the arrow keys to fields and arrow-key widgets", () => {
        renderCarousel();
        scrollNext.mockClear();

        const field = screen.getByRole("textbox", { name: "Note" });
        const slider = screen.getByRole("slider", { name: "Zoom" });
        const fieldEvent = fireEvent.keyDown(field, { key: "ArrowRight" });
        fireEvent.keyDown(slider, { key: "ArrowRight" });

        expect(scrollNext).not.toHaveBeenCalled();
        expect(fieldEvent).toBe(true);
    });

    it("leaves modified arrow keys to the browser", () => {
        renderCarousel();
        scrollPrev.mockClear();
        const slide = screen.getByRole("link", { name: "First" });

        fireEvent.keyDown(slide, { key: "ArrowLeft", altKey: true });
        fireEvent.keyDown(slide, { key: "ArrowLeft", metaKey: true });
        fireEvent.keyDown(slide, { key: "ArrowLeft", ctrlKey: true });
        fireEvent.keyDown(slide, { key: "ArrowLeft", shiftKey: true });

        expect(scrollPrev).not.toHaveBeenCalled();
    });

    it("glides by default and jumps under reduced motion", () => {
        renderCarousel();
        const slide = screen.getByRole("link", { name: "First" });
        scrollNext.mockClear();
        scrollPrev.mockClear();

        stubMatchMedia(() => false);
        fireEvent.keyDown(slide, { key: "ArrowRight" });
        stubMatchMedia((query) => query === "(prefers-reduced-motion: reduce)");
        fireEvent.keyDown(slide, { key: "ArrowLeft" });

        expect(scrollNext).toHaveBeenCalledWith(false);
        expect(scrollPrev).toHaveBeenCalledWith(true);
    });
});
