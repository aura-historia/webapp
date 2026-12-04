import { Link } from "@tanstack/react-router";
import { ChevronDown, Lock, RotateCcw } from "lucide-react";
import { DrawerTitle } from "@/components/ui/drawer.tsx";
import { ResponsivePopover } from "@/components/common/ResponsivePopover.tsx";
import type { ReactNode } from "react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils.ts";

type FilterCardProps = {
    readonly title: string;
    readonly resetTooltip?: string;
    readonly onReset?: () => void;
    /** Shows the reset button; a filter at its default has nothing to reset. */
    readonly active?: boolean;
    /** Short mono value beside the title, e.g. "7 OF 11" or "€800–€6,000". */
    readonly summary?: ReactNode;
    readonly children: ReactNode;
    readonly defaultOpen?: boolean;
    /**
     * Plan-restricted group: the heading stays expandable so users can see what the group offers,
     * while its controls are dimmed and cannot be used.
     */
    readonly disabled?: boolean;
};

/** One collapsible group of the filter panel: mono heading between hairlines, then its controls. */
export function FilterCard({
    title,
    resetTooltip,
    onReset,
    active = false,
    summary,
    children,
    defaultOpen = true,
    disabled = false,
}: FilterCardProps) {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const headingId = useId();

    return (
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            {/* A fieldset named by its heading button groups the controls without adding a landmark. */}
            <fieldset aria-labelledby={headingId} className="min-w-0 border-t border-line">
                <div className="flex items-center gap-1">
                    <CollapsibleTrigger asChild>
                        <button
                            type="button"
                            id={headingId}
                            className={cn(
                                "group flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-2 text-left",
                                "focus-ring",
                            )}
                        >
                            {/* A value too long to share the line with the title wraps below it. */}
                            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
                                <span className="min-w-0 font-mono text-label text-ink-muted uppercase group-hover:text-ink">
                                    {title}
                                </span>
                                {summary && (
                                    <span className="min-w-0 max-w-full truncate font-mono text-tag text-ink uppercase">
                                        {summary}
                                    </span>
                                )}
                            </span>
                            <ChevronDown
                                aria-hidden="true"
                                strokeWidth={1.8}
                                className={cn(
                                    "size-4 shrink-0 text-ink-muted transition-transform duration-200",
                                    isOpen && "rotate-180",
                                )}
                            />
                        </button>
                    </CollapsibleTrigger>
                    {disabled && <LockedFilterInfo />}
                    {onReset && active && !disabled && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button
                                    type="button"
                                    onClick={onReset}
                                    aria-label={resetTooltip}
                                    className={cn(
                                        "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:text-ink",
                                        "focus-ring",
                                    )}
                                >
                                    <RotateCcw
                                        aria-hidden="true"
                                        className="size-[15px]"
                                        strokeWidth={1.8}
                                    />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent>{resetTooltip}</TooltipContent>
                        </Tooltip>
                    )}
                </div>
                <CollapsibleContent className="-mx-1.5 -mt-1.5 px-1.5 pt-1.5 data-[state=closed]:animate-reveal-up data-[state=open]:animate-reveal-down">
                    <div
                        inert={disabled}
                        aria-disabled={disabled || undefined}
                        className={cn("pb-5", disabled && "opacity-45 select-none")}
                    >
                        {children}
                    </div>
                </CollapsibleContent>
            </fieldset>
        </Collapsible>
    );
}

/**
 * The lock beside a plan-restricted group: a button that opens why the group is locked and the
 * upgrade link, as a popover from 768px and a bottom sheet below (board "Search · Filter controls,
 * locked group"). A hover tooltip could not hold a link keyboard users can reach.
 */
function LockedFilterInfo() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const titleId = useId();

    const trigger = (
        <button
            type="button"
            aria-label={t("searchFilter.upgradeRequired")}
            className={cn(
                "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:text-ink",
                "focus-ring",
            )}
        >
            <Lock aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        </button>
    );

    const upgradeLink = (
        <Link
            to="/$lng"
            hash="pricing"
            onClick={() => setOpen(false)}
            params={true}
            from="/$lng"
            className={cn(
                "self-start text-body-sm font-medium text-ink underline decoration-line-strong underline-offset-3 hover:text-brass-ink",
                "focus-ring",
            )}
        >
            {t("searchFilter.upgradeNow")}
        </Link>
    );

    return (
        <ResponsivePopover
            open={open}
            onOpenChange={setOpen}
            trigger={trigger}
            popoverProps={{
                "data-theme": "light",
                align: "end",
                sideOffset: 6,
                role: "dialog",
                "aria-labelledby": titleId,
                className: "z-[70] flex w-60 flex-col gap-2 p-4",
            }}
            sheetProps={{
                "data-theme": "light",
                "aria-describedby": undefined,
                className: "z-[70] rounded-t-[20px] border-0 bg-surface-raised text-ink",
                overlayClassName: "z-[70]",
            }}
        >
            {(mode) =>
                mode === "popover" ? (
                    <>
                        <p id={titleId} className="text-body-sm font-medium text-ink">
                            {t("searchFilter.upgradeRequired")}
                        </p>
                        {upgradeLink}
                    </>
                ) : (
                    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
                        <DrawerTitle className="text-body font-medium text-ink">
                            {t("searchFilter.upgradeRequired")}
                        </DrawerTitle>
                        {upgradeLink}
                    </div>
                )
            }
        </ResponsivePopover>
    );
}
