import { useEffect, useLayoutEffect, useRef } from "react";

// `useLayoutEffect` warns during server rendering; the attribute only matters in the browser.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Hides a collapsed panel with `hidden="until-found"`, so the browser's find-in-page (and links
 * to a text fragment) can still reach its text: on a match the browser reveals the element and
 * fires `beforematch`, and `onFound` opens the panel so its toggle follows.
 *
 * React treats `hidden` as a plain boolean, so the value is set on the element after render.
 * Keep `hidden={collapsed}` on the element as well where the server markup should already hide
 * it; browsers without `until-found` (Safari) treat the attribute as plain `hidden`. A collapsed
 * `until-found` element keeps its padding and margins, so give those only to the open state.
 */
export function useHiddenUntilFound<T extends HTMLElement>({
    collapsed,
    onFound,
}: {
    readonly collapsed: boolean;
    readonly onFound: () => void;
}) {
    const ref = useRef<T>(null);
    const onFoundRef = useRef(onFound);

    useIsomorphicLayoutEffect(() => {
        onFoundRef.current = onFound;
    });

    useIsomorphicLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;
        if (collapsed) element.setAttribute("hidden", "until-found");
        else element.removeAttribute("hidden");
    }, [collapsed]);

    useEffect(() => {
        const element = ref.current;
        if (!element) return;
        const handleBeforeMatch = () => onFoundRef.current();
        element.addEventListener("beforematch", handleBeforeMatch);
        return () => element.removeEventListener("beforematch", handleBeforeMatch);
    }, []);

    return ref;
}
