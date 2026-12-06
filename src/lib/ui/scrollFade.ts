/**
 * The `scroll-fade-x` fallback for browsers without scroll-driven animations: marks which ends of
 * a sideways scroller have more content (`data-scroll-more="start end"`, removed when nothing
 * overflows). It reads the scroller's own geometry on scroll, on resize and when its children
 * change, so a single wide child and right-to-left rows work too. Use it as the scroller's ref
 * callback (React runs the returned cleanup on unmount); where the browser drives the fades
 * itself it does nothing. It adds no nodes, so React keeps sole charge of the children.
 */
export function observeScrollFade(scroller: HTMLElement | null): (() => void) | undefined {
    if (
        !scroller ||
        typeof ResizeObserver === "undefined" ||
        typeof MutationObserver === "undefined" ||
        typeof CSS === "undefined" ||
        CSS.supports("animation-timeline", "scroll()")
    ) {
        return undefined;
    }

    const update = () => {
        // Right-to-left rows scroll to negative offsets; the distance from the start is the same.
        const fromStart = Math.abs(scroller.scrollLeft);
        const more: string[] = [];
        if (fromStart > 1) more.push("start");
        if (fromStart + scroller.clientWidth < scroller.scrollWidth - 1) more.push("end");
        if (more.length > 0) scroller.dataset.scrollMore = more.join(" ");
        else delete scroller.dataset.scrollMore;
    };

    const resizes = new ResizeObserver(update);
    resizes.observe(scroller);
    const children = new MutationObserver(update);
    children.observe(scroller, { childList: true, subtree: true });
    scroller.addEventListener("scroll", update, { passive: true });
    update();

    return () => {
        scroller.removeEventListener("scroll", update);
        children.disconnect();
        resizes.disconnect();
        delete scroller.dataset.scrollMore;
    };
}
