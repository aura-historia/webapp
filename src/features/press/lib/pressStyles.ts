import { cn } from "@/lib/utils.ts";

/** A raised panel with the hairline ring. */
export const PRESS_PANEL_CLASS = "rounded-card bg-surface-raised shadow-ring";

/** The serif heading of a card or panel. */
export const PRESS_CARD_TITLE_CLASS =
    "font-serif text-question font-normal sm:text-title-sm [&_em]:italic";

/** A quiet text link with an arrow or an outbound mark. */
export const PRESS_TEXT_LINK_CLASS = cn(
    "inline-flex min-h-11 items-center gap-2 self-start text-body-sm font-medium text-ink underline-offset-4 hover:underline",
    "focus-ring",
);

/** A ruled list row with a dot: filled ink for what is allowed, a hollow ring for what is not. */
export const PRESS_RULED_ROW_CLASS =
    "grid grid-cols-[14px_minmax(0,1fr)] items-baseline gap-3 border-t border-line py-4 text-body";
