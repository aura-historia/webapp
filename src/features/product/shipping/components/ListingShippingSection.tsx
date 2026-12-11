import { destinationZoneIndex } from "@/lib/shipping/destinationZone.ts";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { House, Info, MapPin } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { buttonVariants } from "@/components/ui/button.tsx";
import { MonoLabel, monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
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
import { useShippingText } from "@/hooks/common/useShippingText.ts";
import type { ShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import {
    collectionEligibility,
    destinationName,
    eligibilityTone,
    isUndetermined,
    summaryCollectionText,
} from "@/lib/shipping/shippingFacts.ts";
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
    formatShippingPrice,
    type ShippingText,
} from "@/lib/shipping/shippingText.ts";
import { cn } from "@/lib/utils.ts";

const LEGEND_CLASS = cn(monoLabelVariants({ size: "legend" }), "text-ink-muted");

/**
 * The body of "Delivery & collection" for a listing, inside the details dialog or sheet (boards
 * "Listing · Delivery & collection — section" and "— states"), which supplies the panel and the
 * title: `title` is its DialogTitle or DrawerTitle. The viewer's assessment for their search
 * location comes first, then the provider's advertised terms for everyone. Every price is an
 * advertised rate, never a quote or a total; converted values are the backend's.
 */
export function ListingShippingSection({
    shipping,
    personal,
    viewer,
    title,
    headerClassName,
}: {
    readonly shipping?: ListingShippingDetail;
    readonly personal?: PersonalizedShippingDetail;
    readonly viewer: ShippingViewer;
    readonly title?: ReactNode;
    /** Room for the dialog's own close button beside the header. */
    readonly headerClassName?: string;
}) {
    const { t } = useTranslation();
    const text = useShippingText(needsRegionNames(shipping?.terms));
    const display = personal?.display ?? shipping?.display;

    return (
        <div className="@container flex flex-col gap-7">
            {(title || personal) && (
                <div
                    className={cn(
                        "flex flex-col gap-4 @3xl:flex-row @3xl:items-center @3xl:justify-between",
                        headerClassName,
                    )}
                >
                    {title}
                    {personal && <SearchLocationChip personal={personal} text={text} />}
                </div>
            )}

            <div className="flex flex-col gap-4 rounded-lg bg-surface-sunken p-4 @3xl:px-6 @3xl:py-5">
                <MonoLabel as="h3" size="label" className="text-ink-muted">
                    {t("product.shipping.forYou.label")}
                </MonoLabel>
                <ForYou shipping={shipping} personal={personal} viewer={viewer} text={text} />
            </div>

            {/* Collection shows once: in the assessment when there is one, else in the terms. */}
            <ProviderTerms
                shipping={shipping}
                personal={personal}
                text={text}
                showCollection={!personal}
            />

            {/* No second rule right under the terms table's own last row rule. */}
            <p className="max-w-[820px] border-t border-line-subtle pt-4 text-meta text-ink-muted [[data-ends-with-table]+&]:border-t-0 [[data-ends-with-table]+&]:pt-0">
                {display && `${conversionNote(display, text)} `}
                {t("product.shipping.footer.disclaimer")}
            </p>
        </div>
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
                <MonoLabel className="text-ink-muted">{t("product.shipping.chip.label")}</MonoLabel>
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
                // Busy, not live: the first paint is always this state, also for visitors who turn out
                // to be signed out, so nothing is announced.
                <div aria-busy="true" className="flex flex-col gap-3">
                    <span className="sr-only">{t("product.shipping.checking")}</span>
                    <Skeleton className="h-6 w-70 max-w-[80%] bg-line-subtle" />
                    <Skeleton className="h-3.5 w-110 max-w-full bg-line-subtle" />
                    <Skeleton className="h-3.5 w-90 max-w-[90%] bg-line-subtle" />
                </div>
            );
        case "noTerms":
            return (
                <p className="max-w-[560px] text-body text-ink-secondary">
                    {t("product.shipping.forYou.noTerms")}
                </p>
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
    const options = personal.options ?? [];
    const collectionUndetermined = isUndetermined(personal.collection);
    const collection = summaryCollectionText(
        shipping?.terms?.collection,
        collectionEligibility(shipping, personal),
        text,
        collectionUndetermined,
    );
    const collectionReasons =
        collectionUndetermined && personal.collection
            ? formatOutcomeReasons(personal.collection, text)
            : [];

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
            {collectionReasons.length > 0 && (
                <ul className="-mt-2 flex list-disc flex-col gap-1.5 pl-11.5 text-body-sm text-ink-secondary">
                    {collectionReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                    ))}
                </ul>
            )}

            {personal.attribution && (
                <MonoLabel as="p" size="tag" className="text-ink-muted">
                    <Trans
                        i18nKey="product.shipping.forYou.attribution"
                        values={{ provider: personal.attribution.provider }}
                        components={{
                            providerLink: (
                                <a
                                    href={personal.attribution.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline decoration-line-strong underline-offset-3 hover:text-brass-ink focus-ring"
                                >
                                    {personal.attribution.provider}
                                </a>
                            ),
                        }}
                    />
                </MonoLabel>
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
    const refused = option.eligibility === "NOT_OFFERED";
    const tags: string[] = [];
    if (option.eligibility === "SUBJECT_TO_CONFIRMATION") {
        tags.push(t("product.shipping.forYou.confirmedByProvider"));
    }
    if (refused) tags.push(t("product.shipping.terms.notOffered"));
    const notes = [
        ...formatOutcomeReasons(option, text),
        formatComponents(option.rate?.components, text),
        // The source-currency charge for this listing, when every count its basis needs is known.
        option.charge &&
            t("product.shipping.forYou.charge", {
                price: formatShippingPrice(option.charge, text),
            }),
    ].filter((note): note is string => !!note);

    return (
        <li className="grid grid-cols-1 items-baseline gap-x-6 gap-y-2 border-b border-line py-3.5 @3xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)_minmax(0,2fr)]">
            <span className="flex flex-col gap-1.5">
                <span className="text-body font-medium">{formatServiceName(option.service)}</span>
                {tags.length > 0 && <Tags tags={tags} />}
            </span>
            <span className="text-body-sm text-ink-secondary">{notes.join(" · ")}</span>
            {refused ? <span /> : <Price price={rate?.price} source={rate?.source} text={text} />}
        </li>
    );
}

function Tags({ tags }: { readonly tags: readonly string[] }) {
    return (
        <span className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
                <MonoLabel
                    key={tag}
                    size="tag"
                    className="rounded-sm bg-surface-raised px-1.5 py-0.5 text-ink-secondary"
                >
                    {tag}
                </MonoLabel>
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
                    "font-semibold tabular-nums @3xl:whitespace-nowrap",
                    small ? "text-body-sm" : "text-body",
                    !price && "font-normal text-ink-muted",
                )}
            >
                {price ?? text.t("product.shipping.price.notStated")}
            </strong>
            {source && (
                // The advertised price, bare on screen; screen readers hear "Listed at …".
                <MonoLabel size="tag" className="text-ink-muted @3xl:whitespace-nowrap">
                    <span aria-hidden="true">{source}</span>
                    <span className="sr-only">
                        {text.t("product.shipping.price.listedAt", { price: source })}
                    </span>
                </MonoLabel>
            )}
        </span>
    );
}

type TermsRow = {
    readonly key: string;
    readonly area: string;
    readonly service?: string;
    /** The provider names the service but does not offer it here: no price. */
    readonly refused?: boolean;
    readonly detail?: string;
    readonly times?: string;
    readonly price?: string;
    readonly source?: string;
};

function priced(row: TermsRow): boolean {
    return !!row.service && !row.refused;
}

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

/** The zone for the search location, when certain, leads; the rest keep the provider's order. */
function termsRows(
    zones: readonly ListingShippingZone[],
    text: ShippingText,
    leadingZone?: number,
): TermsRow[] {
    const order = zones.map((_, index) => index);
    if (leadingZone !== undefined)
        order.sort((a, b) => Number(b === leadingZone) - Number(a === leadingZone));
    return order.flatMap((zoneIndex) => {
        const zone = zones[zoneIndex];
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
            // A refused service has no price to show, as in the options for the search location.
            const refused = service.eligibility === "NOT_OFFERED";
            const rate = service.rate && !refused ? formatRate(service.rate, text) : undefined;
            return {
                refused,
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

function termsNotes(shipping: ListingShippingDetail | undefined, text: ShippingText): string[] {
    const { t } = text;
    const policy = shipping?.terms?.shipping;
    switch (policy?.kind) {
        case undefined:
            // Terms the backend could not resolve are withheld with an explanation: they exist.
            return shipping?.explanations?.some(({ code }) => code === "UNRESOLVED_TERMS")
                ? [t("product.shipping.terms.unsupported")]
                : [t("product.shipping.terms.noTerms")];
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
                    t("product.shipping.terms.allConditionsFor", {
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
    parts.push(
        t(`product.shipping.terms.dependency.${collection.dependency}`),
        // Each condition is its own sentence between the others.
        ...conditionPhrases(collection.applicability, text).map((phrase) => `${phrase}.`),
        t("product.shipping.terms.placeOnArrangement"),
    );
    return parts.join(" ");
}

function ProviderTerms({
    shipping,
    text,
    personal,
    showCollection,
}: {
    readonly shipping?: ListingShippingDetail;
    readonly personal?: PersonalizedShippingDetail;
    readonly text: ShippingText;
    readonly showCollection: boolean;
}) {
    const { t } = text;
    const terms = shipping?.terms;
    const coverage = terms?.shipping?.kind === "COVERAGE" ? terms.shipping.coverage : undefined;
    const rows = termsRows(
        coverage?.zones ?? [],
        text,
        coverage && destinationZoneIndex(coverage, personal),
    );
    const notes = termsNotes(shipping, text);
    const columns = {
        area: t("product.shipping.terms.columns.area"),
        service: t("product.shipping.terms.columns.service"),
        times: t("product.shipping.terms.columns.times"),
        price: t("product.shipping.terms.columns.price"),
    };
    // The table's last row rule divides already: what follows straight after it takes no rule.
    const tableLast = rows.length > 0 && notes.length === 0;
    const cellLabel =
        "@max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:font-mono @max-3xl:before:text-legend @max-3xl:before:text-ink-muted @max-3xl:before:uppercase @max-3xl:before:content-[attr(data-label)]";

    return (
        <div
            className="flex flex-col gap-4"
            data-ends-with-table={(tableLast && !showCollection) || undefined}
        >
            {rows.length > 0 && (
                <section
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: the scrolling table must be reachable by keyboard.
                    tabIndex={0} // NOSONAR: the scrolling table must be reachable by keyboard.
                    aria-label={t("product.shipping.terms.title")}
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
                        <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
                            {rows.map((row) => (
                                <tr
                                    key={row.key}
                                    className="align-baseline @max-3xl:flex @max-3xl:flex-col @max-3xl:gap-3 @max-3xl:rounded-md @max-3xl:border @max-3xl:border-line @max-3xl:p-4"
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
                                        // A zone without services, or a refused service, has no price.
                                        data-label={priced(row) ? columns.price : undefined}
                                        className={cn(
                                            "border-b border-line-subtle p-4 @max-3xl:border-0 @max-3xl:p-0",
                                            priced(row) ? cellLabel : "@max-3xl:hidden",
                                        )}
                                    >
                                        {priced(row) && (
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
                </section>
            )}

            {notes.length > 0 && (
                // Equal space to the dividers around: the table's last rule above (column gap 4) and,
                // below, the collection rule (gap 4) or the footer rule (the panel's gap 7).
                <ul className={cn("flex flex-col gap-1.5", !showCollection && "pt-3")}>
                    {notes.map((note) => (
                        <li key={note} className="flex gap-2 text-body-sm text-ink-secondary">
                            <Info
                                aria-hidden="true"
                                className="mt-[3px] size-4 shrink-0 text-ink-muted"
                                strokeWidth={1.7}
                            />
                            <span>{note}</span>
                        </li>
                    ))}
                </ul>
            )}

            {showCollection && (
                <dl
                    className={cn(
                        "grid grid-cols-1 gap-x-6 gap-y-1.5 @3xl:grid-cols-[160px_minmax(0,1fr)]",
                        !tableLast && "border-t border-line-subtle pt-4",
                    )}
                >
                    <dt className={cn(LEGEND_CLASS, "pt-[3px]")}>
                        {t("product.shipping.terms.collectionLabel")}
                    </dt>
                    <dd className="text-body-sm text-ink-secondary">
                        {collectionTermsText(terms?.collection, text)}
                    </dd>
                </dl>
            )}
        </div>
    );
}
