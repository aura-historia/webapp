import { type VariantProps, cva } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * The design system's Skeleton: a sunken block shaped like the content it stands in for, pulsing
 * gently while it loads (more slowly under reduced motion, see `--animate-pulse` in src/styles.css). Hidden from screen readers: announce the
 * loading state once for the region (`aria-busy`, or a labelled `Spinner`), not per block.
 */
const skeletonVariants = cva("block animate-pulse", {
    variants: {
        /** `sunken` for text, figures and panels; `image` for a photo's place (the image ground). */
        tone: {
            sunken: "rounded-xs bg-surface-sunken",
            image: "rounded-thumb bg-image-ground",
        },
    },
    defaultVariants: { tone: "sunken" },
});

type SkeletonProps = ComponentProps<"span"> & VariantProps<typeof skeletonVariants>;

function Skeleton({ className, tone, ...props }: SkeletonProps) {
    return (
        <span
            data-slot="skeleton"
            aria-hidden="true"
            className={cn(skeletonVariants({ tone }), className)}
            {...props}
        />
    );
}

export { Skeleton, skeletonVariants };
export type { SkeletonProps };
