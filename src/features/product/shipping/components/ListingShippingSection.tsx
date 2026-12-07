import { Link } from "@tanstack/react-router";
import { House, Info, MapPin } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { buttonVariants } from "@/components/ui/button.tsx";
import { StatusDot } from "@/components/ui/status-mark.tsx";
import type {
    ListingShippingCollectionTerms,
    ListingShippingDetail,
    ListingShippingService,
    ListingShippingTerms,
    ListingShippingZone,
    PersonalizedShippingDetail,
    ShippingConditions,
    ShippingDisplayValuation,
    ShippingOption,
} from "@/data/internal/shipping/ListingShipping.ts";
import { ProductSectionHeading } from "@/features/product/detail/components/ProductSectionHeading.tsx";
import { useShippingText } from "@/features/product/shipping/hooks/useShippingText.ts";
import type { ShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import {
    collectionEligibility,
    destinationName,
    eligibilityTone,
    summaryCollectionText,
} from "@/features/product/shipping/lib/shippingFacts.ts";
import {
    formatAreas,
    formatComponents,
    formatConditions,
    formatDuration,
    formatFeatures,
    formatLeadTimes,
    formatOutcomeReasons,
    formatRate,
    formatServiceName,
    type ShippingText,
} from "@/features/product/shipping/lib/shippingText.ts";
import { cn } from "@/lib/utils.ts";

/** The section's anchor, linked from the summary rows under the price. */
export const LISTING_SHIPPING_SECTION_ID = "delivery";

const LABEL_CLASS = "font-mono text-label text-ink-muted uppercase";
const LEGEND_CLASS = "font-mono text-legend text-ink-muted uppercase";

/**
 * "Delivery & collection" on the listing page (boards "Listing · Delivery & collection — section"
 * and "Listing · Delivery & collection — states"). The viewer's assessment for their search
 * location comes first, then the provider's advertised terms for everyone. Every price is an
 * advertised rate, never a quote or a total; converted values are the backend's.
 */
export function ListingShippingSection({
    shipping,
    personal,
    viewer,
}: {
    readonly shipping?: ListingShippingDetail;
    readonly personal?: PersonalizedShippingDetail;
    readonly viewer: ShippingViewer;
}) {
    const { t } = useTranslation();
    const text = useShippingText(needsRegionNames(shipping?.terms));
    const display = personal?.display ?? shipping?.display;

    return (
        <section
            id={LISTING_SHIPPING_SECTION_ID}
            aria-labelledby="listing-shipping-title"
            className="@container flex scroll-mt-24 flex-col gap-7 rounded-figure bg-surface-raised p-5 shadow-ring sm:p-8"
        >
            <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-end @3xl:justify-between">
                <ProductSectionHeading
                    id="listing-shipping-title"
                    title={t("product.shipping.section.title")}
                    eyebrow={t("product.shipping.section.eyebrow")}
                />
                {personal && <SearchLocationChip personal={personal} text={text} />}
            </div>

            <div className="flex flex-col gap-4 rounded-lg bg-surface-sunken p-4 @3xl:px-6 @3xl:py-5">
                <span className={LABEL_CLASS}>{t("product.shipping.forYou.label")}</span>
                <ForYou shipping={shipping} personal={personal} viewer={viewer} text={text} />
            </div>

            <ProviderTerms terms={shipping?.terms} text={text} />

            <p className="max-w-[820px] border-t border-line-subtle pt-4 text-meta text-ink-muted">
                {display && `${conversionNote(display, text)} `}
                {t("product.shipping.footer.disclaimer")}
            </p>
        </section>
    );
}

function needsRegionNames(terms: ListingShippingTerms | undefined): boolean {
    const policy = terms?.shipping;
    if (policy?.kind !== "COVERAGE") return false;
    const { zones, exclusions } = policy.coverage;
    return [...(exclusions ?? []), ...zones.flatMap((zone) => zone.areas)].some(
        (area) => area.kind === "SUBDIVISION",
    );
}

/** The date is the backend's valuation time, formatted in UTC so server and client agree. */
function conversionNote(display: ShippingDisplayValuation, { t, language }: ShippingText): string {
    return t("product.shipping.footer.converted", {
        currency: display.currency,
        date: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }).format(
            display.capturedAt,
        ),
    });
}

