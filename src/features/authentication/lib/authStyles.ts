import { cn } from "@/lib/utils.ts";

/**
 * Class names shared by the sign-in and registration forms (design boards "Auth · …").
 * The forms sit on the parchment ground, so fields and inset panels use `surface-raised`.
 * Actions are the design system's `Button` (`size="lg"`, full width).
 */

export const AUTH_LINK_CLASS = cn(
    "cursor-pointer rounded-xs font-medium text-ink underline decoration-line-strong underline-offset-3 transition-colors hover:text-brass-ink disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60",
    "focus-ring",
);

/** Inset panel for the password policy and the consent checkboxes. */
export const AUTH_PANEL_CLASS = "rounded-lg bg-surface-raised p-4 shadow-field";

/** Hairline-topped footer row: switch between sign-in and registration, resend a code. */
export const AUTH_FOOTER_CLASS = "border-t border-line-subtle pt-5 text-body-sm text-ink-secondary";
