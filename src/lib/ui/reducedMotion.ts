/**
 * Whether the visitor asked for reduced motion. For event handlers and effects only (it reads
 * `matchMedia`); render with CSS (`motion-safe:`, `motion-reduce:`) or `useMediaQuery` instead.
 */
export function prefersReducedMotion(): boolean {
    return (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

/** `behavior` for `scrollTo`/`scrollBy`/`scrollIntoView`: smooth unless reduced motion is asked for. */
export function scrollBehavior(): ScrollBehavior {
    return prefersReducedMotion() ? "auto" : "smooth";
}
