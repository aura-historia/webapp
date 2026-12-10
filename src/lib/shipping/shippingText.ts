import type { TFunction } from "i18next";
import { formatPrice } from "@/data/internal/price/Price.ts";
import { type CountryCode, formatCountryName } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    ListingShippingArea,
    ShippingConditions,
    ShippingDuration,
    ShippingExplanation,
    ShippingLeadTimes,
    ShippingOutcome,
    ShippingPrice,
    ShippingRate,
} from "@/data/internal/shipping/ListingShipping.ts";
import type {
    ShippingChargeBasis,
    ShippingFeature,
    ShippingMoney,
    ShippingRateComponents,
} from "@/data/internal/shipping/ShippingValues.ts";

/**
 * Plain-text wording for the advertised shipping terms and assessments (#1119). Pure: pass the
 * route language and `t`, never the browser locale, so server and client render alike.
 */
export type ShippingText = {
    readonly t: TFunction;
    readonly language: string;
    /** Region names; returns the code until the generated names have loaded. */
    readonly subdivisionName: (code: string) => string;
};

function money(value: ShippingMoney, language: string): string {
    return formatPrice({ amount: value.amountMinor, currency: value.currency }, language);
}

/** One advertised price: an amount, a range, "From …", "Free", "Price on request" or external. */
export function formatShippingPrice(price: ShippingPrice, { t, language }: ShippingText): string {
    switch (price.kind) {
        case "FREE":
            return t("product.shipping.price.freeOfCharge");
        case "FIXED":
            return money(price.amount, language);
        case "FROM":
            return t("product.shipping.price.from", { amount: money(price.amount, language) });
        case "ESTIMATED_RANGE": {
            const minimum = money(price.minimum, language);
            const maximum = money(price.maximum, language);
            // Equal bounds (also after rounding a conversion) are one amount.
            return minimum === maximum ? minimum : `${minimum} – ${maximum}`;
        }
        case "EXTERNALLY_CALCULATED":
            return t("product.shipping.price.external");
        case "ON_REQUEST":
            return t("product.shipping.price.onRequest");
    }
}

function hasAmount(price: ShippingPrice): boolean {
    return price.kind === "FIXED" || price.kind === "FROM" || price.kind === "ESTIMATED_RANGE";
}

/**
 * "€129 per item": a price with its basis. Amounts and free prices carry the basis; prices without
 * an amount (on request, calculated by the provider, not stated) are shown without it.
 */
export function formatPriceWithBasis(
    price: ShippingPrice,
    basis: ShippingChargeBasis | undefined,
    text: ShippingText,
): string {
    const formatted = formatShippingPrice(price, text);
    if (!basis || !(hasAmount(price) || price.kind === "FREE")) return formatted;
    return text.t("product.shipping.price.withBasis", {
        price: formatted,
        basis: text.t(`product.shipping.basis.${basis}`),
    });
}

/**
 * A rate as shown: the backend's requested-currency `displayPrice` when it converted the amount,
 * with the advertised source price beneath it; the source price alone otherwise. Never a
 * client-side conversion.
 */
export function formatRate(
    rate: ShippingRate,
    text: ShippingText,
): { readonly price: string; readonly source?: string } {
    const shown = formatPriceWithBasis(rate.displayPrice ?? rate.price, rate.basis, text);
    if (!rate.displayPrice) return { price: shown };
    const source = formatPriceWithBasis(rate.price, rate.basis, text);
    // A display price that reads the same as the advertised one is not shown twice.
    return source === shown ? { price: shown } : { price: shown, source };
}

/** A source-scoped service code such as `PARCEL` or `white_glove`, as words. */
export function formatServiceName(code: string): string {
    const words = code.replace(/[_-]+/g, " ").trim().toLowerCase();
    return words ? words.charAt(0).toUpperCase() + words.slice(1) : code;
}

export function formatFeatures(
    features: readonly ShippingFeature[] | undefined,
    { t }: ShippingText,
): string[] {
    return (features ?? []).map((feature) => t(`product.shipping.features.${feature}`));
}

/** "Includes transport, packing · excludes import duty, tax". */
export function formatComponents(
    components: ShippingRateComponents | undefined,
    { t, language }: ShippingText,
): string | undefined {
    if (!components) return undefined;
    const list = new Intl.ListFormat(language, { type: "conjunction" });
    const entries = Object.entries(components) as [string, "INCLUDED" | "EXCLUDED"][];
    const names = (state: "INCLUDED" | "EXCLUDED") =>
        entries
            .filter(([, value]) => value === state)
            .map(([name]) => t(`product.shipping.components.${name}`));
    const parts: string[] = [];
    const included = names("INCLUDED");
    const excluded = names("EXCLUDED");
    if (included.length > 0) {
        parts.push(t("product.shipping.components.included", { list: list.format(included) }));
    }
    if (excluded.length > 0) {
        parts.push(t("product.shipping.components.notIncluded", { list: list.format(excluded) }));
    }
    return parts.length > 0 ? parts.join(" · ") : undefined;
}

