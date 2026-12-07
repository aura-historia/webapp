import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    ListingShippingDetail,
    ListingShippingSummary,
    PersonalizedShippingDetail,
    PersonalizedShippingSummary,
    ShippingOption,
} from "@/data/internal/shipping/ListingShipping.ts";
import {
    cardDeliveryFact,
    collectionEligibility,
    destinationName,
    eligibilityTone,
    summaryCollectionText,
    summaryDeliveryRow,
} from "@/features/product/shipping/lib/shippingFacts.ts";
import type { ShippingText } from "@/features/product/shipping/lib/shippingText.ts";
import testI18n from "@/i18n/i18nForTests";

const text: ShippingText = {
    t: testI18n.getFixedT("de"),
    language: "de",
    subdivisionName: (code) => code,
};

function plain<T>(value: T): T {
    return JSON.parse(JSON.stringify(value).replace(/[  ]/g, " "));
}

const release = "iso-codes-4.20.1" as never;
const preview = {
    service: "PARCEL",
    basis: "PER_ITEM" as const,
    price: { kind: "FIXED" as const, amount: { amountMinor: 4500, currency: "EUR" as const } },
};

function personalDetail(
    overrides: Partial<PersonalizedShippingDetail>,
): PersonalizedShippingDetail {
    return {
        destination: { referenceRelease: release, country: "FR" as CountryCode },
        ...overrides,
    };
}

function option(service: string, amountMinor: number): ShippingOption {
    return {
        service,
        eligibility: "OFFERED",
        rate: {
            price: { kind: "FIXED", amount: { amountMinor, currency: "EUR" } },
            basis: "PER_SHIPMENT",
        },
    };
}

describe("cardDeliveryFact", () => {
    it("lets a public NOT_OFFERED beat any personal assessment", () => {
        const personal: PersonalizedShippingSummary = {
            eligibility: "OFFERED",
            pricePreview: preview,
        };
        expect(cardDeliveryFact({ eligibility: "NOT_OFFERED" }, personal, text)).toEqual({
            kind: "none",
            text: "Keine Lieferung",
        });
        expect(
            cardDeliveryFact(
                { eligibility: "NOT_OFFERED", collection: { eligibility: "OFFERED" } },
                personal,
                text,
            ),
        ).toEqual({ kind: "collection", text: "Nur Abholung" });
    });

    it("shows a personal OFFERED or SUBJECT_TO_CONFIRMATION with the preview price", () => {
        expect(
            plain(
                cardDeliveryFact(
                    undefined,
                    { eligibility: "OFFERED", pricePreview: preview },
                    text,
                ),
            ),
        ).toEqual({ kind: "delivery", text: "Liefert zu Ihnen", price: "45,00 € pro Objekt" });
        expect(
            plain(
                cardDeliveryFact(
                    { eligibility: "OFFERED" },
                    { eligibility: "SUBJECT_TO_CONFIRMATION", pricePreview: preview },
                    text,
                ),
            ),
        ).toEqual({
            kind: "delivery",
            text: "Lieferung zu Ihnen auf Anfrage",
            price: "45,00 € pro Objekt",
        });
    });

    it("never yields a price without a preview", () => {
        const fact = cardDeliveryFact(undefined, { eligibility: "OFFERED" }, text);
        expect(fact).toEqual({ kind: "delivery", text: "Liefert zu Ihnen", price: undefined });
        expect(fact?.price).toBeUndefined();
        expect(
            cardDeliveryFact(undefined, { eligibility: "SUBJECT_TO_CONFIRMATION" }, text)?.price,
        ).toBeUndefined();
    });

    it("says a personal NOT_OFFERED, with collection when it is offered", () => {
        expect(cardDeliveryFact(undefined, { eligibility: "NOT_OFFERED" }, text)).toEqual({
            kind: "none",
            text: "Keine Lieferung zu Ihnen",
        });
        expect(
            cardDeliveryFact(
                undefined,
                { eligibility: "NOT_OFFERED", collection: { eligibility: "OFFERED" } },
                text,
            ),
        ).toEqual({ kind: "collection", text: "Keine Lieferung zu Ihnen · Abholung möglich" });
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                { eligibility: "NOT_OFFERED" },
                text,
            ),
        ).toEqual({ kind: "collection", text: "Keine Lieferung zu Ihnen · Abholung möglich" });
    });

    it("prefers the personal collection outcome over the public one", () => {
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                { eligibility: "NOT_OFFERED", collection: { eligibility: "NOT_OFFERED" } },
                text,
            ),
        ).toEqual({ kind: "none", text: "Keine Lieferung zu Ihnen" });
    });

    it("calls an undetermined personal outcome unclear", () => {
        expect(
            cardDeliveryFact({ eligibility: "OFFERED" }, { requiredInputs: ["POSTAL_CODE"] }, text),
        ).toEqual({ kind: "unclear", text: "Lieferung zu Ihnen unklar" });
        expect(
            cardDeliveryFact(undefined, { explanations: [{ code: "INCOMPLETE_COVERAGE" }] }, text),
        ).toEqual({ kind: "unclear", text: "Lieferung zu Ihnen unklar" });
    });

    it("falls back to public facts when the personal outcome says nothing", () => {
        const empty: PersonalizedShippingSummary = {};
        expect(cardDeliveryFact({ eligibility: "OFFERED" }, empty, text)).toEqual({
            kind: "delivery",
            text: "Lieferung angeboten",
        });
        expect(
            cardDeliveryFact({ eligibility: "SUBJECT_TO_CONFIRMATION" }, undefined, text),
        ).toEqual({ kind: "delivery", text: "Lieferung auf Anfrage" });
        expect(
            cardDeliveryFact({ collection: { eligibility: "OFFERED" } }, undefined, text),
        ).toEqual({ kind: "collection", text: "Abholung möglich" });
    });

    it("is undefined when nothing is known", () => {
        expect(cardDeliveryFact(undefined, undefined, text)).toBeUndefined();
        const publicDependsOnDestination: ListingShippingSummary = {
            requiredInputs: ["DESTINATION"],
        };
        expect(cardDeliveryFact(publicDependsOnDestination, undefined, text)).toBeUndefined();
        expect(
            cardDeliveryFact({ collection: { eligibility: "NOT_OFFERED" } }, undefined, text),
        ).toBeUndefined();
    });
});

