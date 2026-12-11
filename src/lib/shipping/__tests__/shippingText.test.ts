import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    ListingShippingArea,
    ShippingDuration,
    ShippingPrice,
} from "@/data/internal/shipping/ListingShipping.ts";
import type { ShippingMoney } from "@/data/internal/shipping/ShippingValues.ts";
import {
    formatArea,
    formatAreas,
    formatComponents,
    formatConditions,
    formatDuration,
    formatLeadTimes,
    formatOutcomeReasons,
    formatPriceWithBasis,
    formatRate,
    formatServiceName,
    formatShippingPrice,
    type ShippingText,
} from "@/lib/shipping/shippingText.ts";
import testI18n from "@/i18n/i18nForTests";

const text: ShippingText = {
    t: testI18n.getFixedT("de"),
    language: "de",
    subdivisionName: (code) => `Region ${code}`,
};

/** Normalizes the narrow no-break spaces `Intl` puts between amount and symbol. */
function plain(value: string | undefined): string | undefined {
    return value?.replace(/[  ]/g, " ");
}

const eur = (amountMinor: number): ShippingMoney => ({ amountMinor, currency: "EUR" });
const release = "iso-codes-4.20.1" as never;

describe("formatShippingPrice", () => {
    it.each<[ShippingPrice, string]>([
        [{ kind: "FREE" }, "Kostenlos"],
        [{ kind: "FIXED", amount: eur(12900) }, "129,00 €"],
        [{ kind: "FROM", amount: eur(4500) }, "Ab 45,00 €"],
        [{ kind: "ESTIMATED_RANGE", minimum: eur(5000), maximum: eur(9000) }, "50,00 € – 90,00 €"],
        [{ kind: "ESTIMATED_RANGE", minimum: eur(5000), maximum: eur(5000) }, "50,00 €"],
        [{ kind: "EXTERNALLY_CALCULATED" }, "Berechnet der Anbieter"],
        [{ kind: "ON_REQUEST", currency: "EUR" }, "Preis auf Anfrage"],
    ])("words a %o price", (price, expected) => {
        expect(plain(formatShippingPrice(price, text))).toBe(expected);
    });
});

describe("formatPriceWithBasis", () => {
    it("adds the basis to an amount and to a free price", () => {
        expect(
            plain(formatPriceWithBasis({ kind: "FIXED", amount: eur(12900) }, "PER_ITEM", text)),
        ).toBe("129,00 € pro Objekt");
        expect(formatPriceWithBasis({ kind: "FREE" }, "PER_SHIPMENT", text)).toBe(
            "Kostenlos pro Sendung",
        );
    });

    it("leaves amount-less prices and a missing basis unchanged", () => {
        expect(formatPriceWithBasis({ kind: "ON_REQUEST" }, "PER_ITEM", text)).toBe(
            "Preis auf Anfrage",
        );
        expect(formatPriceWithBasis({ kind: "EXTERNALLY_CALCULATED" }, "PER_LOT", text)).toBe(
            "Berechnet der Anbieter",
        );
        expect(
            plain(formatPriceWithBasis({ kind: "FIXED", amount: eur(1000) }, undefined, text)),
        ).toBe("10,00 €");
    });
});

describe("formatRate", () => {
    it("shows no source price that reads the same as the display price", () => {
        const rate = formatRate(
            {
                price: { kind: "FIXED", amount: eur(2000) },
                displayPrice: { kind: "FIXED", amount: eur(2000) },
                basis: "PER_ITEM",
            },
            text,
        );
        expect(plain(rate.price)).toBe("20,00 € pro Objekt");
        expect(rate.source).toBeUndefined();
    });

    it("shows the source price alone without a display price", () => {
        const rate = formatRate(
            { price: { kind: "FIXED", amount: eur(2000) }, basis: "PER_ITEM" },
            text,
        );
        expect(plain(rate.price)).toBe("20,00 € pro Objekt");
        expect(rate.source).toBeUndefined();
    });

    it("shows the backend's display price with the advertised price as the source", () => {
        const rate = formatRate(
            {
                price: { kind: "FIXED", amount: { amountMinor: 2000, currency: "GBP" } },
                displayPrice: { kind: "FIXED", amount: eur(2350) },
                basis: "PER_SHIPMENT",
            },
            text,
        );
        expect(plain(rate.price)).toBe("23,50 € pro Sendung");
        expect(plain(rate.source)).toBe("20,00 £ pro Sendung");
    });
});

