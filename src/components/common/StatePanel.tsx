import { type LucideIcon, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";

type StatePanelProps = {
    /** `empty`: a raised disc, nothing to show yet. `error`: an oxblood disc, announced as an alert. */
    readonly tone?: "empty" | "error";
    /** The disc's icon; a warning sign for errors. */
    readonly icon?: LucideIcon;
    /** A serif headline; put its closing phrase in `<em>` (`HEADLINE_COMPONENTS`). */
    readonly title: ReactNode;
    readonly description: ReactNode;
    /**
     * Announce the panel as an alert; errors do by default. Set it on a neutral panel that reports a
     * problem the reader can fix (a rejected filter), which keeps the raised disc.
     */
    readonly alert?: boolean;
    /** The title's heading level: 2 by default, 3 for a panel inside a section with its own h2. */
    readonly headingLevel?: 2 | 3;
    readonly className?: string;
    /** The actions under the copy. */
    readonly children?: ReactNode;
};

/**
 * The centred state of a list or page with nothing to show: an icon disc, a serif headline, a line
 * of copy and its actions. Used for empty lists, no matches and failed loads.
 */
export function StatePanel({
    tone = "empty",
    icon,
    title,
    description,
    alert,
    headingLevel = 2,
    className,
    children,
}: StatePanelProps) {
    const error = tone === "error";
    const Heading = headingLevel === 3 ? "h3" : "h2";
    const Icon = icon ?? (error ? TriangleAlert : undefined);
    return (
        <div
            role={(alert ?? error) ? "alert" : undefined}
            className={cn(
                "flex flex-col items-center gap-4 px-4 py-16 text-center sm:py-24",
                className,
            )}
        >
            {Icon && (
                <span
                    aria-hidden="true"
                    className={cn(
                        "inline-flex size-14 items-center justify-center rounded-pill",
                        error
                            ? "bg-oxblood text-on-oxblood"
                            : "bg-surface-raised text-ink-muted shadow-ring",
                    )}
                >
                    <Icon className="size-[22px]" strokeWidth={error ? 1.8 : 1.7} />
                </span>
            )}
            <Heading className="font-serif text-title-md font-normal [&_em]:italic">
                {title}
            </Heading>
            <p className="max-w-[400px] text-body text-ink-secondary">{description}</p>
            {children && (
                <div className="mt-2 flex flex-wrap justify-center gap-2.5">{children}</div>
            )}
        </div>
    );
}

type ErrorStateProps = Omit<StatePanelProps, "tone" | "children"> & {
    /** Loads again (`refetch`); the button reads "Try again". */
    readonly onRetry: () => void;
    /** Further actions after Try again. */
    readonly children?: ReactNode;
};

/** A failed load: the error panel with Try again. The copy is fixed text, never the error itself. */
export function ErrorState({ onRetry, children, ...props }: ErrorStateProps) {
    const { t } = useTranslation();
    return (
        <StatePanel tone="error" {...props}>
            <Button variant="secondary" onClick={onRetry}>
                {t("common.tryAgain")}
            </Button>
            {children}
        </StatePanel>
    );
}
