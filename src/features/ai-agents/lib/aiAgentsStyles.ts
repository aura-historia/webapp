import { cn } from "@/lib/utils.ts";

/** A chapter opener split in two from 1080px: the heading on the left, its companion on the right. */
export const AI_AGENTS_SPLIT_CLASS =
    "grid gap-4 sm:gap-6 min-[1080px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] min-[1080px]:gap-[clamp(40px,6vw,96px)]";

/** The intro paragraph beside a chapter heading. */
export const AI_AGENTS_INTRO_CLASS =
    "max-w-[540px] text-body text-pretty text-ink-secondary sm:text-body-lg";

/** The quiet text link that closes a chapter, with an arrow. */
export const AI_AGENTS_TEXT_LINK_CLASS = cn(
    "inline-flex min-h-11 items-center gap-2 self-start text-body-sm font-medium text-ink underline-offset-4 hover:underline",
    "focus-ring",
);

const AI_AGENTS_TAG_CLASS =
    "inline-flex items-center gap-2 self-start rounded-sm border border-line-strong px-2 py-1 font-mono text-legend whitespace-nowrap uppercase";

/** The dashed "in development" tag with a hollow mark. */
export const AI_AGENTS_DEV_TAG_CLASS = cn(AI_AGENTS_TAG_CLASS, "border-dashed text-ink-secondary");

/** The solid "available now" tag with a live mark, for an app published in its assistant's directory. */
export const AI_AGENTS_AVAILABLE_TAG_CLASS = cn(AI_AGENTS_TAG_CLASS, "text-ink");
