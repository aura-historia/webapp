import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";

/** Class names shared by the account page's section cards and forms (design board "Account"). */
export const CARD_CLASS = "rounded-panel bg-surface-raised p-5 text-ink shadow-ring sm:p-8";

export const GROUP_LABEL_CLASS = "font-mono text-kicker text-ink-muted uppercase";

export const PRIMARY_BUTTON_CLASS = cn(
    buttonVariants({ variant: "primary", size: "lg" }),
    "w-full sm:w-auto",
);

export const SECONDARY_BUTTON_CLASS = cn(
    buttonVariants({ variant: "secondary", size: "lg" }),
    "w-full sm:w-auto",
);

export const FORM_FOOTER_CLASS = "flex justify-end border-t border-line-subtle pt-5";
