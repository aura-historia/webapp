import { cn } from "@/lib/utils.ts";

export const TEXT_LINK_CLASS = cn(
    "inline-flex min-h-8 items-center gap-1.5 text-sm font-medium underline decoration-line-strong underline-offset-3 hover:decoration-current",
    "focus-ring",
);

export const MONO_LABEL_CLASS = "font-mono text-[10px] tracking-[0.14em] text-ink-muted uppercase";

export const SECTION_HEADING_CLASS =
    "font-serif text-2xl leading-[1.12] font-normal sm:text-[30px] [&_em]:italic";

export const PAGE_TITLE_CLASS =
    "font-serif text-[40px] leading-[1.04] font-normal tracking-[-0.02em] sm:text-[clamp(40px,4.6vw,68px)] sm:leading-[1.02] [&_em]:italic";

export const FIELD_CLASS = cn(
    "h-11 w-full min-w-0 rounded-md border-0 bg-surface px-3 text-[15px] text-ink shadow-field placeholder:text-ink-placeholder aria-invalid:shadow-[inset_0_0_0_1.5px_var(--oxblood)] disabled:cursor-not-allowed disabled:opacity-60",
    "focus-ring",
);

export const FIELD_LABEL_CLASS = "text-meta font-medium text-ink data-[error=true]:text-oxblood";

export const FIELD_ERROR_CLASS = "text-meta text-oxblood";

export const DIALOG_CONTENT_CLASS =
    "gap-0 rounded-panel border-0 bg-surface-raised p-0 text-ink shadow-menu";

export const DIALOG_TITLE_CLASS = "font-serif text-[26px] leading-[1.15] font-normal [&_em]:italic";

export const DIALOG_DESCRIPTION_CLASS = "text-body-sm text-ink-secondary";

/** An inline alert inside a form or dialog: oxblood ring on the page ground. */
export const INLINE_ALERT_CLASS =
    "flex gap-2.5 rounded-md bg-surface p-3.5 text-body-sm text-ink shadow-[inset_0_0_0_1.5px_var(--oxblood)]";

/** A selectable option card (radio or checkbox) whose input sits inside it. */
export const OPTION_CARD_CLASS = cn(
    "flex cursor-pointer gap-3 rounded-md bg-surface-raised p-3.5 shadow-[inset_0_0_0_1px_var(--line)] has-checked:bg-surface has-checked:shadow-[inset_0_0_0_1.5px_var(--oxblood)] has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-3 has-focus-visible:outline-brass has-disabled:cursor-not-allowed has-disabled:opacity-60",
);
