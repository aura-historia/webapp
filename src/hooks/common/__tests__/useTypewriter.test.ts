import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTypewriter } from "../useTypewriter.ts";

const EXAMPLES = ["ab", "cde"];

describe("useTypewriter", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("starts empty and types the first example", () => {
        const { result } = renderHook(() =>
            useTypewriter({ examples: EXAMPLES, typingSpeed: 10, deletingSpeed: 5 }),
        );

        expect(result.current).toMatchObject({ text: "", index: 0 });

        act(() => vi.advanceTimersByTime(10));
        act(() => vi.advanceTimersByTime(10));

        expect(result.current).toMatchObject({ text: "ab", index: 0 });
    });

    it("starts with the first example typed when asked to", () => {
        const { result } = renderHook(() =>
            useTypewriter({ examples: EXAMPLES, startTyped: true, enabled: false }),
        );

        expect(result.current).toMatchObject({ text: "ab", index: 0 });
    });

    it("keeps the text in place while paused", () => {
        const { result } = renderHook(() =>
            useTypewriter({ examples: EXAMPLES, startTyped: true, enabled: false }),
        );

        act(() => vi.advanceTimersByTime(10_000));

        expect(result.current).toMatchObject({ text: "ab", index: 0 });
    });

    it("holds a half-typed example while disabled, and goes on from there", () => {
        const { result, rerender } = renderHook(
            ({ enabled }) =>
                useTypewriter({
                    examples: EXAMPLES,
                    typingSpeed: 10,
                    enabled,
                    holdWhileDisabled: true,
                }),
            { initialProps: { enabled: true } },
        );

        act(() => vi.advanceTimersByTime(10));
        expect(result.current.text).toBe("a");

        rerender({ enabled: false });
        act(() => vi.advanceTimersByTime(10_000));
        expect(result.current).toMatchObject({ text: "a", active: false });

        rerender({ enabled: true });
        act(() => vi.advanceTimersByTime(10));
        expect(result.current.text).toBe("ab");
    });

    it("clears a held text once the list of examples is empty", () => {
        const { result, rerender } = renderHook(
            ({ enabled, examples }) =>
                useTypewriter({ examples, typingSpeed: 10, enabled, holdWhileDisabled: true }),
            { initialProps: { enabled: true, examples: EXAMPLES } },
        );

        act(() => vi.advanceTimersByTime(10));
        expect(result.current.text).toBe("a");

        rerender({ enabled: false, examples: [] });
        act(() => vi.advanceTimersByTime(10));
        expect(result.current.text).toBe("");
    });

    it("clears the text while disabled unless asked to hold it", () => {
        const { result, rerender } = renderHook(
            ({ enabled }) => useTypewriter({ examples: EXAMPLES, typingSpeed: 10, enabled }),
            { initialProps: { enabled: true } },
        );

        act(() => vi.advanceTimersByTime(10));
        rerender({ enabled: false });

        expect(result.current.text).toBe("");
    });

    it("deletes the shown example, then types the next and reports its index", () => {
        const { result } = renderHook(() =>
            useTypewriter({
                examples: EXAMPLES,
                startTyped: true,
                typingSpeed: 10,
                deletingSpeed: 5,
                delayBetweenExamples: 100,
            }),
        );

        // Hold the typed example, then delete it character by character.
        act(() => vi.advanceTimersByTime(10));
        act(() => vi.advanceTimersByTime(100));
        for (let step = 0; step < 3; step += 1) {
            act(() => vi.advanceTimersByTime(5));
        }

        expect(result.current).toMatchObject({ text: "", index: 1 });

        for (let step = 0; step < 3; step += 1) {
            act(() => vi.advanceTimersByTime(10));
        }

        expect(result.current).toMatchObject({ text: "cde", index: 1 });
    });

    it("clears the text when disabled without startTyped", () => {
        const { result, rerender } = renderHook(
            ({ enabled }: { enabled: boolean }) =>
                useTypewriter({ examples: EXAMPLES, typingSpeed: 10, enabled }),
            { initialProps: { enabled: true } },
        );

        act(() => vi.advanceTimersByTime(10));
        expect(result.current.text).toBe("a");

        rerender({ enabled: false });

        expect(result.current.text).toBe("");
    });

    it("stops on the last example instead of starting over", () => {
        const { result } = renderHook(() =>
            useTypewriter({
                examples: EXAMPLES,
                startTyped: true,
                typingSpeed: 10,
                deletingSpeed: 5,
                delayBetweenExamples: 100,
            }),
        );

        // Each step re-renders, so advance in small steps: hold, delete "ab", type "cde".
        for (let step = 0; step < 100; step += 1) {
            act(() => vi.advanceTimersByTime(10));
        }

        expect(result.current).toEqual({ text: "cde", index: 1, active: false, finished: true });

        for (let step = 0; step < 100; step += 1) {
            act(() => vi.advanceTimersByTime(100));
        }

        expect(result.current).toEqual({ text: "cde", index: 1, active: false, finished: true });
    });

    it("holds still for visitors who ask for reduced motion", () => {
        const original = window.matchMedia;
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: query === "(prefers-reduced-motion: reduce)",
            media: query,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })) as unknown as typeof window.matchMedia;

        try {
            const { result } = renderHook(() =>
                useTypewriter({ examples: EXAMPLES, startTyped: true, typingSpeed: 10 }),
            );

            for (let step = 0; step < 20; step += 1) {
                act(() => vi.advanceTimersByTime(100));
            }

            expect(result.current).toEqual({
                text: "ab",
                index: 0,
                active: false,
                finished: false,
            });
        } finally {
            window.matchMedia = original;
        }
    });

    it("stays finished when translated examples arrive afterwards", () => {
        const { result, rerender } = renderHook(
            ({ examples }: { examples: string[] }) =>
                useTypewriter({
                    examples,
                    startTyped: true,
                    typingSpeed: 10,
                    deletingSpeed: 5,
                    delayBetweenExamples: 100,
                }),
            { initialProps: { examples: EXAMPLES } },
        );
        for (let step = 0; step < 100; step += 1) {
            act(() => vi.advanceTimersByTime(10));
        }
        expect(result.current).toMatchObject({ index: 1, finished: true });

        rerender({ examples: ["xy", "zzz"] });
        for (let step = 0; step < 20; step += 1) {
            act(() => vi.advanceTimersByTime(100));
        }

        expect(result.current).toMatchObject({ index: 1, active: false, finished: true });
    });
});