function SearchLocationChip({
    personal,
    text,
}: {
    readonly personal: PersonalizedShippingDetail;
    readonly text: ShippingText;
}) {
    const { t } = text;
    const { country, postalCode } = personal.destination;
    const place = destinationName(personal, text);
    const label =
        country && postalCode
            ? t("product.shipping.chip.withPostalCode", { place, postalCode })
            : place;

    return (
        <div className="flex items-center gap-3 rounded-pill py-2 pr-2 pl-4 shadow-[inset_0_0_0_1px_var(--line)] @3xl:self-auto">
            <MapPin
                aria-hidden="true"
                className="size-4 shrink-0 text-ink-muted"
                strokeWidth={1.8}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={LEGEND_CLASS}>{t("product.shipping.chip.label")}</span>
                <span className="truncate text-body-sm font-medium">{label}</span>
            </span>
            <Link
                to="/$lng/me/account"
                hash="saved-addresses"
                params={true}
                from="/$lng"
                aria-label={t("product.shipping.chip.changeLabel")}
                className={cn(buttonVariants({ variant: "secondary", size: "xs" }), "bg-surface")}
            >
                {t("product.shipping.chip.change")}
            </Link>
        </div>
    );
}

function ForYou({
    shipping,
    personal,
    viewer,
    text,
}: {
    readonly shipping?: ListingShippingDetail;
    readonly personal?: PersonalizedShippingDetail;
    readonly viewer: ShippingViewer;
    readonly text: ShippingText;
}) {
    const { t } = text;

    if (personal) return <Assessment shipping={shipping} personal={personal} text={text} />;

    switch (viewer) {
        case "signedOut":
            return (
                <Prompt text={t("product.shipping.forYou.signedOut")}>
                    <Link
                        to="/$lng/login"
                        search={{ mode: "sign-in" }}
                        params={true}
                        from="/$lng"
                        className={buttonVariants({ variant: "primary", size: "md" })}
                    >
                        {t("product.shipping.forYou.signIn")}
                    </Link>
                </Prompt>
            );
        case "noLocation":
            return (
                <Prompt text={t("product.shipping.forYou.noLocation")}>
                    <Link
                        to="/$lng/me/account"
                        hash="saved-addresses"
                        params={true}
                        from="/$lng"
                        className={buttonVariants({ variant: "secondary", size: "md" })}
                    >
                        {t("product.shipping.forYou.chooseLocation")}
                    </Link>
                </Prompt>
            );
        case "checking":
            return (
                <div role="status" className="flex flex-col gap-3">
                    <span className="sr-only">{t("product.shipping.checking")}</span>
                    <span
                        aria-hidden="true"
                        className="h-6 w-70 max-w-[80%] animate-pulse rounded-sm bg-line-subtle motion-reduce:animate-none"
                    />
                    <span
                        aria-hidden="true"
                        className="h-3.5 w-110 max-w-full animate-pulse rounded-sm bg-line-subtle motion-reduce:animate-none"
                    />
                    <span
                        aria-hidden="true"
                        className="h-3.5 w-90 max-w-[90%] animate-pulse rounded-sm bg-line-subtle motion-reduce:animate-none"
                    />
                </div>
            );
        default:
            return (
                <p className="max-w-[560px] text-body text-ink-secondary">
                    {t("product.shipping.forYou.unavailable")}
                </p>
            );
    }
}

function Prompt({ text, children }: { readonly text: string; readonly children: React.ReactNode }) {
    return (
        <div className="flex flex-col items-stretch justify-between gap-4 @3xl:flex-row @3xl:items-center">
            <p className="max-w-[560px] text-body text-ink-secondary">{text}</p>
            {children}
        </div>
    );
}

function assessmentHeadline(personal: PersonalizedShippingDetail, text: ShippingText): string {
    const place = destinationName(personal, text);
    switch (personal.eligibility) {
        case "OFFERED":
            return text.t("product.shipping.forYou.delivers", { place });
        case "SUBJECT_TO_CONFIRMATION":
            return text.t("product.shipping.forYou.onRequest", { place });
        case "NOT_OFFERED":
            return text.t("product.shipping.forYou.notDelivered", { place });
        default:
            return text.t("product.shipping.forYou.unclear", { place });
    }
}

