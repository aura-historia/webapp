import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";
/**
 * Shared class strings for the consent banner (design boards "Legal · Consent banner").
 */

/** "Reject all" and "Accept all": the same ink pill, so neither choice is favoured. */
export const CONSENT_DECISION_BUTTON_CLASS = cn(
    buttonVariants({ variant: "primary" }),
    "md:min-w-[148px]",
);

/** "Save selection": an outline pill. */
export const CONSENT_SELECTION_BUTTON_CLASS = buttonVariants({ variant: "secondary" });

export const CONSENT_LINK_CLASS =
    "underline decoration-line-strong underline-offset-3 transition-colors hover:text-brass-ink hover:decoration-current focus-visible:rounded-xs focus-ring";
