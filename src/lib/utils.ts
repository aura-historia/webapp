import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { replaceCurrencyCodeWithSymbol } from "@/data/internal/price/Price.ts";

/** Design-system type styles from `src/styles.css`, so `text-tag` is not mistaken for a colour. */
const TYPE_STYLES = [
    "display-hero",
    "display-section",
    "display-figure",
    "display-rail",
    "title-lg",
    "title-md",
    "title-sm",
    "stat",
    "question",
    "object-title",
    "object-title-sm",
    "wordmark",
    "lead",
    "body-lg",
    "field",
    "body",
    "body-sm",
    "meta",
    "button",
    "price",
    "eyebrow",
    "kicker",
    "label",
    "legend",
    "tag",
];

/**
 * Design-system radii and shadows from `src/styles.css`. Without them `cn("rounded-none",
 * "rounded-card")` keeps both classes and the stylesheet order decides, so overrides can lose.
 */
const RADII = ["thumb", "field", "panel", "figure", "card", "pill"];
const SHADOWS = ["search", "menu", "selected", "ring", "field"];

const twMerge = extendTailwindMerge<"text-box">({
    extend: {
        classGroups: {
            "font-size": [{ text: TYPE_STYLES }],
            rounded: [{ rounded: RADII }],
            shadow: [{ shadow: SHADOWS }],
            // Its own group, or `text-box-cap` reads as a text colour and a later `text-*` drops it.
            "text-box": ["text-box-cap"],
        },
    },
});

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function formatDateTime(date: Date, locale?: string, timeZone?: string): string {
    return new Intl.DateTimeFormat(locale ?? navigator.language, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone,
    }).format(date);
}

export function formatDate(date: Date, locale?: string, timeZone?: string): string {
    return new Intl.DateTimeFormat(locale ?? navigator.language, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone,
    }).format(date);
}

export function formatTime(date: Date, locale?: string, timeZone?: string): string {
    return new Intl.DateTimeFormat(locale ?? navigator.language, {
        hour: "2-digit",
        minute: "2-digit",
        timeZone,
    }).format(date);
}

export function formatTimeWithSeconds(date: Date, locale?: string, timeZone?: string): string {
    return new Intl.DateTimeFormat(locale ?? navigator.language, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        timeZone,
    }).format(date);
}

export function formatCompactCurrency(value: number, currency: string, locale: string): string {
    const formatted = new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        notation: "compact",
        compactDisplay: "short",
        maximumFractionDigits: 1,
    }).format(value);

    return replaceCurrencyCodeWithSymbol(formatted, currency);
}

/** A count or figure in the reader's language: "1,204", "1.204". */
export function formatNumber(value: number, locale: string): string {
    return new Intl.NumberFormat(locale).format(value);
}

export function formatShortDate(date: Date, locale?: string, timeZone?: string): string {
    return new Intl.DateTimeFormat(locale ?? navigator.language, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone,
    }).format(date);
}

/** The list with `value` added at the end, as when its checkbox is ticked. */
export function withValue(values: readonly string[] | undefined, value: string): string[] {
    return [...(values ?? []), value];
}

/** The list without `value`, as when its checkbox is cleared. */
export function withoutValue(values: readonly string[] | undefined, value: string): string[] {
    return (values ?? []).filter((item) => item !== value);
}
