import type {
    ListingShippingCollectionTerms,
    ListingShippingDetail,
    ListingShippingSummary,
    PersonalizedShippingDetail,
    PersonalizedShippingSummary,
    ShippingOption,
    ShippingOutcome,
    ShippingRequiredInput,
} from "@/data/internal/shipping/ListingShipping.ts";
import { formatPrice } from "@/data/internal/price/Price.ts";
import type { ShippingEligibility } from "@/data/internal/shipping/ShippingValues.ts";
import {
    formatCountry,
    formatDuration,
    formatPriceWithBasis,
    formatRate,
    formatShippingPrice,
    type ShippingText,
} from "@/lib/shipping/shippingText.ts";

/** How a delivery fact is drawn: its icon and whether it reads as a negative. */
export type DeliveryFactKind = "delivery" | "collection" | "none" | "unclear";

/**
 * The one delivery line a result card shows. `text` and `price` (the preview with its basis) are
 * the full wording that screen readers and the tooltip get; `short` is what the card shows beside
 * its icon ("Delivery €129", "On request", "Unclear"), relying on the icon for the rest.
 */
export type CardDeliveryFact = {
    readonly kind: DeliveryFactKind;
    readonly text: string;
    readonly price?: string;
    readonly short: string;
};

/** A fact whose short wording is its full wording. */
function fact(kind: DeliveryFactKind, text: string): CardDeliveryFact {
    return { kind, text, short: text };
}

/** "Delivery €129", "Free delivery", "On request €240": the card's short line with a preview. */
function shortWithPrice(
    base: "delivery" | "onRequest",
    preview: PersonalizedShippingSummary["pricePreview"],
    text: ShippingText,
): string | undefined {
    const { t } = text;
    const price = preview?.price;
    if (price?.kind === "FREE") return t(`product.shipping.card.short.${base}Free`);
    if (price?.kind === "FROM") {
        // Lower-case "from", since it follows a word here: "Delivery from €240".
        return t(`product.shipping.card.short.${base}Price`, {
            price: t("product.shipping.card.short.from", {
                amount: formatPrice(
                    { amount: price.amount.amountMinor, currency: price.amount.currency },
                    text.language,
                ),
            }),
        });
    }
    if (price?.kind === "FIXED" || price?.kind === "ESTIMATED_RANGE") {
        return t(`product.shipping.card.short.${base}Price`, {
            price: formatShippingPrice(price, text),
        });
    }
    return undefined;
}

/** An outcome without eligibility that says why: the backend could not decide it. */
export function isUndetermined(outcome: ShippingOutcome | undefined): boolean {
    return (
        outcome !== undefined &&
        outcome.eligibility === undefined &&
        ((outcome.requiredInputs?.length ?? 0) > 0 || (outcome.explanations?.length ?? 0) > 0)
    );
}

/** The card fact from the viewer's own assessment; `undefined` when it settles nothing. */
function personalCardFact(
    personal: PersonalizedShippingSummary,
    collection: ShippingEligibility | undefined,
    text: ShippingText,
): CardDeliveryFact | undefined {
    const { t } = text;
    const preview = personal.pricePreview
        ? formatPriceWithBasis(personal.pricePreview.price, personal.pricePreview.basis, text)
        : undefined;
    switch (personal.eligibility) {
        case "OFFERED": {
            const full = t("product.shipping.card.delivers");
            const short = shortWithPrice("delivery", personal.pricePreview, text) ?? full;
            return { kind: "delivery", text: full, price: preview, short };
        }
        case "SUBJECT_TO_CONFIRMATION": {
            const short =
                shortWithPrice("onRequest", personal.pricePreview, text) ??
                t("product.shipping.card.short.onRequest");
            return {
                kind: "delivery",
                text: t("product.shipping.card.onRequest"),
                price: preview,
                short,
            };
        }
        case "NOT_OFFERED":
            return withCollection(collection, "notToYou", text);
        default:
            return isUndetermined(personal)
                ? {
                      kind: "unclear",
                      text: t("product.shipping.card.unclear"),
                      short: t("product.shipping.card.short.unclear"),
                  }
                : undefined;
    }
}

/**
 * A negative delivery fact with what is known about collection: offered, on request, or nothing
 * (`base` is `notToYou` for the viewer's assessment, `notDelivered` for everyone).
 */
function withCollection(
    collection: ShippingEligibility | undefined,
    base: "notToYou" | "notDelivered",
    { t }: ShippingText,
): CardDeliveryFact {
    if (collection === "OFFERED") {
        return fact("collection", t(`product.shipping.card.${base}Collection`));
    }
    if (collection === "SUBJECT_TO_CONFIRMATION") {
        return fact("collection", t(`product.shipping.card.${base}CollectionOnRequest`));
    }
    return fact("none", t(`product.shipping.card.${base}`));
}

