import type {
    ListingShippingCollectionTerms,
    ShippingRate,
    ListingShippingDetail,
    ListingShippingSummary,
    PersonalizedShippingDetail,
    PersonalizedShippingSummary,
    ShippingOutcome,
} from "@/data/internal/shipping/ListingShipping.ts";
import type { ShippingEligibility } from "@/data/internal/shipping/ShippingValues.ts";
import {
    formatCountry,
    formatDuration,
    formatPriceWithBasis,
    formatRate,
    type ShippingText,
} from "@/features/product/shipping/lib/shippingText.ts";

/** How a delivery fact is drawn: its icon and whether it reads as a negative. */
export type DeliveryFactKind = "delivery" | "collection" | "none" | "unclear";

/** The one delivery line a result card shows; `price` is the preview with its basis. */
export type CardDeliveryFact = {
    readonly kind: DeliveryFactKind;
    readonly text: string;
    readonly price?: string;
};

function isUndetermined(outcome: ShippingOutcome | undefined): boolean {
    return (
        outcome !== undefined &&
        outcome.eligibility === undefined &&
        ((outcome.requiredInputs?.length ?? 0) > 0 || (outcome.explanations?.length ?? 0) > 0)
    );
}

/** The card fact from the viewer's own assessment; `undefined` when it settles nothing. */
function personalCardFact(
    personal: PersonalizedShippingSummary,
    collectionOffered: boolean,
    text: ShippingText,
): CardDeliveryFact | undefined {
    const { t } = text;
    const preview = personal.pricePreview
        ? formatPriceWithBasis(personal.pricePreview.price, personal.pricePreview.basis, text)
        : undefined;
    switch (personal.eligibility) {
        case "OFFERED":
            return { kind: "delivery", text: t("product.shipping.card.delivers"), price: preview };
        case "SUBJECT_TO_CONFIRMATION":
            return { kind: "delivery", text: t("product.shipping.card.onRequest"), price: preview };
        case "NOT_OFFERED":
            return collectionOffered
                ? { kind: "collection", text: t("product.shipping.card.notToYouCollection") }
                : { kind: "none", text: t("product.shipping.card.notToYou") };
        default:
            return isUndetermined(personal)
                ? { kind: "unclear", text: t("product.shipping.card.unclear") }
                : undefined;
    }
}

/** One service's advertised rate, or the number of services; never a cheapest one. */
function optionsPrice(
    options: readonly { readonly rate?: ShippingRate }[],
    text: ShippingText,
): string | undefined {
    if (options.length > 1) {
        return text.t("product.shipping.summary.services", { count: options.length });
    }
    const rate = options[0]?.rate;
    return rate ? formatRate(rate, text).price : undefined;
}

/**
 * The strongest known shipping fact for a card (board "Listing · Delivery line on result
 * cards"). Collection responses never echo the destination, so the personal line says "you",
 * not a country. A price shows only from the backend's `pricePreview`; a missing preview is not
 * free shipping and no price is ever computed or compared here. Without a personal assessment
 * the card only names what is known for every destination, and stays quiet when delivery depends
 * on it.
 */
export function cardDeliveryFact(
    publicShipping: ListingShippingSummary | undefined,
    personal: PersonalizedShippingSummary | undefined,
    text: ShippingText,
): CardDeliveryFact | undefined {
    const { t } = text;
    const collection = personal?.collection?.eligibility ?? publicShipping?.collection?.eligibility;
    const collectionOffered = collection === "OFFERED";

    // A destination-independent prohibition holds for every viewer.
    if (publicShipping?.eligibility === "NOT_OFFERED") {
        return collectionOffered
            ? { kind: "collection", text: t("product.shipping.card.notDeliveredCollection") }
            : { kind: "none", text: t("product.shipping.card.notDelivered") };
    }

    const personalFact = personal && personalCardFact(personal, collectionOffered, text);
    if (personalFact) return personalFact;

    if (publicShipping?.eligibility === "OFFERED") {
        return { kind: "delivery", text: t("product.shipping.card.offered") };
    }
    if (publicShipping?.eligibility === "SUBJECT_TO_CONFIRMATION") {
        return { kind: "delivery", text: t("product.shipping.card.onRequestPublic") };
    }
    if (collectionOffered) {
        return { kind: "collection", text: t("product.shipping.card.collectionPossible") };
    }
    return undefined;
}

