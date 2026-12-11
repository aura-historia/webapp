import { CalendarDays, X } from "lucide-react";
import { useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { ResponsivePopover } from "@/components/common/ResponsivePopover.tsx";
import { DrawerDescription, DrawerTitle } from "@/components/ui/drawer.tsx";
import { cn } from "@/lib/utils.ts";

/** The explainer's sections, in the order the panel shows them. */
const SECTIONS = ["monitored", "eligible", "estimate", "share"] as const;

/** A country page's estimate: the date in the panel's note names the country. */
export type CoverageEstimateDate = {
    readonly country: string;
    readonly estimatedAt: Date;
};

type CoverageEstimateInfoProps = {
    /**
     * `legend`: the last item of the map's legend, a 44px-high meta link.
     * `inline`: inside a sentence (the country page's share line, the landing caption); it takes
     * the sentence's type and colour.
     */
    readonly layout: "legend" | "inline";
    /** On a country page, the country and the date of its estimate; the map leaves it out. */
    readonly estimate?: CoverageEstimateDate;
};

/** "December 2026": the month the estimate last changed, in UTC so every reader sees the same. */
function formatEstimateMonth(date: Date, language: string): string {
    return new Intl.DateTimeFormat(language, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
}

function PanelHeading({ titleId, mobile }: { readonly titleId: string; readonly mobile: boolean }) {
    const { t } = useTranslation();
    const className = cn(
        "font-serif leading-[1.1] font-normal tracking-[-0.01em] text-ink [&_em]:italic",
        mobile ? "text-title-md" : "text-title-sm",
    );
    const title = (
        <Trans i18nKey="providerDirectory.estimateInfo.title" components={HEADLINE_COMPONENTS} />
    );
    return (
        <div className="flex flex-col gap-2">
            <span className="font-mono text-legend text-brass-ink uppercase">
                {t("providerDirectory.estimateInfo.eyebrow")}
            </span>
            {mobile ? (
                <DrawerTitle className={className}>{title}</DrawerTitle>
            ) : (
                <h2 id={titleId} className={className}>
                    {title}
                </h2>
            )}
        </div>
    );
}

/**
 * What the coverage figures mean and how the estimate of eligible dealers is made. The text must
 * stay true to the research's actual method and eligibility rules; see "Coverage estimate
 * disclosure" in docs/design-guidelines.md before changing either.
 */
function CoverageEstimateSections({ estimate }: { readonly estimate?: CoverageEstimateDate }) {
    const { t, i18n } = useTranslation();
    const revised = t("providerDirectory.estimateInfo.revised");

    return (
        <>
            <p className="text-body-sm text-ink-secondary">
                {t("providerDirectory.estimateInfo.lead")}
            </p>
            <dl className="m-0 flex flex-col border-t border-line-subtle">
                {SECTIONS.map((section) => (
                    <div
                        key={section}
                        className="flex flex-col gap-1 border-b border-line-subtle py-3.5"
                    >
                        <dt className="text-body-sm font-semibold text-ink">
                            {t(`providerDirectory.estimateInfo.${section}.term`)}
                        </dt>
                        <dd className="m-0 text-meta text-ink-secondary">
                            {t(`providerDirectory.estimateInfo.${section}.text`)}
                        </dd>
                    </div>
                ))}
            </dl>
            <div className="flex items-start gap-3 rounded-md bg-surface-sunken px-4 py-3.5">
                <CalendarDays
                    aria-hidden="true"
                    strokeWidth={1.8}
                    className="mt-px size-[18px] shrink-0 text-brass-ink"
                />
                {/* A country page dates its estimate; from the map no single country is in view. */}
                <div className="flex flex-col gap-1" data-testid="coverage-estimate-note">
                    {estimate ? (
                        <>
                            <p className="text-meta font-semibold">
                                {t("providerDirectory.estimateInfo.datedCountry", {
                                    country: estimate.country,
                                    date: formatEstimateMonth(estimate.estimatedAt, i18n.language),
                                })}
                            </p>
                            <p className="text-meta text-ink-secondary">{revised}</p>
                        </>
                    ) : (
                        <p className="text-meta font-semibold">{revised}</p>
                    )}
                </div>
            </div>
        </>
    );
}

/**
 * "How we estimate" (Redesign, Providers page, "Provider directory · How we estimate"): the button
 * in the coverage map's legend, the landing caption and a country page's share line, and the
 * panel it opens. A popover from 768px and a bottom sheet below; both close on Esc, the close
 * button or a click outside and return focus to the button. The panel renders only when open, so
 * the server markup holds the button alone.
 */
export function CoverageEstimateInfo({ layout, estimate }: CoverageEstimateInfoProps) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const titleId = useId();

    const trigger = (
        <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(
                "focus-ring cursor-pointer rounded-xs underline decoration-line-strong underline-offset-3 transition-colors hover:text-brass-ink hover:decoration-current motion-reduce:transition-none",
                layout === "legend"
                    ? "inline-flex min-h-11 items-center text-meta text-ink"
                    : "inline p-0 text-left",
                open && "text-brass-ink",
            )}
        >
            {t("providerDirectory.estimateInfo.trigger")}
        </button>
    );

    const closeButton = (mobile: boolean) => (
        <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
            className={cn(
                "focus-ring inline-flex shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-surface-sunken",
                mobile ? "-mr-2.5 size-11" : "-mt-1.5 -mr-2 size-9",
            )}
        >
            <X aria-hidden="true" strokeWidth={1.8} className={mobile ? "size-[18px]" : "size-4"} />
        </button>
    );

    return (
        // The Radix triggers return focus to the button when the popover or the sheet closes.
        <ResponsivePopover
            open={open}
            onOpenChange={setOpen}
            trigger={trigger}
            popoverProps={{
                align: "start",
                sideOffset: 6,
                "aria-labelledby": titleId,
                "data-theme": "light",
                className:
                    "z-[70] flex max-h-(--radix-popover-content-available-height) w-[460px] max-w-[calc(100vw-32px)] flex-col gap-5 overflow-y-auto p-6",
            }}
            sheetProps={{
                "data-theme": "light",
                className: "rounded-t-[20px] border-0 bg-surface-raised shadow-menu",
            }}
        >
            {(mode) =>
                mode === "popover" ? (
                    <>
                        <div className="flex items-start justify-between gap-4">
                            <PanelHeading titleId={titleId} mobile={false} />
                            {closeButton(false)}
                        </div>
                        <CoverageEstimateSections estimate={estimate} />
                    </>
                ) : (
                    <div className="flex flex-col gap-5 overflow-y-auto px-5 pt-2.5 pb-7">
                        <div className="flex items-start justify-between gap-3 pt-1.5">
                            <PanelHeading titleId={titleId} mobile />
                            {closeButton(true)}
                        </div>
                        <DrawerDescription className="sr-only">
                            {t("providerDirectory.estimateInfo.lead")}
                        </DrawerDescription>
                        <CoverageEstimateSections estimate={estimate} />
                    </div>
                )
            }
        </ResponsivePopover>
    );
}
