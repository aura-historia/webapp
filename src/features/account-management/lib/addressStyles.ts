import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";

/** Class names of the saved addresses section and its dialogs (boards "Account · Saved addresses …"). */
export const ADDRESS_META_LABEL_CLASS =
    "font-mono text-[10px] tracking-[0.14em] text-ink-muted uppercase";

export const ADDRESS_ROW_BUTTON_CLASS = buttonVariants({ variant: "secondary" });

export const ADDRESS_ICON_BUTTON_CLASS = cn(
    buttonVariants({ variant: "dangerOutline" }),
    "w-11 px-0",
);

export const ADDRESS_PRIMARY_BUTTON_CLASS = buttonVariants({ variant: "primary" });

/** Inline alert inside a dialog; `danger` rings it in oxblood. */
export function addressAlertClass(tone: "danger" | "neutral") {
    return cn(
        "flex items-start gap-3 rounded-lg bg-surface p-4 text-sm",
        tone === "danger" ? "shadow-[inset_0_0_0_1.5px_var(--oxblood)]" : "shadow-ring",
    );
}
