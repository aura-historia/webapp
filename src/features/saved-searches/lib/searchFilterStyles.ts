import { cn } from "@/lib/utils.ts";

export const MENU_CONTENT_CLASS =
    "w-60 rounded-panel border-0 bg-surface-raised p-1 text-ink shadow-menu";

export const MENU_ITEM_CLASS =
    "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-3 text-sm text-ink focus:bg-surface-sunken focus:text-ink data-highlighted:bg-surface-sunken [&_svg]:text-ink-muted";

export const MONO_LABEL_CLASS = "font-mono text-kicker tracking-[0.14em] text-ink-muted uppercase";

export const SECTION_HEADING_CLASS =
    "font-serif text-[30px] leading-[1.12] font-normal [&_em]:italic";

export const FIELD_CLASS = cn(
    "h-11 w-full min-w-0 rounded-md border-0 bg-surface px-3 text-[15px] text-ink shadow-field placeholder:text-ink-placeholder aria-invalid:shadow-[inset_0_0_0_1.5px_var(--oxblood)] disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:opacity-60",
    "focus-ring",
);