/** "3–5 working days after payment". A duration, never a date. */
export function formatDuration(duration: ShippingDuration, { t }: ShippingText): string {
    const unitKey =
        duration.unit === "DAYS" && duration.basis === "BUSINESS"
            ? "workingDays"
            : duration.unit.toLowerCase();
    const unit = t(`product.shipping.time.units.${unitKey}`, { count: duration.maximum });
    const span =
        duration.minimum === duration.maximum
            ? t("product.shipping.time.single", { count: duration.maximum, unit })
            : t("product.shipping.time.range", {
                  min: duration.minimum,
                  max: duration.maximum,
                  unit,
              });
    return duration.trigger
        ? t("product.shipping.time.withTrigger", {
              duration: span,
              trigger: t(`product.shipping.time.triggers.${duration.trigger}`),
          })
        : span;
}

/** Handling, transit and total times, each named; empty when none is asserted. */
export function formatLeadTimes(
    leadTimes: ShippingLeadTimes | undefined,
    text: ShippingText,
): string | undefined {
    if (!leadTimes) return undefined;
    const parts: string[] = [];
    if (leadTimes.handling) {
        parts.push(
            text.t("product.shipping.time.handling", {
                duration: formatDuration(leadTimes.handling, text),
            }),
        );
    }
    if (leadTimes.transit) {
        parts.push(
            text.t("product.shipping.time.transit", {
                duration: formatDuration(leadTimes.transit, text),
            }),
        );
    }
    if (leadTimes.total) {
        parts.push(
            text.t("product.shipping.time.total", {
                duration: formatDuration(leadTimes.total, text),
            }),
        );
    }
    return parts.length > 0 ? parts.join(" · ") : undefined;
}

/** Asserted conditions as short phrases; an unreadable condition is named, never dropped. */
export function formatConditions(
    conditions: ShippingConditions | undefined,
    { t, language }: ShippingText,
): string[] {
    if (!conditions) return [];
    const parts: string[] = [];
    if (conditions.threshold) {
        parts.push(
            t("product.shipping.conditions.threshold", {
                amount: money(conditions.threshold.minimum, language),
                scope: t(`product.shipping.scope.${conditions.threshold.scope}`),
            }),
        );
    }
    if (conditions.quantity) {
        const { minimum, maximum } = conditions.quantity;
        parts.push(
            minimum === maximum
                ? t("product.shipping.conditions.quantityExact", { count: minimum })
                : t("product.shipping.conditions.quantity", { min: minimum, max: maximum }),
        );
    }
    if (conditions.class !== undefined || (conditions.variants?.length ?? 0) > 0) {
        parts.push(t("product.shipping.conditions.restricted"));
    }
    if (conditions.hasUnsupportedConditions) {
        parts.push(t("product.shipping.conditions.unsupported"));
    }
    return parts;
}

export function formatCountry(code: CountryCode, { language }: ShippingText): string {
    return formatCountryName(code, language);
}

/** One delivery area by name. The dispatch origin is never shown, so `DOMESTIC` stays relative. */
export function formatArea(area: ListingShippingArea, text: ShippingText): string {
    const { t } = text;
    switch (area.kind) {
        case "ANYWHERE":
            return t("product.shipping.area.anywhere");
        case "DOMESTIC":
            return t("product.shipping.area.domestic");
        case "COUNTRY":
            return formatCountry(area.code, text);
        case "SUBDIVISION":
            return text.subdivisionName(area.code);
        case "POSTAL": {
            const country = formatCountry(area.country, text);
            switch (area.form.kind) {
                case "EXACT":
                    return t("product.shipping.area.postalExact", {
                        country,
                        code: area.form.code,
                    });
                case "GERMAN_PREFIX":
                    return t("product.shipping.area.postalPrefix", {
                        country,
                        prefix: area.form.prefix,
                    });
                case "GERMAN_RANGE":
                    return t("product.shipping.area.postalRange", {
                        country,
                        first: area.form.first,
                        last: area.form.last,
                    });
            }
            return country;
        }
        case "UNRESOLVED":
        case "UNSUPPORTED":
            return t("product.shipping.area.unreadable");
    }
}

export function formatAreas(areas: readonly ListingShippingArea[], text: ShippingText): string {
    return new Intl.ListFormat(text.language, { type: "conjunction" }).format(
        areas.map((area) => formatArea(area, text)),
    );
}

/**
 * Why an outcome is undetermined, from the bounded `requiredInputs` and `explanations`
 * vocabulary: inputs first, then explanations. Unknown codes never reach here (the mapper drops
 * them), and a determined outcome has none.
 */
export function formatOutcomeReasons(outcome: ShippingOutcome, { t }: ShippingText): string[] {
    const reasons = (outcome.requiredInputs ?? []).map((input) =>
        t(`product.shipping.inputs.${input}`),
    );
    for (const explanation of outcome.explanations ?? []) {
        reasons.push(formatExplanation(explanation, t));
    }
    return reasons;
}

function formatExplanation(explanation: ShippingExplanation, t: TFunction): string {
    if (explanation.code === "QUALIFYING_AMOUNT_REQUIRED") {
        return t("product.shipping.explanations.QUALIFYING_AMOUNT_REQUIRED", {
            scope: t(`product.shipping.scope.${explanation.scope}`),
        });
    }
    return t(`product.shipping.explanations.${explanation.code}`);
}
