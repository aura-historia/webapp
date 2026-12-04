import type { KeyboardEvent } from "react";
import { describe, expect, it } from "vitest";
import { isImeConfirm } from "../imeComposition";

function keyEvent(isComposing: boolean, keyCode: number) {
    return { nativeEvent: { isComposing }, keyCode } as unknown as KeyboardEvent;
}

describe("isImeConfirm", () => {
    it("is true while a composition is open", () => {
        expect(isImeConfirm(keyEvent(true, 13))).toBe(true);
    });

    it("is true for Safari's composition key code", () => {
        expect(isImeConfirm(keyEvent(false, 229))).toBe(true);
    });

    it("is false for a plain Enter", () => {
        expect(isImeConfirm(keyEvent(false, 13))).toBe(false);
    });
});