describe("destinationName and eligibilityTone", () => {
    it("names the destination country, else the generic location", () => {
        expect(destinationName(personalDetail({}), text)).toBe("Frankreich");
        expect(
            destinationName(personalDetail({ destination: { referenceRelease: release } }), text),
        ).toBe("Ihr Suchstandort");
        expect(destinationName(undefined, text)).toBe("Ihr Suchstandort");
    });

    it("maps each eligibility to a tone", () => {
        expect(eligibilityTone("OFFERED")).toBe("ink");
        expect(eligibilityTone("SUBJECT_TO_CONFIRMATION")).toBe("brass");
        expect(eligibilityTone("NOT_OFFERED")).toBe("hollow");
        expect(eligibilityTone(undefined)).toBe("dashed");
    });
});

describe("summaryDeliveryRow", () => {
    it("says no delivery for a public NOT_OFFERED or prohibited terms, whatever the personal says", () => {
        const personal = personalDetail({ eligibility: "OFFERED" });
        expect(summaryDeliveryRow({ eligibility: "NOT_OFFERED" }, personal, text)).toEqual({
            eligibility: "NOT_OFFERED",
            text: "Keine Lieferung",
        });
        expect(
            summaryDeliveryRow({ terms: { shipping: { kind: "PROHIBITED" } } }, personal, text),
        ).toEqual({ eligibility: "NOT_OFFERED", text: "Keine Lieferung" });
    });

    it("names the destination and the single option's rate", () => {
        expect(
            plain(
                summaryDeliveryRow(
                    undefined,
                    personalDetail({ eligibility: "OFFERED", options: [option("PARCEL", 2500)] }),
                    text,
                ),
            ),
        ).toEqual({
            eligibility: "OFFERED",
            text: "Möglich: Frankreich",
            price: "25,00 € pro Sendung",
        });
    });

    it("counts several options instead of picking one", () => {
        expect(
            summaryDeliveryRow(
                undefined,
                personalDetail({
                    eligibility: "SUBJECT_TO_CONFIRMATION",
                    options: [option("PARCEL", 2500), option("FREIGHT", 9000)],
                }),
                text,
            ),
        ).toEqual({
            eligibility: "SUBJECT_TO_CONFIRMATION",
            text: "Auf Anfrage: Frankreich",
            price: "2 Versandarten",
        });
    });

    it("words personal NOT_OFFERED and undetermined outcomes without a price", () => {
        expect(
            summaryDeliveryRow(
                undefined,
                personalDetail({ eligibility: "NOT_OFFERED", options: [option("PARCEL", 2500)] }),
                text,
            ),
        ).toEqual({ eligibility: "NOT_OFFERED", text: "Nicht möglich: Frankreich" });
        expect(
            summaryDeliveryRow(
                undefined,
                personalDetail({ requiredInputs: ["POSTAL_CODE"] }),
                text,
            ),
        ).toEqual({ eligibility: undefined, text: "Unklar: Frankreich" });
    });

    it("words the public outcome without a personal assessment", () => {
        expect(summaryDeliveryRow({ eligibility: "OFFERED" }, undefined, text)).toEqual({
            eligibility: "OFFERED",
            text: "Angeboten",
        });
        expect(
            summaryDeliveryRow({ eligibility: "SUBJECT_TO_CONFIRMATION" }, undefined, text),
        ).toEqual({ eligibility: "SUBJECT_TO_CONFIRMATION", text: "Auf Anfrage" });
        const dependsOnDestination: ListingShippingDetail = { requiredInputs: ["DESTINATION"] };
        expect(summaryDeliveryRow(dependsOnDestination, undefined, text)).toEqual({
            eligibility: undefined,
            text: "Hängt vom Zielort ab",
        });
        expect(
            summaryDeliveryRow({ terms: { shipping: { kind: "UNSUPPORTED" } } }, undefined, text),
        ).toEqual({ eligibility: undefined, text: "Nicht angegeben" });
        expect(summaryDeliveryRow(undefined, undefined, text)).toEqual({
            eligibility: undefined,
            text: "Nicht angegeben",
        });
    });
});

