import { type Currency, isCurrency } from "@/data/internal/common/Currency.ts";
import {
    GEOGRAPHIC_REFERENCE_RELEASE,
    parseCountryCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import { currencyMinorUnitDigits } from "@/data/internal/price/Price.ts";
import {
    type ShippingSearch,
    validateShippingSearch,
} from "@/data/internal/shipping/ShippingSearch.ts";

/*
 * The search page's delivery and pick-up filter in the URL. It is independent of the item
 * location filter (`countries`, `regions`, `near`) and of the browsing destination: the country
 * is always chosen explicitly. The maximum keeps its own currency, so changing the display
 * currency never rewrites it.
 */

/** `shipCompare` value for the any-currency comparison (`WHOLE_COUNTRY_PER_ITEM_FX_V1`). */
export const SHIPPING_COMPARE_CONVERTED = "converted";

export type SearchShippingUrlParams = {
    /** ISO 3166-1 alpha-2 destination country. */
    shipTo?: string;
    /** Exact advertised service code. */
    shipService?: string;
    /** Inclusive maximum per item in major units of `shipCurrency`, e.g. `40` or `12.5`. */
    shipMax?: number;
    shipCurrency?: Currency;
    /** `converted` compares any advertised currency after conversion; absent compares as listed. */
    shipCompare?: typeof SHIPPING_COMPARE_CONVERTED;
    /** `true` requires offered pick-up. */
    pickup?: boolean;
};

export type RawSearchShippingParams = {
    shipTo?: unknown;
    shipService?: unknown;
    shipMax?: unknown;
    shipCurrency?: unknown;
    shipCompare?: unknown;
    pickup?: unknown;
};

const SHIPPING_URL_KEYS = [
    "shipTo",
    "shipService",
    "shipMax",
    "shipCurrency",
    "shipCompare",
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
 * a maximum without currency or country, a service without country) drops the whole filter,
 * never one part of it: a partial predicate would match an offer the link did not ask for.
 */
export function parseSearchShipping(raw: RawSearchShippingParams): ShippingSearch | undefined {
    const present = SHIPPING_URL_KEYS.some((key) => raw[key] !== undefined && raw[key] !== "");
    if (!present) return undefined;

    const country = raw.shipTo === undefined ? undefined : parseCountryCode(raw.shipTo);
    const pickup = parsePickup(raw.pickup);
    if ((raw.shipTo !== undefined && !country) || pickup === undefined) return undefined;

    let service: string | undefined;
    if (raw.shipService !== undefined) {
        if (typeof raw.shipService !== "string") return undefined;
        service = raw.shipService.trim() || undefined;
    }

    let maximumPerItem: ShippingSearch["maximumPerItem"];
    if (raw.shipMax !== undefined) {
        const amount = parseAmount(raw.shipMax);
        if (amount === undefined || !isCurrency(raw.shipCurrency)) return undefined;
        const minor = toShippingMinorAmount(amount, raw.shipCurrency);
        if (minor === undefined) return undefined;
        maximumPerItem = { amount: minor, currency: raw.shipCurrency };
    }

    if (raw.shipCompare !== undefined && raw.shipCompare !== SHIPPING_COMPARE_CONVERTED) {
        return undefined;
    }
    const converted = raw.shipCompare === SHIPPING_COMPARE_CONVERTED && maximumPerItem;

    const search: ShippingSearch = {
        ...(country ? { country } : {}),
        referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
        interpretation: converted ? "WHOLE_COUNTRY_PER_ITEM_FX_V1" : "WHOLE_COUNTRY_PER_ITEM_V1",
        ...(service ? { service } : {}),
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
        ...(shipping.service ? { shipService: shipping.service } : {}),
        ...(maximum
            ? {
                  shipMax: toShippingMajorAmount(maximum.amount, maximum.currency),
                  shipCurrency: maximum.currency,
              }
            : {}),
        ...(shipping.interpretation === "WHOLE_COUNTRY_PER_ITEM_FX_V1" && maximum
            ? { shipCompare: SHIPPING_COMPARE_CONVERTED }
            : {}),
        ...(shipping.collectionOffered ? { pickup: true } : {}),
    };
}

/** Drops the offer predicate (country, service, maximum) and keeps pick-up. */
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
