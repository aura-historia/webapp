import type { KeyboardEvent } from "react";

/**
 * Whether a key press confirms an IME composition (Japanese, Chinese, Korean input) rather than
 * meaning Enter. Enter handlers return early on it, so confirming a word does not also submit,
 * pick a suggestion or add a tag. `keyCode` 229 covers Safari, which ends the composition before
 * the keydown arrives.
 */
export function isImeConfirm(event: KeyboardEvent): boolean {
    return event.nativeEvent.isComposing || event.keyCode === 229;
}
