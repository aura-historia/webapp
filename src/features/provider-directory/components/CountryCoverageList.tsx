import { ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { Button } from "@/components/ui/button.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { Place } from "@/features/geography/api/placeQueries.ts";
import { useRouterClick } from "@/features/provider-directory/hooks/useRouterClick.ts";
import { coverageColor } from "@/features/provider-directory/lib/coverageColor.ts";
import type { CountryDirectoryRow } from "@/features/provider-directory/lib/countryDirectory.ts";
import type { CoverageMapType } from "@/features/provider-directory/lib/coverageMapModel.ts";
import { FIND_DEALER_HEADING_ID } from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { cn, formatNumber } from "@/lib/utils.ts";

/** Rows a phone shows before "Show all countries"; the rest are in the markup, hidden there. */
export const COUNTRY_LIST_PHONE_ROWS = 8;

/** The country's swatch: its share's colour, or the outlined light fill of "No estimate yet". */
function CountrySwatch({ row }: { readonly row: CountryDirectoryRow }) {
    const covered = row.status === "covered" && row.share !== undefined;
    return (
        <span
            aria-hidden="true"
            data-swatch={row.status}
            className={cn(
                "size-3 flex-none rounded-[2px] forced-color-adjust-none",
                !covered && "border border-ink-muted bg-surface-raised",
            )}
            style={covered ? { background: coverageColor(row.share ?? 0) } : undefined}
        />
    );
}

/**
 * "Dealers by country" (Redesign, "Provider directory · Coverage map & directory"): every country
 * with monitored sources of `type`, most first, with the map's swatch, the estimate and the count,
 * each linking to `countryHref`. It is the map's text alternative, so every row is in the server
 * markup; phones show the first eight until "Show all countries".
 */
export function CountryCoverageList({
    rows,
    type,
    countryHref,
}: {
    readonly rows: readonly CountryDirectoryRow[];
    readonly type: CoverageMapType;
    readonly countryHref: (place: Place<CountryCode>) => string;
}) {
    const { t, i18n } = useTranslation();
    const routerClick = useRouterClick();
    const [expanded, setExpanded] = useState(false);
    const list = useRef<HTMLUListElement>(null);
    const format = (value: number) => formatNumber(value, i18n.language);
    const sources = (count: number) =>
        t(`providerDirectory.coverageMap.counts.${type}`, { count, value: format(count) });
    // The row's name for assistive technology: the map's sentence, with units and no "~".
    const rowLabel = (row: CountryDirectoryRow) =>
        row.estimated === undefined
            ? t("providerDirectory.coverageMap.countryLabel.noEstimate", {
                  country: row.place.name,
                  sources: sources(row.monitored),
              })
            : t(`providerDirectory.coverageMap.countryLabel.covered.${type}`, {
                  country: row.place.name,
                  sources: sources(row.monitored),
                  estimated: format(row.estimated),
              });
    const showAll = () => {
        // The button goes away: focus moves on to the first row it revealed.
        flushSync(() => setExpanded(true));
        list.current?.querySelectorAll("a")[COUNTRY_LIST_PHONE_ROWS]?.focus();
    };
    const countries = { count: rows.length, value: format(rows.length) };
    const listId = `country-list-${type.toLowerCase()}`;
    const collapsible = rows.length > COUNTRY_LIST_PHONE_ROWS;

    return (
        <section
            aria-labelledby="provider-directory-countries"
            className="flex flex-col gap-3 pb-9 sm:gap-5 sm:pb-16"
        >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2
                    id="provider-directory-countries"
                    className="font-serif text-title-md font-normal sm:text-title-lg [&_em]:italic"
                >
                    <Trans
                        i18nKey={`providerDirectory.page.countries.title.${type}`}
                        components={HEADLINE_COMPONENTS}
                    />
                </h2>
                <MonoLabel size="label" className="text-ink-muted max-sm:hidden">
                    {t(`providerDirectory.page.countries.meta.${type}`, {
                        countries: t("providerDirectory.page.countries.count", countries),
                    })}
                </MonoLabel>
            </div>
            <ul
                ref={list}
                id={listId}
                className="m-0 grid list-none grid-cols-1 border-t border-line p-0 md:grid-cols-2 md:gap-x-10 lg:grid-cols-3"
            >
                {rows.map((row, index) => {
                    const href = countryHref(row.place);
                    return (
                        <li
                            key={row.country}
                            className={cn(
                                "border-b border-line-subtle",
                                !expanded && index >= COUNTRY_LIST_PHONE_ROWS && "max-sm:hidden",
                            )}
                        >
                            <a
                                href={href}
                                aria-label={rowLabel(row)}
                                onClick={(event) => {
                                    routerClick(event, href);
                                    // The page scrolls to "Find a dealer"; focus goes with it.
                                    if (event.defaultPrevented) {
                                        document
                                            .getElementById(FIND_DEALER_HEADING_ID)
                                            ?.focus({ preventScroll: true });
                                    }
                                }}
                                className="group focus-ring flex min-h-15 items-center gap-3 sm:min-h-14"
                            >
                                <CountrySwatch row={row} />
                                <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
                                    <span className="min-w-0 text-body group-hover:underline group-hover:underline-offset-3 sm:flex-1">
                                        {row.place.name}
                                    </span>
                                    <MonoLabel size="label" className="text-ink-muted">
                                        {row.estimated === undefined
                                            ? t("providerDirectory.page.countries.noEstimate")
                                            : t("providerDirectory.page.countries.estimate", {
                                                  value: format(row.estimated),
                                              })}
                                    </MonoLabel>
                                </span>
                                <span className="text-right text-body font-semibold tabular-nums sm:min-w-13">
                                    {format(row.monitored)}
                                </span>
                                <ChevronRight
                                    aria-hidden="true"
                                    className="size-3.5 text-ink-muted sm:hidden"
                                    strokeWidth={1.8}
                                />
                            </a>
                        </li>
                    );
                })}
            </ul>
            {collapsible && !expanded && (
                <Button
                    variant="secondary"
                    size="lg"
                    aria-controls={listId}
                    aria-expanded={false}
                    onClick={showAll}
                    className="w-full sm:hidden"
                >
                    {t("providerDirectory.page.countries.showAll", countries)}
                </Button>
            )}
            <p className="text-meta text-ink-muted">
                {t(`providerDirectory.page.countries.note.${type}`)}
            </p>
        </section>
    );
}
