import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCopyToClipboard } from "@/hooks/common/useCopyToClipboard.ts";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { error: toastError } }));

describe("useCopyToClipboard", () => {
    const writeText = vi.fn();

    beforeEach(() => {
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it("copies, reports success and shows Copied until the reset", async () => {
        vi.useFakeTimers();
        writeText.mockResolvedValue(undefined);
        const { result } = renderHook(() => useCopyToClipboard({ resetAfterMs: 1000 }));

        let done = false;
        await act(async () => {
            done = await result.current.copy("ah_123");
        });

        expect(writeText).toHaveBeenCalledWith("ah_123");
        expect(done).toBe(true);
        expect(result.current.copied).toBe(true);
        act(() => vi.advanceTimersByTime(1000));
        expect(result.current.copied).toBe(false);
    });

    it("keeps Copied until unmount with a null reset", async () => {
        vi.useFakeTimers();
        writeText.mockResolvedValue(undefined);
        const { result } = renderHook(() => useCopyToClipboard({ resetAfterMs: null }));

        await act(async () => {
            await result.current.copy("ah_123");
        });
        act(() => vi.advanceTimersByTime(60_000));

        expect(result.current.copied).toBe(true);
    });

    it("never rejects when the clipboard is refused: it toasts and selects the text", async () => {
        writeText.mockRejectedValue(new DOMException("denied", "NotAllowedError"));
        const target = document.createElement("code");
        target.textContent = "ah_123";
        document.body.append(target);
        const { result } = renderHook(() => useCopyToClipboard());

        let done = true;
        await act(async () => {
            done = await result.current.copy("ah_123", {
                selectOnFailure: target,
                failureMessage: "Token not copied",
            });
        });

        expect(done).toBe(false);
        expect(result.current.copied).toBe(false);
        expect(toastError).toHaveBeenCalledWith("Token not copied");
        expect(window.getSelection()?.toString()).toBe("ah_123");
        target.remove();
    });

    it("drops the Copied state on reset", async () => {
        writeText.mockResolvedValue(undefined);
        const { result } = renderHook(() => useCopyToClipboard());
        await act(async () => {
            await result.current.copy("x");
        });

        act(() => result.current.reset());

        expect(result.current.copied).toBe(false);
    });
});
