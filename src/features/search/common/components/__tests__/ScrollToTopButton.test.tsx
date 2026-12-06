import { render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/utils.tsx";
import { ScrollToTopButton } from "../ScrollToTopButton.tsx";

describe("ScrollToTopButton", () => {
    beforeEach(() => {
        Object.defineProperty(globalThis, "scrollY", {
            writable: true,
            configurable: true,
            value: 0,
        });

        vi.spyOn(globalThis, "scrollTo").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        document.body.innerHTML = "";
    });

    it("should not be visible when scrollY < 300", () => {
        render(<ScrollToTopButton />);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("should be visible when scrollY > 300", () => {
        globalThis.scrollY = 400;
        render(<ScrollToTopButton />);

        fireEvent.scroll(window);

        expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("should call scrollTo on click", () => {
        globalThis.scrollY = 400;
        render(<ScrollToTopButton />);

        fireEvent.scroll(window);
        const button = screen.getByRole("button");
        fireEvent.click(button);

        expect(window.scrollTo).toHaveBeenCalledWith({
            top: 0,
            behavior: "smooth",
        });
    });

    it("jumps without smooth scrolling under reduced motion", () => {
        stubMatchMedia((query) => query === "(prefers-reduced-motion: reduce)");
        globalThis.scrollY = 400;
        render(<ScrollToTopButton />);

        fireEvent.scroll(window);
        fireEvent.click(screen.getByRole("button"));

        expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
    });

    it("moves focus to the main content before it disappears", () => {
        const main = document.createElement("main");
        main.id = "main-content";
        main.tabIndex = -1;
        document.body.append(main);
        globalThis.scrollY = 400;
        render(<ScrollToTopButton />);

        fireEvent.scroll(window);
        const focus = vi.spyOn(main, "focus");
        const button = screen.getByRole("button");
        button.focus();
        fireEvent.click(button);

        expect(main).toHaveFocus();
        // Focus must not scroll the page itself; the scroll is the button's own.
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });
});
