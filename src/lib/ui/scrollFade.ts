/**
 * The `scroll-fade-x` fallback for browsers without scroll-driven animations: marks which ends of
 * a sideways scroller have more content (`data-scroll-more="start end"`) by watching whether its
 * first and last children are fully in view. Use it as the scroller's ref callback (React runs
 * the returned cleanup on unmount); where the browser drives the fades itself it does nothing.
 * It adds no nodes, so React keeps sole charge of the children; a change to them re-observes.
 */
export function observeScrollFade(scroller: HTMLElement | null): (() => void) | undefined {
    if (
        !scroller ||
        typeof IntersectionObserver === "undefined" ||
        typeof MutationObserver === "undefined" ||
        typeof CSS === "undefined" ||
        CSS.supports("animation-timeline", "scroll()")
    ) {
        return undefined;
    }

    const more = new Set<"start" | "end">();
    // rootMargin: sub-pixel widths can leave an edge child a fraction of a pixel short of full.
    const intersections = new IntersectionObserver(
        (entries) => {
            for (const { target, intersectionRatio } of entries) {
                const side = target === scroller.firstElementChild ? "start" : "end";
                if (intersectionRatio < 1) more.add(side);
                else more.delete(side);
            }
            scroller.dataset.scrollMore = [...more].join(" ");
        },
        { root: scroller, threshold: 1, rootMargin: "1px" },
    );
    const observeEnds = () => {
        intersections.disconnect();
        more.clear();
        const { firstElementChild: first, lastElementChild: last } = scroller;
        if (first) intersections.observe(first);
        if (last && last !== first) intersections.observe(last);
    };
    const children = new MutationObserver(observeEnds);
    children.observe(scroller, { childList: true });
    observeEnds();

    return () => {
        children.disconnect();
        intersections.disconnect();
        delete scroller.dataset.scrollMore;
    };
}
