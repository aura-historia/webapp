import { type VariantProps, cva } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * The design system's Radio (Aura Historia Design System, "Radio"): a native radio (`.radio` in
 * `src/styles.css`) drawn as a hairline circle that becomes an oxblood ring around a parchment
 * centre once chosen, at 14px (`sm`, filter lists) or 18px (`md`, forms and panels). It keeps every
 * native behaviour: arrow keys move within the group and `register(...)` works on it.
 */
const radioVariants = cva("radio focus-ring", {
    variants: {
        size: {
            sm: "size-3.5 [--radio-ring:4px]",
            md: "size-[18px] [--radio-ring:5px]",
        },
    },
    defaultVariants: { size: "md" },
});

type RadioProps = Omit<ComponentProps<"input">, "type" | "size"> &
    VariantProps<typeof radioVariants>;

function Radio({ className, size, ...props }: RadioProps) {
    return (
        <input
            data-slot="radio"
            type="radio"
            className={cn(radioVariants({ size }), className)}
            {...props}
        />
    );
}

export { Radio, radioVariants };
export type { RadioProps };
