import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

/**
 * Where focus goes after a client-side navigation, so it behaves like a full page load.
 *
 * The header and footer stay mounted between pages, so without this the link that was activated
 * keeps focus and the next Tab continues from it on the new page. After a navigation to another
 * path this focuses a hidden line at the very top that holds the new page's title: screen readers
 * read the title, and the next Tab reaches the skip link first.
 *
 * Left alone:
 * - the first page load and changes of only the query or the fragment (filters, tabs, `#…` jumps
 *   on the same page), which keep the reader where they are;
 * - a page that moved focus itself on mount (the hero search, a code field);
 * - a navigation to a fragment (`/#pricing`): focus moves to that section instead, as the
 *   browser does for a fragment link.
 */
export function RouteFocus() {
    const router = useRouter();
    const targetRef = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        // The element that had focus when the navigation started: usually the activated link.
        let focusedAtStart: Element | null = null;
        const stopBefore = router.subscribe("onBeforeNavigate", () => {
            focusedAtStart = document.activeElement;
        });
        const stopRendered = router.subscribe("onRendered", (event) => {
            if (!event.fromLocation || !event.pathChanged) return;
            const startedFrom = focusedAtStart;
            // After the commit, so the page's own mount focus and its document title are in.
            requestAnimationFrame(() => {
                const active = document.activeElement;
                const pageMovedFocus = active && active !== document.body && active !== startedFrom;
                if (pageMovedFocus) return;
                const hash = event.toLocation.hash;
                const section = hash ? document.getElementById(hash) : null;
                if (section) {
                    // A section is not focusable by itself; it only marks where Tab continues.
                    if (!section.hasAttribute("tabindex")) {
                        section.setAttribute("tabindex", "-1");
                        section.style.outline = "none";
                    }
                    section.focus({ preventScroll: true });
                    return;
                }
                const target = targetRef.current;
                if (!target) return;
                // Set before focusing, so the title is there when it is read.
                target.textContent =
                    document.title || document.querySelector("h1")?.textContent || "";
                target.focus({ preventScroll: true });
            });
        });
        return () => {
            stopBefore();
            stopRendered();
        };
    }, [router]);

    return (
        // Filled in after each navigation, outside React: it renders no children of its own.
        <p ref={targetRef} tabIndex={-1} className="sr-only" />
    );
}
