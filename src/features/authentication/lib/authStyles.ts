import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";

/**
 * Class names shared by the sign-in and registration forms (design boards "Auth · …").
 * The forms sit on the parchment ground, so fields and inset panels use `surface-raised`.
 */

export const AUTH_LABEL_CLASS = "text-meta font-medium text-ink";

export const AUTH_FIELD_CLASS = cn(
    "h-12 w-full min-w-0 rounded-md border-0 bg-surface-raised px-3.5 text-[15px] text-ink shadow-field placeholder:text-ink-placeholder disabled:opacity-60 aria-invalid:shadow-[inset_0_0_0_1.5px_var(--oxblood)]",
    "focus-ring",
);

export const AUTH_FIELD_MESSAGE_CLASS = "text-meta text-oxblood";

export const AUTH_PRIMARY_BUTTON_CLASS = cn(
    buttonVariants({ variant: "primary", size: "lg" }),
    "w-full",
);

export const AUTH_OUTLINE_BUTTON_CLASS = cn(
    buttonVariants({ variant: "secondary", size: "lg" }),
    "w-full",
);

export const AUTH_GHOST_BUTTON_CLASS = cn(
    buttonVariants({ variant: "ghost", size: "lg" }),
    "w-full text-ink-secondary hover:text-ink",
);

export const AUTH_LINK_CLASS = cn(
    "cursor-pointer rounded-xs font-medium text-ink underline decoration-line-strong underline-offset-3 transition-colors hover:text-brass-ink disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60",
    "focus-ring",
);

/** Inset panel for the password policy and the consent checkboxes. */
export const AUTH_PANEL_CLASS = "rounded-lg bg-surface-raised p-4 shadow-field";

/** Hairline-topped footer row: switch between sign-in and registration, resend a code. */
export const AUTH_FOOTER_CLASS = "border-t border-line-subtle pt-5 text-body-sm text-ink-secondary";
