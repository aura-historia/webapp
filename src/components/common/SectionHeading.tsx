import type { ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

interface SectionHeadingProps {
    /**
     * Optional mono eyebrow, uppercased. Only for context the headline does not give (the page, a
     * status, a record type); never a chapter number or a restatement of the headline.
     */
    readonly eyebrow?: string;
    /** The headline: one plain statement, upright, without a full stop (see "Headings" in docs/design-guidelines.md). */
    readonly title: ReactNode;
    readonly intro?: ReactNode;
    readonly id?: string;
    readonly align?: "start" | "center";
    readonly eyebrowClassName?: string;
    readonly className?: string;
}

/** The editorial opener of a chapter: serif headline with an optional eyebrow and intro. */
export function SectionHeading({
    eyebrow,
    title,
    intro,
    id,
    align = "start",
    eyebrowClassName,
    className,
}: SectionHeadingProps) {
    return (
        <div
            className={cn(
                "flex flex-col gap-4 sm:gap-6",
                align === "center" && "sm:items-center sm:text-center",
                className,
            )}
        >
            {eyebrow && (
                <p
                    className={cn(
                        "font-mono text-kicker text-brass-ink uppercase sm:text-eyebrow",
                        eyebrowClassName,
                    )}
                >
                    {eyebrow}
                </p>
            )}
            <h2 id={id} className="font-serif text-display-section font-normal text-balance">
                {title}
            </h2>
            {intro && (
                <p className="max-w-[540px] text-body text-pretty text-ink-secondary sm:text-body-lg">
                    {intro}
                </p>
            )}
        </div>
    );
}
