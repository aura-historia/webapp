import { ArrowRight } from "lucide-react";
import type { MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { CONTACT_EMAIL } from "@/lib/contact.ts";
import { cn, formatNumber } from "@/lib/utils.ts";
import { coverageColor } from "@/features/provider-directory/lib/coverageColor.ts";
import type {
    CoverageMapType,
    CoveragePanelState,
} from "@/features/provider-directory/lib/coverageMapModel.ts";

const MIN_BAR_PERCENT = 2;

function suggestionHref(subject: string, body: string): string {
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * The coverage map's panel (Redesign, "Provider directory · States" 01–03): the country the
 * reader hovers, focuses or taps, with its figures and a way on. The map keeps it mounted as a
 * polite live region, so a change of country is announced.
 */
export function CoverageMapPanel({
    state,
    type,
    countryName,
    dealerCountries,
    countryHref,
    onCountryLinkClick,
}: {
    readonly state: CoveragePanelState;
    readonly type: CoverageMapType;
    readonly countryName: string;
    /** Countries with dealers, named when no source of `type` is indexed anywhere yet. */
    readonly dealerCountries: number;
    readonly countryHref: string;
    readonly onCountryLinkClick: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
    const { t, i18n } = useTranslation();
    const language = i18n.language;
    const format = (value: number) => formatNumber(value, language);
    const formatPercent = (share: number) =>
        new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 }).format(
            share,
        );

    return (
        <>
            <MonoLabel as="p" size="label" className="text-ink-muted">
                {t(`providerDirectory.coverageMap.panel.kicker.${type}`)}
            </MonoLabel>
            <h3 className="font-serif text-title-md font-normal">{countryName}</h3>
            {state.kind === "covered" && (
                <>
                    <dl className="m-0 grid grid-cols-2 gap-3 border-t border-line-subtle pt-3">
                        <div className="flex flex-col gap-0.5">
                            <dt className="text-meta text-ink-muted">
                                {t(`providerDirectory.coverageMap.panel.monitored.${type}`)}
                            </dt>
                            <dd className="m-0 font-serif text-stat">{format(state.monitored)}</dd>
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <dt className="text-meta text-ink-muted">
                                {t(`providerDirectory.coverageMap.panel.estimated.${type}`)}
                            </dt>
                            <dd
                                className={cn(
                                    "m-0 font-serif text-stat",
                                    state.estimated === undefined && "text-ink-muted",
                                )}
                            >
                                {state.estimated === undefined
                                    ? t("providerDirectory.coverageMap.panel.noEstimate")
                                    : t("providerDirectory.coverageMap.panel.estimateValue", {
                                          value: format(state.estimated),
                                      })}
                            </dd>
                        </div>
                    </dl>
                    {state.share !== undefined && (
                        <div className="flex flex-col gap-1.5">
                            <div
                                aria-hidden="true"
                                className="h-1.5 overflow-hidden rounded-pill bg-surface-sunken"
                            >
                                <div
                                    className="h-full rounded-pill"
                                    style={{
                                        // Like the map's minimum shade: a small share stays visible.
                                        width: `${Math.max(MIN_BAR_PERCENT, Math.round(state.share * 100))}%`,
                                        background: coverageColor(state.share),
                                    }}
                                />
                            </div>
                            <p className="text-meta text-ink-secondary">
                                {state.share < 0.005
                                    ? t(
                                          `providerDirectory.coverageMap.panel.shareBelowOne.${type}`,
                                          {
                                              percent: formatPercent(0.01),
                                          },
                                      )
                                    : t(`providerDirectory.coverageMap.panel.share.${type}`, {
                                          percent: formatPercent(state.share),
                                      })}
                            </p>
                        </div>
                    )}
                    <a
                        href={countryHref}
                        onClick={onCountryLinkClick}
                        className="focus-ring inline-flex min-h-11 items-center gap-1.5 border-t border-line-subtle text-body-sm font-medium transition-colors hover:text-brass-ink"
                    >
                        {t(`providerDirectory.coverageMap.panel.show.${type}`, {
                            country: countryName,
                        })}
                        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                    </a>
                </>
            )}
            {state.kind === "notCovered" && (
                <>
                    <p className="border-t border-line-subtle pt-3 text-body-sm text-ink-secondary">
                        {t(`providerDirectory.coverageMap.panel.notListed.${type}`, {
                            country: countryName,
                        })}
                    </p>
                    {state.estimated !== undefined && (
                        <p className="text-meta text-ink-muted">
                            {t(`providerDirectory.coverageMap.panel.estimatedEligible.${type}`, {
                                value: t("providerDirectory.coverageMap.panel.estimateValue", {
                                    value: format(state.estimated),
                                }),
                            })}
                        </p>
                    )}
                    <a
                        href={suggestionHref(
                            t(`providerDirectory.coverageMap.panel.suggestSubject.${type}`, {
                                country: countryName,
                            }),
                            t(`providerDirectory.coverageMap.panel.suggestBody.${type}`),
                        )}
                        className="focus-ring inline-flex min-h-11 items-center gap-1.5 text-body-sm font-medium transition-colors hover:text-brass-ink"
                    >
                        {t(`providerDirectory.coverageMap.panel.suggest.${type}`)}
                        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                    </a>
                </>
            )}
            {state.kind === "typeNotCovered" && (
                <p className="border-t border-line-subtle pt-3 text-body-sm text-ink-secondary">
                    {t(`providerDirectory.coverageMap.panel.typeNotCovered.${type}`, {
                        countries: t("providerDirectory.coverageMap.counts.countries", {
                            count: dealerCountries,
                            value: format(dealerCountries),
                        }),
                    })}
                </p>
            )}
        </>
    );
}
