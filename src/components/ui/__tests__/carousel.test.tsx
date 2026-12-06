import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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
});
