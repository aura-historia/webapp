import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { observeScrollFade } from "../scrollFade.ts";

let resize: (() => void) | undefined;

function stubBrowser({ scrollTimelines }: { scrollTimelines: boolean }) {
    vi.stubGlobal("CSS", { supports: () => scrollTimelines });
    vi.stubGlobal(
        "ResizeObserver",
        class {
            constructor(callback: () => void) {
                resize = callback;
            }
            observe() {}
            disconnect() {}
        },
    );
}

/** A scroller with fixed geometry: jsdom does no layout. */
function scroller({ scrollWidth = 600, clientWidth = 300 } = {}) {
    const element = document.createElement("div");
    element.innerHTML = "<span>Only, and wide</span>";
    Object.defineProperty(element, "scrollWidth", { configurable: true, get: () => scrollWidth });
    Object.defineProperty(element, "clientWidth", { configurable: true, get: () => clientWidth });
    document.body.append(element);
    return element;
}

function scrollTo(element: HTMLElement, left: number) {
    element.scrollLeft = left;
    element.dispatchEvent(new Event("scroll"));
}

describe("observeScrollFade", () => {
    beforeEach(() => {
        resize = undefined;
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        document.body.innerHTML = "";
    });

    it("does nothing where scroll-driven animations draw the fades", () => {
        stubBrowser({ scrollTimelines: true });
        const element = scroller();

        expect(observeScrollFade(element)).toBeUndefined();
        expect(element.dataset.scrollMore).toBeUndefined();
    });

    it("follows the scroll position, a single wide child included", () => {
        stubBrowser({ scrollTimelines: false });
        const element = scroller();
        observeScrollFade(element);

        expect(element.dataset.scrollMore).toBe("end");

        scrollTo(element, 150);
        expect(element.dataset.scrollMore).toBe("start end");

        scrollTo(element, 300);
        expect(element.dataset.scrollMore).toBe("start");

        scrollTo(element, 0);
        expect(element.dataset.scrollMore).toBe("end");
    });

    it("reads right-to-left offsets from the start", () => {
        stubBrowser({ scrollTimelines: false });
        const element = scroller();
        observeScrollFade(element);

        scrollTo(element, -300);

        expect(element.dataset.scrollMore).toBe("start");
    });

    it("clears the mark when nothing overflows any more, and on cleanup", async () => {
        stubBrowser({ scrollTimelines: false });
        let width = 600;
        const element = scroller();
        Object.defineProperty(element, "scrollWidth", { configurable: true, get: () => width });
        const stop = observeScrollFade(element);
        expect(element.dataset.scrollMore).toBe("end");

        // The children go away: the row fits.
        width = 300;
        element.replaceChildren();
        await Promise.resolve();
        expect(element.dataset.scrollMore).toBeUndefined();

        // A resize brings the overflow back.
        width = 900;
        resize?.();
        expect(element.dataset.scrollMore).toBe("end");

        stop?.();
        expect(element.dataset.scrollMore).toBeUndefined();
    });
});