function Assessment({
    shipping,
    personal,
    text,
}: {
    readonly shipping?: ListingShippingDetail;
    readonly personal: PersonalizedShippingDetail;
    readonly text: ShippingText;
}) {
    const { t } = text;
    const reasons = formatOutcomeReasons(personal, text);
    if (personal.eligibility === "SUBJECT_TO_CONFIRMATION") {
        reasons.unshift(t("product.shipping.forYou.confirmationReason"));
    }
    if (personal.eligibility === undefined) reasons.push(t("product.shipping.forYou.askProvider"));
    const options = personal.eligibility === "NOT_OFFERED" ? [] : (personal.options ?? []);
    const collection = summaryCollectionText(
        shipping?.terms?.collection,
        collectionEligibility(shipping, personal),
        text,
    );

    return (
        <div className="flex flex-col gap-4">
            <p className="flex items-center gap-3 font-serif text-object-title">
                <StatusDot tone={eligibilityTone(personal.eligibility)} />
                {assessmentHeadline(personal, text)}
            </p>

            {reasons.length > 0 && (
                <ul className="flex list-disc flex-col gap-1.5 pl-5.5 text-body-sm text-ink-secondary">
                    {reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                    ))}
                </ul>
            )}

            {options.length > 0 && (
                <ul
                    aria-label={t("product.shipping.forYou.optionsLabel")}
                    className="flex flex-col border-t border-line"
                >
                    {options.map((option, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a service code may repeat; the list is static.
                        <OptionRow key={`${option.service}-${index}`} option={option} text={text} />
                    ))}
                </ul>
            )}

            <p className="flex items-center gap-2 text-body-sm text-ink-secondary">
                <House
                    aria-hidden="true"
                    className="size-4 shrink-0 text-ink-muted"
                    strokeWidth={1.7}
                />
                {t("product.shipping.forYou.collection", { collection })}
            </p>

            {personal.attribution && (
                <p className={cn(LEGEND_CLASS, "text-tag")}>
                    <Trans
                        i18nKey="product.shipping.forYou.attribution"
                        values={{ provider: personal.attribution.provider }}
                        components={{
                            providerLink: (
                                // biome-ignore lint/a11y/useAnchorContent: Trans fills the content.
                                <a
                                    href={personal.attribution.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline decoration-line-strong underline-offset-3 hover:text-brass-ink focus-ring"
                                />
                            ),
                        }}
                    />
                </p>
            )}
        </div>
    );
}

function OptionRow({
    option,
    text,
}: {
    readonly option: ShippingOption;
    readonly text: ShippingText;
}) {
    const { t } = text;
    const rate = option.rate ? formatRate(option.rate, text) : undefined;
    const tags = [
        ...(option.eligibility === "SUBJECT_TO_CONFIRMATION"
            ? [t("product.shipping.forYou.confirmedByProvider")]
            : []),
    ];
    const notes = [
        ...formatOutcomeReasons(option, text),
        formatComponents(option.rate?.components, text),
    ].filter((note): note is string => !!note);

    return (
        <li className="grid grid-cols-1 items-baseline gap-x-6 gap-y-2 border-b border-line py-3.5 @3xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)_minmax(0,2fr)]">
            <span className="flex flex-col gap-1.5">
                <span className="text-body font-medium">{formatServiceName(option.service)}</span>
                {tags.length > 0 && <Tags tags={tags} />}
            </span>
            <span className="text-body-sm text-ink-secondary">{notes.join(" · ")}</span>
            <Price price={rate?.price} source={rate?.source} text={text} />
        </li>
    );
}

function Tags({ tags }: { readonly tags: readonly string[] }) {
    return (
        <span className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
                <span
                    key={tag}
                    className="rounded-sm bg-surface-raised px-1.5 py-0.5 font-mono text-tag text-ink-secondary uppercase"
                >
                    {tag}
                </span>
            ))}
        </span>
    );
}

function Price({
    price,
    source,
    text,
    small = false,
}: {
    readonly price?: string;
    readonly source?: string;
    readonly text: ShippingText;
    readonly small?: boolean;
}) {
    return (
        <span className="flex flex-col items-start gap-0.5 @3xl:items-end">
            <strong
                className={cn(
                    "font-semibold whitespace-nowrap tabular-nums",
                    small ? "text-body-sm" : "text-body",
                    !price && "font-normal text-ink-muted",
                )}
            >
                {price ?? text.t("product.shipping.price.notStated")}
            </strong>
            {source && (
                <span className="font-mono text-tag whitespace-nowrap text-ink-muted uppercase">
                    {source}
                </span>
            )}
        </span>
    );
}

type TermsRow = {
    readonly key: string;
    readonly area: string;
    readonly service?: string;
    readonly detail?: string;
    readonly times?: string;
    readonly price?: string;
    readonly source?: string;
};