describe("formatServiceName", () => {
    it("turns codes into words", () => {
        expect(formatServiceName("PARCEL")).toBe("Parcel");
        expect(formatServiceName("white_glove")).toBe("White glove");
        expect(formatServiceName("art-courier")).toBe("Art courier");
        expect(formatServiceName("__")).toBe("__");
    });
});

describe("formatComponents", () => {
    it("lists included and excluded components", () => {
        expect(
            formatComponents(
                { TRANSPORT: "INCLUDED", PACKING: "INCLUDED", IMPORT_DUTY: "EXCLUDED" },
                text,
            ),
        ).toBe("Inklusive Transport und Verpackung · Exklusive Einfuhrzoll");
    });

    it("is empty without components", () => {
        expect(formatComponents(undefined, text)).toBeUndefined();
        expect(formatComponents({}, text)).toBeUndefined();
    });
});

describe("formatDuration", () => {
    const days = (overrides: Partial<ShippingDuration>): ShippingDuration => ({
        minimum: 3,
        maximum: 5,
        unit: "DAYS",
        ...overrides,
    });

    it("words a single value with its plural", () => {
        expect(formatDuration(days({ minimum: 1, maximum: 1 }), text)).toBe("1 Tag");
        expect(formatDuration(days({ minimum: 2, maximum: 2, unit: "WEEKS" }), text)).toBe(
            "2 Wochen",
        );
    });

    it("words a range", () => {
        expect(formatDuration(days({}), text)).toBe("3–5 Tage");
        expect(formatDuration(days({ minimum: 12, maximum: 48, unit: "HOURS" }), text)).toBe(
            "12–48 Stunden",
        );
    });

    it("names working days and keeps calendar days plain", () => {
        expect(formatDuration(days({ basis: "BUSINESS" }), text)).toBe("3–5 Werktage");
        expect(formatDuration(days({ basis: "CALENDAR" }), text)).toBe("3–5 Tage");
    });

    it("adds the trigger", () => {
        expect(formatDuration(days({ basis: "BUSINESS", trigger: "PAYMENT" }), text)).toBe(
            "3–5 Werktage nach Zahlungseingang",
        );
    });
});

describe("formatLeadTimes", () => {
    it("names and joins handling, transit and total", () => {
        expect(
            formatLeadTimes(
                {
                    handling: { minimum: 2, maximum: 2, unit: "DAYS", basis: "BUSINESS" },
                    transit: { minimum: 1, maximum: 3, unit: "DAYS" },
                    total: { minimum: 1, maximum: 2, unit: "WEEKS" },
                },
                text,
            ),
        ).toBe("Bearbeitungszeit: 2 Werktage · Laufzeit: 1–3 Tage · Gesamtdauer: 1–2 Wochen");
    });

    it("is empty when nothing is asserted", () => {
        expect(formatLeadTimes(undefined, text)).toBeUndefined();
        expect(formatLeadTimes({}, text)).toBeUndefined();
    });
});