describe("collectionEligibility", () => {
    it("prefers the personal outcome, then the public terms", () => {
        const detail: ListingShippingDetail = {
            terms: { collection: { dependency: "INDEPENDENT", eligibility: "OFFERED" } },
        };
        expect(
            collectionEligibility(
                detail,
                personalDetail({ collection: { eligibility: "NOT_OFFERED" } }),
            ),
        ).toBe("NOT_OFFERED");
        expect(collectionEligibility(detail, personalDetail({}))).toBe("OFFERED");
        expect(collectionEligibility(undefined, undefined)).toBeUndefined();
    });
});

describe("summaryCollectionText", () => {
    it("says how an offered collection is arranged", () => {
        expect(
            summaryCollectionText(
                { dependency: "INDEPENDENT", arrangement: { kind: "BY_APPOINTMENT" } },
                "OFFERED",
                text,
            ),
        ).toBe("Nach Vereinbarung");
        expect(
            summaryCollectionText(
                { dependency: "INDEPENDENT", arrangement: { kind: "CONTACT_TO_ARRANGE" } },
                "OFFERED",
                text,
            ),
        ).toBe("Termin mit dem Anbieter absprechen");
        expect(
            summaryCollectionText(
                {
                    dependency: "INDEPENDENT",
                    arrangement: {
                        kind: "WINDOW",
                        duration: {
                            minimum: 14,
                            maximum: 14,
                            unit: "DAYS",
                            trigger: "PAYMENT",
                        },
                    },
                },
                "OFFERED",
                text,
            ),
        ).toBe("Zeitfenster: 14 Tage nach Zahlungseingang");
        expect(summaryCollectionText(undefined, "OFFERED", text)).toBe("Angeboten");
    });

    it("words the other eligibilities", () => {
        expect(summaryCollectionText(undefined, "SUBJECT_TO_CONFIRMATION", text)).toBe(
            "Auf Anfrage",
        );
        expect(summaryCollectionText(undefined, "NOT_OFFERED", text)).toBe("Nicht angeboten");
        expect(summaryCollectionText(undefined, undefined, text)).toBe("Nicht angegeben");
    });
});
