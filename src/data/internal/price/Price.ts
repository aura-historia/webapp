import type { PriceData } from "@/client";
import {
    CURRENCY_MINOR_UNIT_EXPONENTS,
    CURRENCY_SYMBOLS,
    toSupportedCurrency,
} from "@/data/internal/common/Currency.ts";

export type Price = {
    readonly amount: number;
    readonly currency: string;
};

export function parsePrice(apiPayload: PriceData): Price {
    return {
        amount: apiPayload.amount,
        currency: apiPayload.currency,
    };
}

export function toMajorCurrencyAmount(amount: number, currency: string): number {
    return amount / currencyMinorUnitFactor(currency);
}

export function toMinorCurrencyAmount(amount: number, currency: string): number {
    return Math.round(amount * currencyMinorUnitFactor(currency));
}

/**
 * ISO 4217 minor-unit exponent of a currency, independent of any display locale. Supported
 * currencies use the backend contract; unknown codes fall back to the `Intl` currency digits.
 */
export function currencyMinorUnitDigits(currency: string): number {
    const supportedCurrency = toSupportedCurrency(currency);
    if (supportedCurrency) return CURRENCY_MINOR_UNIT_EXPONENTS[supportedCurrency];
    try {
        return (
            new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
                .maximumFractionDigits ?? 2
        );
    } catch {
        return 2;
    }
}

function currencyMinorUnitFactor(currency: string): number {
    return 10 ** currencyMinorUnitDigits(currency);
}

/** Currency format options whose fraction digits follow the backend minor-unit policy. */
export function currencyFormatOptions(currency: string): Intl.NumberFormatOptions {
    const digits = currencyMinorUnitDigits(currency);
    return {
        style: "currency",
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    };
}

/** Price formatters by locale and currency: building one is far dearer than formatting with it. */
const priceFormatters = new Map<string, Intl.NumberFormat>();

function priceFormatter(locale: string, currency: string): Intl.NumberFormat {
    const key = `${locale}|${currency}`;
    let formatter = priceFormatters.get(key);
    if (!formatter) {
        formatter = new Intl.NumberFormat(locale, currencyFormatOptions(currency));
        priceFormatters.set(key, formatter);
    }
    return formatter;
}

export function formatPrice(data: Price, locale?: string): string {
    const formatted = priceFormatter(locale ?? navigator.language, data.currency).format(
        toMajorCurrencyAmount(data.amount, data.currency),
    );

    return replaceCurrencyCodeWithSymbol(formatted, data.currency);
}

/** A price range with its lower and upper bound in minor units of one currency. */
export type PriceRange = {
    readonly min: number;
    readonly max: number;
    readonly currency: string;
};

/** Both bounds in the locale's currency format, joined by a spaced en dash: `€1,000.00 – €1,500.00`. */
export function formatPriceRange(data: PriceRange, locale?: string): string {
    const min = formatPrice({ amount: data.min, currency: data.currency }, locale);
    const max = formatPrice({ amount: data.max, currency: data.currency }, locale);
    return `${min} – ${max}`;
}

export function replaceCurrencyCodeWithSymbol(formatted: string, currency: string): string {
    const supportedCurrency = toSupportedCurrency(currency);
    return supportedCurrency
        ? formatted.replace(supportedCurrency, CURRENCY_SYMBOLS[supportedCurrency])
        : formatted;
}
