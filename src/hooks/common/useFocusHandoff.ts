import { type FocusEvent, useCallback, useLayoutEffect, useMemo, useRef } from "react";

type Side = "previous" | "next";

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
    const buttons = useRef<Record<Side, HTMLButtonElement | null>>({ previous: null, next: null });
    // Which button has focus. A blur caused by the button being disabled keeps the mark, so the
    // hand-off can follow; any other blur (focus moved on, a click on the page) clears it, and so
    // does every hand-off attempt, so a mark never outlives the moment it was kept for.
    const focusedRef = useRef<Side | null>(null);

    const handoff = useCallback((from: Side, to: Side) => {
        if (focusedRef.current !== from) return;
        focusedRef.current = null;
        const source = buttons.current[from];
        const target = buttons.current[to];
        const active = document.activeElement;
        const lostFocus = active === source || active === document.body || active === null;
        if (!lostFocus || !target || target.disabled) return;
        target.focus();
    }, []);

    useLayoutEffect(() => {
        if (previousDisabled) handoff("previous", "next");
    }, [previousDisabled, handoff]);

    useLayoutEffect(() => {
        if (nextDisabled) handoff("next", "previous");
    }, [nextDisabled, handoff]);

    return useMemo(() => {
        const props = (which: Side): HandoffButtonProps => ({
            ref: (element) => {
                buttons.current[which] = element;
                // Unmounted while marked (no blur fires): forget it.
                if (!element && focusedRef.current === which) focusedRef.current = null;
            },
            onFocus: () => {
                focusedRef.current = which;
            },
            onBlur: (event) => {
                if (!event.currentTarget.disabled && focusedRef.current === which) {
                    focusedRef.current = null;
                }
            },
        });
        return { previous: props("previous"), next: props("next") };
    }, []);
}