describe("formatConditions", () => {
    it("words every asserted condition, unreadable ones included", () => {
        expect(
            formatConditions(
                {
                    threshold: { minimum: eur(50000), scope: "SELLER_ORDER" },
                    quantity: { minimum: 1, maximum: 3 },
                    variants: ["red"],
                    hasUnsupportedConditions: true,
                },
                text,
            ).map(plain),
        ).toEqual([
            "Bestellwert über 500,00 € pro Bestellung",
            "für 1–3 Objekte",
            "nur für einige Varianten",
            "mit einer Bedingung, die wir noch nicht anzeigen können",
        ]);
    });

    it("words an exact quantity with its plural, and a range otherwise", () => {
        expect(formatConditions({ quantity: { minimum: 1, maximum: 1 } }, text)).toEqual([
            "für genau 1 Objekt",
        ]);
        expect(formatConditions({ quantity: { minimum: 3, maximum: 3 } }, text)).toEqual([
            "für genau 3 Objekte",
        ]);
        expect(formatConditions({ quantity: { minimum: 2, maximum: 5 } }, text)).toEqual([
            "für 2–5 Objekte",
        ]);
    });

    it("treats a class as a restriction and is empty without conditions", () => {
        expect(formatConditions({ class: "bulky" }, text)).toEqual(["nur für einige Varianten"]);
        expect(formatConditions({ variants: [] }, text)).toEqual([]);
        expect(formatConditions(undefined, text)).toEqual([]);
    });
});

describe("formatArea", () => {
    const country = (code: string): CountryCode => code as CountryCode;

    it.each<[ListingShippingArea, string]>([
        [{ kind: "ANYWHERE" }, "Überallhin"],
        [{ kind: "DOMESTIC" }, "Im Land des Anbieters"],
        [{ kind: "COUNTRY", code: country("FR"), referenceRelease: release }, "Frankreich"],
        [
            { kind: "SUBDIVISION", code: "DE-SN" as never, referenceRelease: release },
            "Region DE-SN",
        ],
        [
            {
                kind: "POSTAL",
                version: "POSTAL_RULE_V1",
                country: country("DE"),
                referenceRelease: release,
                form: { kind: "EXACT", code: "01067" },
            },
            "Deutschland, PLZ 01067",
        ],
        [
            {
                kind: "POSTAL",
                version: "POSTAL_RULE_V1",
                country: country("DE"),
                referenceRelease: release,
                form: { kind: "GERMAN_PREFIX", prefix: "01" },
            },
            "Deutschland, PLZ beginnend mit 01",
        ],
        [
            {
                kind: "POSTAL",
                version: "POSTAL_RULE_V1",
                country: country("DE"),
                referenceRelease: release,
                form: { kind: "GERMAN_RANGE", first: "01000", last: "09999" },
            },
            "Deutschland, PLZ 01000–09999",
        ],
        [
            { kind: "UNRESOLVED", assertion: "EU mainland" },
            "Ein Gebiet, das wir noch nicht anzeigen können",
        ],
        [{ kind: "UNSUPPORTED" }, "Ein Gebiet, das wir noch nicht anzeigen können"],
    ])("names %o", (area, expected) => {
        expect(formatArea(area, text)).toBe(expected);
    });

    it("joins several areas as a list", () => {
        expect(
            formatAreas(
                [
                    { kind: "COUNTRY", code: country("AT"), referenceRelease: release },
                    { kind: "COUNTRY", code: country("CH"), referenceRelease: release },
                    { kind: "DOMESTIC" },
                ],
                text,
            ),
        ).toBe("Österreich, Schweiz und Im Land des Anbieters");
    });
});

describe("formatOutcomeReasons", () => {
    it("lists required inputs first, then explanations", () => {
        expect(
            formatOutcomeReasons(
                {
                    requiredInputs: ["POSTAL_CODE", "QUANTITY"],
                    explanations: [
                        { code: "INCOMPLETE_COVERAGE" },
                        { code: "QUALIFYING_AMOUNT_REQUIRED", scope: "SHIPMENT" },
                    ],
                },
                text,
            ),
        ).toEqual([
            "Hängt von der Postleitzahl ab, die Ihr Suchstandort nicht angibt.",
            "Hängt von der bestellten Menge ab.",
            "Der Anbieter nennt Liefergebiete, Ihr Suchstandort ist aber weder darunter noch ausgeschlossen.",
            "Hängt vom Bestellwert pro Sendung ab, den wir beim Stöbern nicht kennen.",
        ]);
    });

    it("is empty for a determined outcome", () => {
        expect(formatOutcomeReasons({ eligibility: "OFFERED" }, text)).toEqual([]);
    });
});
