import { type Currency, isCurrency } from "@/data/internal/common/Currency.ts";
import {
    type CountryCode,
    GEOGRAPHIC_REFERENCE_RELEASE,
    parseCountryCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import { currencyMinorUnitDigits } from "@/data/internal/price/Price.ts";
import {
    type ShippingSearch,
    type ShippingSearchMaximum,
    validateShippingSearch,
} from "@/data/internal/shipping/ShippingSearch.ts";

/*
 * The search page's delivery and pick-up filter in the URL. It is independent of the item
 * location filter (`countries`, `regions`, `near`) and of the browsing destination: the country
 * is always chosen explicitly. The maximum keeps its own currency, so changing the display
 * currency never rewrites it, and always compares advertised prices in any currency after
 * conversion (`WHOLE_COUNTRY_PER_ITEM_FX_V1`). The search page offers no service filter.
 */

export type SearchShippingUrlParams = {
    /** ISO 3166-1 alpha-2 destination country. */
    shipTo?: string;
    /** Inclusive maximum per item in major units of `shipCurrency`, e.g. `40` or `12.5`. */
    shipMax?: number;
    shipCurrency?: Currency;
    /** `true` requires offered pick-up. */
    pickup?: boolean;
};

export type RawSearchShippingParams = {
    shipTo?: unknown;
    shipMax?: unknown;
    shipCurrency?: unknown;
    pickup?: unknown;
};

const SHIPPING_URL_KEYS = [
    "shipTo",
    "shipMax",
    "shipCurrency",
    "pickup",
] as const satisfies readonly (keyof SearchShippingUrlParams)[];

function minorUnitFactor(currency: Currency): number {
    return 10 ** currencyMinorUnitDigits(currency);
}

/**
 * A major-unit amount as an exact count of the currency's minor units, or `undefined` when it is
 * negative, not finite or has more decimal places than the currency allows (`12.345` EUR).
 */
export function toShippingMinorAmount(amount: number, currency: Currency): number | undefined {
    if (!Number.isFinite(amount) || amount < 0) return undefined;
    const scaled = amount * minorUnitFactor(currency);
    const minor = Math.round(scaled);
    if (Math.abs(scaled - minor) > 1e-6 || !Number.isSafeInteger(minor)) return undefined;
    return minor;
}

export function toShippingMajorAmount(amount: number, currency: Currency): number {
    return amount / minorUnitFactor(currency);
}

function parseAmount(value: unknown): number | undefined {
    if (typeof value === "number") return value;
    if (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim())) return Number(value);
    return undefined;
}

function parsePickup(value: unknown): boolean | undefined {
    if (value === undefined) return false;
    if (value === true || value === "true") return true;
    if (value === false || value === "false") return false;
    return undefined;
}

/**
 * Reads the delivery filter from the URL. A malformed or contradictory set (an unknown country,
 * a maximum without currency or country) drops the whole filter,
 * never one part of it: a partial predicate would match an offer the link did not ask for.
 */
export function parseSearchShipping(raw: RawSearchShippingParams): ShippingSearch | undefined {
    const present = SHIPPING_URL_KEYS.some((key) => raw[key] !== undefined && raw[key] !== "");
    if (!present) return undefined;

    const country = raw.shipTo === undefined ? undefined : parseCountryCode(raw.shipTo);
    const pickup = parsePickup(raw.pickup);
    if ((raw.shipTo !== undefined && !country) || pickup === undefined) return undefined;

    let maximumPerItem: ShippingSearch["maximumPerItem"];
    if (raw.shipMax !== undefined) {
        const amount = parseAmount(raw.shipMax);
        if (amount === undefined || !isCurrency(raw.shipCurrency)) return undefined;
        const minor = toShippingMinorAmount(amount, raw.shipCurrency);
        if (minor === undefined) return undefined;
        maximumPerItem = { amount: minor, currency: raw.shipCurrency };
    }

    const search: ShippingSearch = {
        ...(country ? { country } : {}),
        referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
        interpretation: maximumPerItem
            ? "WHOLE_COUNTRY_PER_ITEM_FX_V1"
            : "WHOLE_COUNTRY_PER_ITEM_V1",
        ...(maximumPerItem ? { maximumPerItem } : {}),
        ...(pickup ? { collectionOffered: true as const } : {}),
    };
    return validateShippingSearch(search) === undefined ? search : undefined;
}

/** The URL parameters of a delivery filter; none for no filter. */
export function serializeSearchShipping(
    shipping: ShippingSearch | undefined,
): SearchShippingUrlParams {
    if (!shipping) return {};
    const maximum = shipping.maximumPerItem;
    return {
        ...(shipping.country ? { shipTo: shipping.country } : {}),
        ...(maximum
            ? {
                  shipMax: toShippingMajorAmount(maximum.amount, maximum.currency),
                  shipCurrency: maximum.currency,
              }
            : {}),
        ...(shipping.collectionOffered ? { pickup: true } : {}),
    };
}

/** Drops the offer predicate (country and maximum) and keeps pick-up. */
export function withoutShippingOffer(
    shipping: ShippingSearch | undefined,
): ShippingSearch | undefined {
    if (!shipping?.collectionOffered) return undefined;
    return {
        referenceRelease: shipping.referenceRelease,
        interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
        collectionOffered: true,
    };
}

/** Drops the pick-up requirement and keeps the offer predicate, if any. */
export function withoutShippingPickup(
    shipping: ShippingSearch | undefined,
): ShippingSearch | undefined {
    if (!shipping?.country) return undefined;
    const { collectionOffered: _collectionOffered, ...rest } = shipping;
    return rest;
}

/**
 * The predicate after the delivery controls changed, or `undefined` when it selects nothing. What
 * the controls do not offer stays as it was: a maximum saved to compare one source currency keeps
 * that interpretation, a stored service stays while there is a country, and an unchanged country
 * keeps its reference release. A new maximum compares any currency after conversion.
 */
export function editShippingSearch(
    previous: ShippingSearch | undefined,
    parts: {
        readonly country: CountryCode | undefined;
        readonly maximumPerItem: ShippingSearchMaximum | undefined;
        readonly pickup: boolean;
    },
): ShippingSearch | undefined {
    const offer = parts.country !== undefined;
    const maximum = offer ? parts.maximumPerItem : undefined;
    const keepsSourceCurrency =
        previous?.maximumPerItem !== undefined &&
        previous.interpretation === "WHOLE_COUNTRY_PER_ITEM_V1";
    let interpretation: ShippingSearch["interpretation"] = "WHOLE_COUNTRY_PER_ITEM_V1";
    if (maximum && !keepsSourceCurrency) interpretation = "WHOLE_COUNTRY_PER_ITEM_FX_V1";
    const service = offer ? previous?.service : undefined;
    const search: ShippingSearch = {
        ...(offer ? { country: parts.country } : {}),
        referenceRelease:
            previous && previous.country === parts.country
                ? previous.referenceRelease
                : GEOGRAPHIC_REFERENCE_RELEASE,
        interpretation,
        ...(service === undefined ? {} : { service }),
        ...(maximum ? { maximumPerItem: maximum } : {}),
        ...(parts.pickup ? { collectionOffered: true as const } : {}),
    };
    return validateShippingSearch(search) === undefined ? search : undefined;
}

/** Drops a stored service and keeps the rest of the predicate. */
export function withoutShippingService(search: ShippingSearch): ShippingSearch {
    const { service: _service, ...rest } = search;
    return rest;
}