function serviceDetail(
    zone: ListingShippingZone,
    service: ListingShippingService,
    text: ShippingText,
): string | undefined {
    const parts = [
        service.eligibility === "SUBJECT_TO_CONFIRMATION"
            ? text.t("product.shipping.terms.subjectToConfirmation")
            : undefined,
        service.eligibility === "NOT_OFFERED"
            ? text.t("product.shipping.terms.notOffered")
            : undefined,
        ...formatFeatures(service.features, text),
        formatComponents(service.rate?.components, text),
        ...conditionPhrases(zone.applicability, text),
        ...conditionPhrases(service.applicability, text),
    ].filter((part): part is string => !!part);
    return parts.length > 0 ? parts.join(" · ") : undefined;
}

function conditionPhrases(
    conditions: ShippingConditions | undefined,
    text: ShippingText,
): string[] {
    return formatConditions(conditions, text).map((condition) =>
        text.t("product.shipping.terms.condition", { condition }),
    );
}

function termsRows(zones: readonly ListingShippingZone[], text: ShippingText): TermsRow[] {
    return zones.flatMap((zone, zoneIndex) => {
        const area = formatAreas(zone.areas, text);
        if (zone.services.length === 0) {
            return [
                {
                    key: `${zoneIndex}`,
                    area,
                    detail: conditionPhrases(zone.applicability, text).join(" · ") || undefined,
                },
            ];
        }
        return zone.services.map((service, serviceIndex) => {
            const rate = service.rate ? formatRate(service.rate, text) : undefined;
            return {
                key: `${zoneIndex}-${serviceIndex}`,
                area,
                service: formatServiceName(service.code),
                detail: serviceDetail(zone, service, text),
                times: formatLeadTimes(service.leadTimes, text),
                price: rate?.price,
                source: rate?.source,
            };
        });
    });
}

function termsNotes(terms: ListingShippingTerms | undefined, text: ShippingText): string[] {
    const { t } = text;
    const policy = terms?.shipping;
    switch (policy?.kind) {
        case undefined:
            return [t("product.shipping.terms.noTerms")];
        case "PROHIBITED":
            return [t("product.shipping.terms.prohibited")];
        case "UNSUPPORTED":
            return [t("product.shipping.terms.unsupported")];
        case "COVERAGE": {
            const { coverage } = policy;
            const coversAnywhere = coverage.zones.some((zone) =>
                zone.areas.some((area) => area.kind === "ANYWHERE"),
            );
            const notes: string[] = [];
            // "Anywhere" leaves no other area to state or exclude.
            if (!coversAnywhere) {
                notes.push(
                    coverage.completeness === "COMPLETE"
                        ? t("product.shipping.terms.complete")
                        : t("product.shipping.terms.partial"),
                );
            }
            if (coverage.exclusions) {
                notes.push(
                    t("product.shipping.terms.except", {
                        areas: formatAreas(coverage.exclusions, text),
                    }),
                );
            }
            const conditions = formatConditions(coverage.applicability, text);
            if (conditions.length > 0) {
                notes.push(
                    t("product.shipping.terms.allConditions", {
                        conditions: conditions.join(" · "),
                    }),
                );
            }
            return notes;
        }
    }
}

function collectionTermsText(
    collection: ListingShippingCollectionTerms | undefined,
    text: ShippingText,
): string {
    const { t } = text;
    if (!collection) return t("product.shipping.terms.collectionNotStated");
    const parts: string[] = [];
    switch (collection.eligibility) {
        case "NOT_OFFERED":
            return t("product.shipping.terms.collectionNotOffered");
        case "SUBJECT_TO_CONFIRMATION":
            parts.push(t("product.shipping.terms.collectionOnRequest"));
            break;
    }
    const arrangement = collection.arrangement;
    if (arrangement?.kind === "BY_APPOINTMENT")
        parts.push(t("product.shipping.terms.byAppointment"));
    if (arrangement?.kind === "CONTACT_TO_ARRANGE") parts.push(t("product.shipping.terms.contact"));
    if (arrangement?.kind === "WINDOW") {
        parts.push(
            t("product.shipping.terms.window", {
                duration: formatDuration(arrangement.duration, text),
            }),
        );
    }
    parts.push(t(`product.shipping.terms.dependency.${collection.dependency}`));
    parts.push(...conditionPhrases(collection.applicability, text));
    parts.push(t("product.shipping.terms.placeOnArrangement"));
    return parts.join(" ");
}

