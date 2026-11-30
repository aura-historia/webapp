import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";

export const ADDRESS_ICON_BUTTON_CLASS = cn(
    buttonVariants({ variant: "dangerOutline" }),
    "w-11 px-0",
);

/** Inline alert inside a dialog; `danger` rings it in oxblood. */
export function addressAlertClass(tone: "danger" | "neutral") {
    return cn(
        "flex items-start gap-3 rounded-lg bg-surface p-4 text-sm",
        tone === "danger" ? "shadow-[inset_0_0_0_1.5px_var(--oxblood)]" : "shadow-ring",
    );
}
