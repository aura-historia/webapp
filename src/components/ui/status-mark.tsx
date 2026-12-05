import { type VariantProps, cva } from "class-variance-authority";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The design system's status mark (Aura Historia Design System, "StatusMark"): a small dot whose
 * fill and outline carry a state, always beside a label that names it, so the state never rests on
 * colour or shape alone.
 *
 * - `ink`: offered, approved, active, in progress.
 * - `brass`: a brass ring; in review, postponed, needs attention.
 * - `brassFill`: reserved.
 * - `hollow`: a muted ring; submitted, scheduled, ended, inactive.
 * - `hollowInk`: an ink ring; admitted work that has not finished (on parchment).
 * - `muted`: ended in the admin ledgers.
 * - `oxblood`: rejected, suspended.
 * - `live`: the sage "watching" dot, on the ink ground only.
 * - `dashed`: withdrawn, not reported.
 *
 * Sizes: `sm` 7px beside meta text and in pills, `md` 9px in ledgers and dashboards (default).
 */
const statusDotVariants = cva("inline-block shrink-0 rounded-pill", {
    variants: {
        tone: {
            ink: "bg-ink",
            brass: "shadow-[inset_0_0_0_1.5px_var(--brass)]",
            brassFill: "bg-brass",
            hollow: "shadow-[inset_0_0_0_1.5px_var(--ink-muted)]",
            hollowInk: "shadow-[inset_0_0_0_1.5px_var(--ink)]",
            muted: "bg-ink-muted",
            oxblood: "bg-oxblood",
            live: "bg-signal-live",
            dashed: "border-[1.5px] border-dashed border-ink-muted",
        },
        size: {
            sm: "size-[7px]",
            md: "size-[9px]",
        },
    },
    defaultVariants: { size: "md" },
});

type StatusTone = NonNullable<VariantProps<typeof statusDotVariants>["tone"]>;
type StatusMarkSize = NonNullable<VariantProps<typeof statusDotVariants>["size"]>;

type StatusDotProps = {
    readonly tone: StatusTone;
    readonly size?: StatusMarkSize;
    readonly className?: string;
};

/** The dot alone, hidden from assistive technology; put the label beside it. */
function StatusDot({ tone, size, className }: StatusDotProps) {
    return <span aria-hidden="true" className={cn(statusDotVariants({ tone, size }), className)} />;
}

type StatusMarkProps = StatusDotProps & {
    /** The state in words. */
    readonly label: ReactNode;
};

/** The dot and its label in one line: 14px text by default, set the size and colour with `className`. */
function StatusMark({ tone, size, label, className }: StatusMarkProps) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-2 text-body-sm whitespace-nowrap",
                className,
            )}
        >
            <StatusDot tone={tone} size={size} />
            {label}
        </span>
    );
}

export { StatusDot, StatusMark, statusDotVariants };
export type { StatusDotProps, StatusMarkProps, StatusMarkSize, StatusTone };