/** Where the viewer's assessment is for: the destination's country, else a generic name. */
export function destinationName(
    personal: PersonalizedShippingDetail | undefined,
    text: ShippingText,
): string {
    const country = personal?.destination.country;
    return country ? formatCountry(country, text) : text.t("product.shipping.yourLocation");
}

/** The tone of an eligibility as a status dot. */
export function eligibilityTone(
    eligibility: ShippingEligibility | undefined,
): "ink" | "brass" | "hollow" | "dashed" {
    switch (eligibility) {
        case "OFFERED":
            return "ink";
        case "SUBJECT_TO_CONFIRMATION":
            return "brass";
        case "NOT_OFFERED":
            return "hollow";
        default:
            return "dashed";
    }
}

export type SummaryDeliveryRow = {
    readonly eligibility: ShippingEligibility | undefined;
    readonly text: string;
    readonly price?: string;
};

/**
 * The listing summary's Delivery row. With a personal assessment it names the destination and,
 * when exactly one service applies, that service's advertised rate; several services are counted,
 * never reduced to a cheapest one.
 */
export function summaryDeliveryRow(
    detail: ListingShippingDetail | undefined,
    personal: PersonalizedShippingDetail | undefined,
    text: ShippingText,
): SummaryDeliveryRow {
    const { t } = text;
    if (detail?.eligibility === "NOT_OFFERED" || detail?.terms?.shipping?.kind === "PROHIBITED") {
        return { eligibility: "NOT_OFFERED", text: t("product.shipping.summary.notDelivered") };
    }
    if (personal) {
        const place = destinationName(personal, text);
        const options = personal.options ?? [];
        const price = optionsPrice(options, text);
        switch (personal.eligibility) {
            case "OFFERED":
                return {
                    eligibility: "OFFERED",
                    text: t("product.shipping.summary.to", { place }),
                    price,
                };
            case "SUBJECT_TO_CONFIRMATION":
                return {
                    eligibility: "SUBJECT_TO_CONFIRMATION",
                    text: t("product.shipping.summary.onRequestTo", { place }),
                    price,
                };
            case "NOT_OFFERED":
                return {
                    eligibility: "NOT_OFFERED",
                    text: t("product.shipping.summary.notTo", { place }),
                };
            default:
                return {
                    eligibility: undefined,
                    text: t("product.shipping.summary.unclearTo", { place }),
                };
        }
    }
    switch (detail?.eligibility) {
        case "OFFERED":
            return { eligibility: "OFFERED", text: t("product.shipping.summary.offered") };
        case "SUBJECT_TO_CONFIRMATION":
            return {
                eligibility: "SUBJECT_TO_CONFIRMATION",
                text: t("product.shipping.summary.onRequest"),
            };
    }
    if (detail?.terms?.shipping?.kind === "COVERAGE" || (detail?.requiredInputs?.length ?? 0) > 0) {
        return { eligibility: undefined, text: t("product.shipping.summary.dependsOnDestination") };
    }
    return { eligibility: undefined, text: t("product.shipping.summary.notStated") };
}

/** The effective collection eligibility: the personal summary, else the public outcome or terms. */
export function collectionEligibility(
    detail: ListingShippingDetail | undefined,
    personal: PersonalizedShippingDetail | undefined,
): ShippingEligibility | undefined {
    return personal?.collection?.eligibility ?? detail?.terms?.collection?.eligibility ?? undefined;
}

/** The Collection row: how it is arranged when offered, never where. */
export function summaryCollectionText(
    terms: ListingShippingCollectionTerms | undefined,
    eligibility: ShippingEligibility | undefined,
    text: ShippingText,
): string {
    const { t } = text;
    switch (eligibility) {
        case "OFFERED": {
            const arrangement = terms?.arrangement;
            if (arrangement?.kind === "BY_APPOINTMENT")
                return t("product.shipping.summary.byAppointment");
            if (arrangement?.kind === "CONTACT_TO_ARRANGE")
                return t("product.shipping.summary.contact");
            if (arrangement?.kind === "WINDOW") {
                return t("product.shipping.summary.window", {
                    duration: formatDuration(arrangement.duration, text),
                });
            }
            return t("product.shipping.summary.offered");
        }
        case "SUBJECT_TO_CONFIRMATION":
            return t("product.shipping.summary.onRequest");
        case "NOT_OFFERED":
            return t("product.shipping.summary.notOffered");
        default:
            return t("product.shipping.summary.notStated");
    }
}
