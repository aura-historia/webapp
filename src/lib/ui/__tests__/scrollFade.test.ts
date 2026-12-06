import { afterEach, describe, expect, it, vi } from "vitest";
import { observeScrollFade } from "../scrollFade.ts";

type Entry = { target: Element; intersectionRatio: number };
let report: ((entries: Entry[]) => void) | undefined;
const observed: Element[] = [];

function stubBrowser({ scrollTimelines }: { scrollTimelines: boolean }) {
    vi.stubGlobal("CSS", { supports: () => scrollTimelines });
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            constructor(callback: (entries: Entry[]) => void) {
                report = callback;
            }
            observe(target: Element) {
                observed.push(target);
            }
            disconnect() {
                observed.length = 0;
            }
        },
    );
}

function row() {
    const scroller = document.createElement("div");
    scroller.innerHTML = "<span>First</span><span>Middle</span><span>Last</span>";
    document.body.append(scroller);
    return scroller;
}

describe("observeScrollFade", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        report = undefined;
        observed.length = 0;
        document.body.innerHTML = "";
    });

    it("does nothing where scroll-driven animations draw the fades", () => {
        stubBrowser({ scrollTimelines: true });

        expect(observeScrollFade(row())).toBeUndefined();
        expect(observed).toHaveLength(0);
    });

    it("marks the ends whose edge child is cut off, and clears the mark on cleanup", () => {
        stubBrowser({ scrollTimelines: false });
        const scroller = row();
        const stop = observeScrollFade(scroller);
        const [first, , last] = scroller.children;

        expect(observed).toEqual([first, last]);

        report?.([
            { target: first, intersectionRatio: 1 },
            { target: last, intersectionRatio: 0.4 },
        ]);
        expect(scroller.dataset.scrollMore).toBe("end");

        report?.([
            { target: first, intersectionRatio: 0.2 },
            { target: last, intersectionRatio: 0.9 },
        ]);
        expect(scroller.dataset.scrollMore).toBe("end start");

        stop?.();
        expect(scroller.dataset.scrollMore).toBeUndefined();
    });
});
