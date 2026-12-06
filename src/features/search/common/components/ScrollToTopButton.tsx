import { ChevronUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { scrollBehavior } from "@/lib/ui/reducedMotion.ts";
import { cn } from "@/lib/utils.ts";

/**
 * Back at the top the button unmounts, so focus moves to the main landmark first instead of
 * falling back to the page; it scrolls smoothly unless reduced motion is asked for.
 */
function scrollToTop() {
    document.getElementById("main-content")?.focus({ preventScroll: true });
    globalThis.scrollTo({ top: 0, behavior: scrollBehavior() });
}

/** Round "Back to top" button that appears once the page has scrolled 300px. */
export function ScrollToTopButton({ className }: { readonly className?: string }) {
    const { t } = useTranslation();
    const [showButton, setShowButton] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setShowButton(globalThis.scrollY > 300);
        };
        globalThis.addEventListener("scroll", handleScroll);

        return () => globalThis.removeEventListener("scroll", handleScroll);
    }, []);

    if (!showButton) return null;

    return (
        <button
            type="button"
            aria-label={t("search.scrollToTop")}
            onClick={scrollToTop}
            className={cn(
                "inline-flex size-12 cursor-pointer items-center justify-center rounded-pill bg-surface-raised text-ink shadow-menu",
                "focus-ring",
                className,
            )}
        >
            <ChevronUp aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
        </button>
    );
}
