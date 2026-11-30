import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";

export const ADDRESS_ICON_BUTTON_CLASS = cn(
    buttonVariants({ variant: "dangerOutline" }),
    "w-11 px-0",
);
