import { type VariantProps, cva } from "class-variance-authority";
import type { ComponentProps, ElementType } from "react";

import { cn } from "@/lib/utils";

/**
 * The design system's mono labels (Aura Historia Design System, "MonoLabel" and the Labels type
 * group): Geist Mono, uppercase, in one of five styles. Colour comes from the caller
 * (`text-ink-muted` for metadata, `text-brass-ink` for eyebrows on parchment).
 *
 * - `eyebrow` 12px / 0.2em: a chapter or page opener ("III — THE PLATFORM").
 * - `kicker` 11px / 0.16em: card kickers, footer and group heads.
 * - `label` 11px / 0.14em: stat labels, figure captions, sources.
 * - `legend` 10px / 0.14em: ledger column heads, form legends, metadata and filter headings.
 * - `tag` 10px / 0.08em: badges on photos, keyboard hints.
 */
const monoLabelVariants = cva("font-mono uppercase", {
    variants: {
        size: {
            eyebrow: "text-eyebrow",
            kicker: "text-kicker",
            label: "text-label",
            legend: "text-legend",
            tag: "text-tag",
        },
    },
    defaultVariants: { size: "legend" },
});

type MonoLabelProps<E extends ElementType> = {
    /** The element to render; a `span` by default. Use a heading or `legend` where it is one. */
    readonly as?: E;
} & VariantProps<typeof monoLabelVariants> &
    Omit<ComponentProps<E>, "as">;

function MonoLabel<E extends ElementType = "span">({
    as,
    size,
    className,
    ...props
}: MonoLabelProps<E>) {
    const Component: ElementType = as ?? "span";
    return (
        <Component
            data-slot="mono-label"
            className={cn(monoLabelVariants({ size }), className)}
            {...props}
        />
    );
}

export { MonoLabel, monoLabelVariants };
export type { MonoLabelProps };
