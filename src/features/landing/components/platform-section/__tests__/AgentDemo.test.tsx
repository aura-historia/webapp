import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentDemo } from "../PlatformDemos.tsx";

type ObserverCallback = (entries: { isIntersecting: boolean }[]) => void;

let observerCallback: ObserverCallback | undefined;
let reduceMotion = false;

function showOnScreen() {
    act(() => observerCallback?.([{ isIntersecting: true }]));
}

/** Advances time in small steps so each typed character can schedule the next one. */
function advance(ms: number) {
    for (let elapsed = 0; elapsed < ms; elapsed += 50) {
        act(() => vi.advanceTimersByTime(50));
    }
}

/** The text of the animated brief (the invisible sizer paragraphs before it are aria-hidden). */
function liveBrief(): string {
    const live = screen
        .getByRole("img", { name: /Suchanweisungen/ })
        .querySelector('p:not([aria-hidden="true"])');
    return live?.textContent ?? "";
}

function demo() {
    return within(screen.getByRole("img", { name: /detaillierte Suchanweisungen/ }));
}

describe("AgentDemo", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        observerCallback = undefined;
        reduceMotion = false;
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                constructor(callback: ObserverCallback) {
                    observerCallback = callback;
                }
                observe() {}
                disconnect() {}
            },
        );
        vi.stubGlobal("matchMedia", (query: string) => ({
            matches: reduceMotion && query.includes("reduce"),
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it("shows the first brief and its criteria before animating", () => {
        render(<AgentDemo />);

        expect(demo().getAllByText(/Ein Paar gustavianischer Beistellstühle/)).not.toHaveLength(0);
        expect(demo().getByText("Schweden · um 1780–1810")).toBeInTheDocument();
        expect(demo().getByText(/2 neue Treffer/)).toBeInTheDocument();
    });

    it("types the next brief once on screen and switches its criteria with it", () => {
        render(<AgentDemo />);
        showOnScreen();

        // Hold the first brief, delete it, then start on the next.
        advance(20_000);

        expect(demo().queryByText("Schweden · um 1780–1810")).not.toBeInTheDocument();
        expect(
            demo().queryByText("Sachsen · 19. Jh.") ??
                demo().queryByText("Frankreich · Belgien · 1920–1935"),
        ).toBeInTheDocument();
    });

    it("stays on the first brief with reduced motion", () => {
        reduceMotion = true;
        render(<AgentDemo />);
        showOnScreen();

        advance(20_000);

        expect(demo().getByText("Schweden · um 1780–1810")).toBeInTheDocument();
    });

    it("waits until it is on screen", () => {
        render(<AgentDemo />);

        advance(20_000);

        expect(demo().getByText("Schweden · um 1780–1810")).toBeInTheDocument();
    });

    it("pauses and plays again from the button below the demo", () => {
        render(<AgentDemo />);
        showOnScreen();

        fireEvent.click(screen.getByRole("button", { name: "Demo anhalten" }));
        advance(20_000);

        // Paused on the first brief, shown in full.
        expect(demo().getByText("Schweden · um 1780–1810")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Demo abspielen" }));
        advance(20_000);

        expect(demo().queryByText("Schweden · um 1780–1810")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Demo anhalten" })).toBeInTheDocument();
    });

    it("rests on the last brief, then plays the briefs again", () => {
        render(<AgentDemo />);
        showOnScreen();

        advance(60_000);

        expect(demo().getByText("Frankreich · Belgien · 1920–1935")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Demo abspielen" }));
        advance(100);

        // Back to the first brief: its criteria return and the text types again from the start.
        expect(demo().getByText("Schweden · um 1780–1810")).toBeInTheDocument();
        expect(liveBrief().length).toBeLessThan(10);
        expect(screen.getByRole("button", { name: "Demo anhalten" })).toBeInTheDocument();
    });

    it("shows no playback control with reduced motion", () => {
        reduceMotion = true;
        render(<AgentDemo />);

        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("keeps the brief where it stopped while paused", () => {
        render(<AgentDemo />);
        showOnScreen();
        const fullBrief = liveBrief();
        // Hold the first brief (3.6s), then delete part of it.
        advance(4_000);

        fireEvent.click(screen.getByRole("button", { name: "Demo anhalten" }));
        const shown = liveBrief();
        expect(shown).not.toBe("");
        expect(shown.length).toBeLessThan(fullBrief.length);
        advance(5_000);

        expect(liveBrief()).toBe(shown);
    });
});
