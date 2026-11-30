import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The design system's Button (Aura Historia Design System, "Button"): a pill in one of seven
 * variants and five heights, with the brass focus ring and a `pending` state.
 *
 * - `primary`: the ink pill, one per view; turns oxblood on hover.
 * - `secondary`: hairline outline; the ring turns ink on hover.
 * - `danger`: the oxblood pill that confirms a destructive action.
 * - `dangerOutline`: a hairline pill with an oxblood label that opens a destructive confirmation.
 * - `ghost`: no ground until hover.
 * - `link`: underlined text at touch height.
 * - `icon`: a round icon-only button; give it an `aria-label`.
 *
 * Sizes: `xs` 36px (ledger row actions), `sm` 40px (headers, actions inside sections),
 * `md` 44px (dashboards, dialogs, toolbars; the default), `lg` 48px (forms and page actions),
 * `xl` 50px (hero and dealer calls to action).
 */
const buttonStyles = cva(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-pill font-medium whitespace-nowrap transition-[color,background-color,box-shadow] focus-ring disabled:pointer-events-none disabled:opacity-35 aria-disabled:pointer-events-none aria-disabled:opacity-35 motion-reduce:transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                primary: "bg-ink text-surface hover:bg-oxblood hover:text-on-oxblood",
                secondary:
                    "text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] hover:shadow-[inset_0_0_0_1px_var(--ink)]",
                danger: "bg-oxblood text-on-oxblood",
                dangerOutline:
                    "text-oxblood shadow-[inset_0_0_0_1px_var(--line-strong)] hover:shadow-[inset_0_0_0_1px_var(--oxblood)]",
                ghost: "text-ink hover:bg-surface-sunken",
                link: "rounded-xs text-ink underline decoration-line-strong underline-offset-3 hover:text-brass-ink hover:decoration-current",
                icon: "text-ink-secondary hover:bg-surface-sunken hover:text-ink data-[state=open]:bg-surface-sunken",
            },
            size: {
                xs: "h-9 px-3.5 text-meta",
                sm: "h-10 px-4 text-meta",
                md: "h-11 px-5 text-sm",
                lg: "h-12 px-6 text-button",
                xl: "h-[50px] px-6 text-button",
            },
        },
        compoundVariants: [
            { variant: "link", class: "h-auto min-h-11 px-0" },
            { variant: "icon", class: "px-0" },
            { variant: "icon", size: "xs", class: "w-9" },
            { variant: "icon", size: "sm", class: "w-10" },
            { variant: "icon", size: "md", class: "w-11" },
            { variant: "icon", size: "lg", class: "w-12" },
            { variant: "icon", size: "xl", class: "w-[50px]" },
        ],
        defaultVariants: {
            variant: "primary",
            size: "md",
        },
    },
);

/** The Button's class names, merged, for elements that cannot render `Button` (router links, menu triggers). */
function buttonVariants(options?: VariantProps<typeof buttonStyles>): string {
    return cn(buttonStyles(options));
}

type ButtonProps = React.ComponentProps<"button"> &
    VariantProps<typeof buttonStyles> & {
        /** Render the child element (a link) with the button's look instead of a `<button>`. */
        asChild?: boolean;
        /**
         * The work this button started is running: it is disabled, carries `aria-busy` and shows a
         * spinner before its label. Return it to rest when the work settles, also on failure.
         */
        pending?: boolean;
        /** The label while pending, in the present progressive: "Saving…". Defaults to `children`. */
        pendingLabel?: React.ReactNode;
    };

function Button({
    className,
    variant,
    size,
    asChild = false,
    pending = false,
    pendingLabel,
    type,
    disabled,
    children,
    ...props
}: ButtonProps) {
    const classes = cn(buttonStyles({ variant, size }), className);

    if (asChild) {
        return (
            <Slot
                data-slot="button"
                className={classes}
                aria-busy={pending || undefined}
                aria-disabled={pending || disabled || undefined}
                {...props}
            >
                {children}
            </Slot>
        );
    }

    return (
        <button
            data-slot="button"
            type={type ?? "button"}
            className={classes}
            disabled={pending || disabled}
            aria-busy={pending || undefined}
            {...props}
        >
            {pending && (
                <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                    strokeWidth={1.8}
                />
            )}
            {pending && pendingLabel !== undefined ? pendingLabel : children}
        </button>
    );
}

export { Button, buttonVariants };
export type { ButtonProps };
