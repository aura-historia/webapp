import { CircleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type InlineAlertProps = {
    /**
     * `danger` (default): a failure in place, ringed in oxblood and announced as an alert.
     * `neutral`: a notice or a state in progress, hairline-ringed and announced politely.
     */
    readonly tone?: "danger" | "neutral";
    /** `surface` on a raised card or dialog, `raised` on the parchment page. */
    readonly ground?: "surface" | "raised";
    /** A short heading. */
    readonly title?: ReactNode;
    /** The explanation under the title, in secondary ink. */
    readonly description?: ReactNode;
    readonly icon?: LucideIcon;
    /** Replaces the icon, e.g. with a `Spinner` while the notice describes work in progress. */
    readonly leading?: ReactNode;
    readonly className?: string;
    readonly children?: ReactNode;
};

/**
 * The design system's InlineAlert: a message inside a form, dialog or panel, next to what it is
 * about. The message is fixed, localized copy; never show an API problem body in it.
 */
function InlineAlert({
    tone = "danger",
    ground = "surface",
    title,
    description,
    icon: Icon = CircleAlert,
    leading,
    className,
    children,
}: InlineAlertProps) {
    const danger = tone === "danger";
    return (
        <div
            data-slot="inline-alert"
            role={danger ? "alert" : "status"}
            className={cn(
                "flex items-start gap-2.5 rounded-md p-3.5 text-body-sm leading-normal text-ink",
                ground === "raised" ? "bg-surface-raised" : "bg-surface",
                danger ? "shadow-[inset_0_0_0_1.5px_var(--oxblood)]" : "shadow-ring",
                className,
            )}
        >
            {leading ?? (
                <Icon
                    aria-hidden="true"
                    className={cn(
                        "mt-0.5 size-4 shrink-0",
                        danger ? "text-oxblood" : "text-ink-muted",
                    )}
                    strokeWidth={2}
                />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                {title && <p className="font-medium">{title}</p>}
                {description && <p className="leading-[1.55] text-ink-secondary">{description}</p>}
                {children}
            </div>
        </div>
    );
}

export { InlineAlert };
export type { InlineAlertProps };
