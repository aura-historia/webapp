import { type FocusEvent, useCallback, useLayoutEffect, useRef } from "react";

type HandoffButtonProps = {
    readonly ref: (element: HTMLButtonElement | null) => void;
    readonly onFocus: () => void;
    readonly onBlur: (event: FocusEvent<HTMLButtonElement>) => void;
};

/**
 * Keeps keyboard focus on a previous/next pair when the focused button becomes disabled at the
 * end of its range: focus moves to the other button instead of falling back to the page.
 * Spread `previous` and `next` onto the two buttons.
 */
export function useFocusHandoff({
    previousDisabled,
    nextDisabled,
}: {
    readonly previousDisabled: boolean;
    readonly nextDisabled: boolean;
}): { readonly previous: HandoffButtonProps; readonly next: HandoffButtonProps } {
    const previousRef = useRef<HTMLButtonElement | null>(null);
    const nextRef = useRef<HTMLButtonElement | null>(null);
    // Which button has focus. Disabling a button blurs it with no new target, so keep the mark
    // until focus really goes somewhere else.
    const focusedRef = useRef<"previous" | "next" | null>(null);

    const handoff = useCallback((from: "previous" | "next", to: HTMLButtonElement | null) => {
        const active = document.activeElement;
        const source = from === "previous" ? previousRef.current : nextRef.current;
        const lostFocus = active === source || active === document.body || active === null;
        if (focusedRef.current !== from || !lostFocus || !to || to.disabled) return;
        to.focus();
    }, []);

    useLayoutEffect(() => {
        if (previousDisabled) handoff("previous", nextRef.current);
    }, [previousDisabled, handoff]);

    useLayoutEffect(() => {
        if (nextDisabled) handoff("next", previousRef.current);
    }, [nextDisabled, handoff]);

    const props = (
        which: "previous" | "next",
        ref: { current: HTMLButtonElement | null },
    ): HandoffButtonProps => ({
        ref: (element) => {
            ref.current = element;
        },
        onFocus: () => {
            focusedRef.current = which;
        },
        onBlur: (event) => {
            if (event.relatedTarget && focusedRef.current === which) focusedRef.current = null;
        },
    });

    return { previous: props("previous", previousRef), next: props("next", nextRef) };
}