function ProviderTerms({
    terms,
    text,
}: {
    readonly terms?: ListingShippingTerms;
    readonly text: ShippingText;
}) {
    const { t } = text;
    const zones = terms?.shipping?.kind === "COVERAGE" ? terms.shipping.coverage.zones : [];
    const rows = termsRows(zones, text);
    const notes = termsNotes(terms, text);
    const columns = {
        area: t("product.shipping.terms.columns.area"),
        service: t("product.shipping.terms.columns.service"),
        times: t("product.shipping.terms.columns.times"),
        price: t("product.shipping.terms.columns.price"),
    };
    const cellLabel =
        "@max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:font-mono @max-3xl:before:text-legend @max-3xl:before:text-ink-muted @max-3xl:before:uppercase @max-3xl:before:content-[attr(data-label)]";

    return (
        <div className="flex flex-col gap-4">
            <h3 id="listing-shipping-terms" className={LABEL_CLASS}>
                {t("product.shipping.terms.title")}
            </h3>

            {rows.length > 0 && (
                <div
                    role="region"
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: the scrolling table must be reachable by keyboard.
                    tabIndex={0} // NOSONAR: the scrolling table must be reachable by keyboard.
                    aria-labelledby="listing-shipping-terms"
                    className="max-w-full overflow-x-auto focus-ring"
                >
                    <table className="w-full border-separate border-spacing-0 text-left @max-3xl:block">
                        <caption className="sr-only">{t("product.shipping.terms.caption")}</caption>
                        <thead className="@max-3xl:hidden">
                            <tr>
                                {(["area", "service", "times"] as const).map((column) => (
                                    <th
                                        key={column}
                                        scope="col"
                                        className={cn(
                                            LEGEND_CLASS,
                                            "border-b border-line-strong px-4 pb-2.5 font-normal",
                                        )}
                                    >
                                        {columns[column]}
                                    </th>
                                ))}
                                <th
                                    scope="col"
                                    className={cn(
                                        LEGEND_CLASS,
                                        "border-b border-line-strong px-4 pb-2.5 text-right font-normal",
                                    )}
                                >
                                    {columns.price}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="@max-3xl:block">
                            {rows.map((row) => (
                                <tr
                                    key={row.key}
                                    className="align-baseline @max-3xl:flex @max-3xl:flex-col @max-3xl:gap-3 @max-3xl:border-b @max-3xl:border-line-subtle @max-3xl:p-4"
                                >
                                    <th
                                        scope="row"
                                        className="w-[27%] border-b border-line-subtle p-4 text-body-sm font-medium @max-3xl:w-auto @max-3xl:border-0 @max-3xl:p-0"
                                    >
                                        {row.area}
                                    </th>
                                    <td
                                        data-label={columns.service}
                                        className={cn(
                                            "w-[27%] border-b border-line-subtle p-4 @max-3xl:w-auto @max-3xl:border-0 @max-3xl:p-0",
                                            cellLabel,
                                        )}
                                    >
                                        <span className="flex flex-col gap-1">
                                            <span className="text-body-sm">
                                                {row.service ??
                                                    t("product.shipping.terms.noService")}
                                            </span>
                                            {row.detail && (
                                                <span className="text-meta text-ink-muted">
                                                    {row.detail}
                                                </span>
                                            )}
                                        </span>
                                    </td>
                                    <td
                                        data-label={columns.times}
                                        className={cn(
                                            "w-[27%] border-b border-line-subtle p-4 text-meta text-ink-secondary @max-3xl:w-auto @max-3xl:border-0 @max-3xl:p-0",
                                            cellLabel,
                                        )}
                                    >
                                        {row.times ?? t("product.shipping.terms.timesNotStated")}
                                    </td>
                                    <td
                                        data-label={columns.price}
                                        className={cn(
                                            "border-b border-line-subtle p-4 @max-3xl:border-0 @max-3xl:p-0",
                                            cellLabel,
                                        )}
                                    >
                                        {row.service && (
                                            <Price
                                                price={row.price}
                                                source={row.source}
                                                text={text}
                                                small
                                            />
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {notes.map((note) => (
                <p key={note} className="flex gap-2 text-body-sm text-ink-secondary">
                    <Info
                        aria-hidden="true"
                        className="mt-[3px] size-4 shrink-0 text-ink-muted"
                        strokeWidth={1.7}
                    />
                    <span>{note}</span>
                </p>
            ))}

            <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 border-t border-line-subtle pt-4 @3xl:grid-cols-[160px_minmax(0,1fr)]">
                <dt className={cn(LEGEND_CLASS, "pt-[3px]")}>
                    {t("product.shipping.terms.collectionLabel")}
                </dt>
                <dd className="text-body-sm text-ink-secondary">
                    {collectionTermsText(terms?.collection, text)}
                </dd>
            </dl>
        </div>
    );
}