/** The options that may deliver: a refused service is listed, never counted or priced. */
export function availableOptions(
    options: readonly ShippingOption[] | undefined,
): readonly ShippingOption[] {
    return (options ?? []).filter((option) => option.eligibility !== "NOT_OFFERED");
}

/** One service's advertised rate, or the number of services; never a cheapest one. */
function optionsPrice(options: readonly ShippingOption[], text: ShippingText): string | undefined {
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
    // The viewer's own collection outcome is authoritative, even when it is undetermined.
    const collection =
        personal?.collection === undefined
            ? publicShipping?.collection?.eligibility
            : personal.collection.eligibility;

    // A destination-independent prohibition holds for every viewer.
    if (publicShipping?.eligibility === "NOT_OFFERED") {
        return withCollection(collection, "notDelivered", text);
    }

    const personalFact = personal && personalCardFact(personal, collection, text);
    if (personalFact) return personalFact;

    if (publicShipping?.eligibility === "OFFERED") {
        return fact("delivery", t("product.shipping.card.offered"));
    }
    if (publicShipping?.eligibility === "SUBJECT_TO_CONFIRMATION") {
        return {
            kind: "delivery",
            text: t("product.shipping.card.onRequestPublic"),
            short: t("product.shipping.card.short.onRequest"),
        };
    }
    if (collection === "OFFERED") {
        return fact("collection", t("product.shipping.card.collectionPossible"));
    }
    if (collection === "SUBJECT_TO_CONFIRMATION") {
        return fact("collection", t("product.shipping.card.collectionOnRequest"));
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
        const price = optionsPrice(availableOptions(personal.options), text);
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
    return {
        eligibility: undefined,
        text: t(`product.shipping.summary.${publicUndetermined(detail)}`),
    };
}

const DESTINATION_INPUTS: ReadonlySet<ShippingRequiredInput> = new Set([
    "DESTINATION",
    "DESTINATION_COUNTRY",
    "DESTINATION_SUBDIVISION",
    "POSTAL_CODE",
]);

/**
 * Why delivery is open for everyone: it depends on where it goes (a destination input, or
 * coverage that does not reach everywhere), on the order (an order input, or an amount browsing
 * never supplies), on terms that cannot be read, on terms that leave it open, or nothing is
 * stated at all.
 */
function publicUndetermined(
    detail: ListingShippingDetail | undefined,
): "dependsOnDestination" | "dependsOnOrder" | "unresolved" | "unclear" | "notStated" {
    const inputs = detail?.requiredInputs ?? [];
    if (inputs.some((input) => DESTINATION_INPUTS.has(input))) return "dependsOnDestination";
    const policy = detail?.terms?.shipping;
    if (policy?.kind === "UNSUPPORTED") return "unresolved";
    if (detail?.explanations?.some((explanation) => explanation.code === "UNRESOLVED_TERMS")) {
        return "unresolved";
    }
    const codes = new Set(detail?.explanations?.map((explanation) => explanation.code));
    // The backend reports a required order amount only as an explanation, never as an input.
    if (inputs.length > 0 || codes.has("QUALIFYING_AMOUNT_REQUIRED")) return "dependsOnOrder";
    if (policy?.kind === "COVERAGE") {
        const { zones } = policy.coverage;
        if (zones.length === 0) return "unclear";
        const everywhere = zones.some((zone) =>
            zone.areas.some((area) => area.kind === "ANYWHERE"),
        );
        return everywhere ? "unclear" : "dependsOnDestination";
    }
    // Terms exist but leave delivery open, though none are shown here.
    if (codes.has("INCOMPLETE_COVERAGE") || codes.has("SHIPPING_UNDETERMINED")) return "unclear";
    return "notStated";
}

/**
 * The effective collection eligibility: the viewer's own outcome when there is one (authoritative
 * even when undetermined), else the public terms.
 */
export function collectionEligibility(
    detail: ListingShippingDetail | undefined,
    personal: PersonalizedShippingDetail | undefined,
): ShippingEligibility | undefined {
    return personal?.collection === undefined
        ? detail?.terms?.collection?.eligibility
        : personal.collection.eligibility;
}

/** The Collection row: how it is arranged when offered, never where. */
export function summaryCollectionText(
    terms: ListingShippingCollectionTerms | undefined,
    eligibility: ShippingEligibility | undefined,
    text: ShippingText,
    /** The viewer's collection outcome could not be decided (it says why). */
    undetermined = false,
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
            return t("product.shipping.summary.collectionOffered");
        }
        case "SUBJECT_TO_CONFIRMATION":
            return t("product.shipping.summary.onRequest");
        case "NOT_OFFERED":
            return t("product.shipping.summary.notOffered");
        default:
            // Published terms without a stated eligibility leave collection open, not unstated.
            return t(
                undetermined || terms !== undefined
                    ? "product.shipping.summary.unclear"
                    : "product.shipping.summary.notStated",
            );
    }
}
