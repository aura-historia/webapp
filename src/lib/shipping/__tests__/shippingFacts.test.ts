import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    ListingShippingArea,
    ListingShippingDetail,
    ListingShippingSummary,
    PersonalizedShippingDetail,
    PersonalizedShippingSummary,
    ShippingOption,
} from "@/data/internal/shipping/ListingShipping.ts";
import {
    availableOptions,
    cardDeliveryFact,
    collectionEligibility,
    destinationName,
    eligibilityTone,
    summaryCollectionText,
    summaryDeliveryRow,
} from "@/lib/shipping/shippingFacts.ts";
import type { ShippingText } from "@/lib/shipping/shippingText.ts";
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

const country = (code: string): ListingShippingArea => ({
    kind: "COUNTRY",
    code: code as CountryCode,
    referenceRelease: release,
});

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
        expect(cardDeliveryFact({ eligibility: "NOT_OFFERED" }, personal, text)).toMatchObject({
            kind: "none",
            text: "Keine Lieferung",
        });
        expect(
            cardDeliveryFact(
                { eligibility: "NOT_OFFERED", collection: { eligibility: "OFFERED" } },
                personal,
                text,
            ),
        ).toMatchObject({ kind: "collection", text: "Nur Abholung" });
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
        ).toMatchObject({
            kind: "delivery",
            text: "Liefert zu Ihnen",
            price: "45,00 € pro Objekt",
        });
        expect(
            plain(
                cardDeliveryFact(
                    { eligibility: "OFFERED" },
                    { eligibility: "SUBJECT_TO_CONFIRMATION", pricePreview: preview },
                    text,
                ),
            ),
        ).toMatchObject({
            kind: "delivery",
            text: "Lieferung zu Ihnen auf Anfrage",
            price: "45,00 € pro Objekt",
        });
    });

    it("never yields a price without a preview", () => {
        const fact = cardDeliveryFact(undefined, { eligibility: "OFFERED" }, text);
        expect(fact).toMatchObject({
            kind: "delivery",
            text: "Liefert zu Ihnen",
            price: undefined,
        });
        expect(fact?.price).toBeUndefined();
        expect(
            cardDeliveryFact(undefined, { eligibility: "SUBJECT_TO_CONFIRMATION" }, text)?.price,
        ).toBeUndefined();
    });

    it("says a personal NOT_OFFERED, with collection when it is offered", () => {
        expect(cardDeliveryFact(undefined, { eligibility: "NOT_OFFERED" }, text)).toMatchObject({
            kind: "none",
            text: "Keine Lieferung zu Ihnen",
        });
        expect(
            cardDeliveryFact(
                undefined,
                { eligibility: "NOT_OFFERED", collection: { eligibility: "OFFERED" } },
                text,
            ),
        ).toMatchObject({
            kind: "collection",
            text: "Keine Lieferung zu Ihnen · Abholung möglich",
        });
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                { eligibility: "NOT_OFFERED" },
                text,
            ),
        ).toMatchObject({
            kind: "collection",
            text: "Keine Lieferung zu Ihnen · Abholung möglich",
        });
    });

    it("prefers the personal collection outcome over the public one", () => {
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                { eligibility: "NOT_OFFERED", collection: { eligibility: "NOT_OFFERED" } },
                text,
            ),
        ).toMatchObject({ kind: "none", text: "Keine Lieferung zu Ihnen" });
    });

    it("never calls an undetermined personal outcome unclear (#1505)", () => {
        expect(
            cardDeliveryFact(undefined, { explanations: [{ code: "INCOMPLETE_COVERAGE" }] }, text),
        ).toBeUndefined();
        expect(
            cardDeliveryFact(
                undefined,
                { requiredInputs: ["POSTAL_CODE"], explanations: [{ code: "UNRESOLVED_TERMS" }] },
                text,
            ),
        ).toBeUndefined();
    });

    it("falls back to public facts and pick-up when the personal outcome is undetermined", () => {
        expect(
            cardDeliveryFact({ eligibility: "OFFERED" }, { requiredInputs: ["POSTAL_CODE"] }, text),
        ).toMatchObject({ kind: "delivery", text: "Lieferung angeboten" });
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                { explanations: [{ code: "INCOMPLETE_COVERAGE" }] },
                text,
            ),
        ).toMatchObject({ kind: "collection", text: "Abholung möglich" });
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                {
                    requiredInputs: ["DESTINATION_COUNTRY"],
                    collection: { eligibility: "SUBJECT_TO_CONFIRMATION" },
                },
                text,
            ),
        ).toMatchObject({ kind: "collection", text: "Abholung auf Anfrage" });
    });

    it("falls back to public facts when the personal outcome says nothing", () => {
        const empty: PersonalizedShippingSummary = {};
        expect(cardDeliveryFact({ eligibility: "OFFERED" }, empty, text)).toMatchObject({
            kind: "delivery",
            text: "Lieferung angeboten",
        });
        expect(
            cardDeliveryFact({ eligibility: "SUBJECT_TO_CONFIRMATION" }, undefined, text),
        ).toMatchObject({ kind: "delivery", text: "Lieferung auf Anfrage" });
        expect(
            cardDeliveryFact({ collection: { eligibility: "OFFERED" } }, undefined, text),
        ).toMatchObject({ kind: "collection", text: "Abholung möglich" });
    });

    it("keeps the viewer's undetermined collection over a public OFFERED one", () => {
        const undeterminedCollection = { requiredInputs: ["POSTAL_CODE" as const] };
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                { eligibility: "NOT_OFFERED", collection: undeterminedCollection },
                text,
            ),
        ).toMatchObject({ kind: "none", text: "Keine Lieferung zu Ihnen" });
        expect(
            cardDeliveryFact(
                { eligibility: "NOT_OFFERED", collection: { eligibility: "OFFERED" } },
                { collection: undeterminedCollection },
                text,
            ),
        ).toMatchObject({ kind: "none", text: "Keine Lieferung" });
        expect(
            cardDeliveryFact(
                { collection: { eligibility: "OFFERED" } },
                { collection: undeterminedCollection },
                text,
            ),
        ).toBeUndefined();
        // An empty personal collection outcome is still the viewer's: it settles nothing.
        expect(
            cardDeliveryFact({ collection: { eligibility: "OFFERED" } }, { collection: {} }, text),
        ).toBeUndefined();
    });

    it("words a collection on request", () => {
        const onRequest = { eligibility: "SUBJECT_TO_CONFIRMATION" as const };
        expect(cardDeliveryFact({ collection: onRequest }, undefined, text)).toMatchObject({
            kind: "collection",
            text: "Abholung auf Anfrage",
        });
        expect(
            cardDeliveryFact(
                undefined,
                { eligibility: "NOT_OFFERED", collection: onRequest },
                text,
            ),
        ).toMatchObject({
            kind: "collection",
            text: "Keine Lieferung zu Ihnen · Abholung auf Anfrage",
        });
        expect(
            cardDeliveryFact(
                { eligibility: "NOT_OFFERED", collection: onRequest },
                undefined,
                text,
            ),
        ).toMatchObject({ kind: "collection", text: "Keine Lieferung · Abholung auf Anfrage" });
        expect(
            cardDeliveryFact(
                { eligibility: "NOT_OFFERED", collection: { eligibility: "OFFERED" } },
                { collection: onRequest },
                text,
            ),
        ).toMatchObject({ kind: "collection", text: "Keine Lieferung · Abholung auf Anfrage" });
    });

    it("gives the card short wording beside the icon, the full wording staying in text", () => {
        const short = (
            publicShipping: Parameters<typeof cardDeliveryFact>[0],
            personal: Parameters<typeof cardDeliveryFact>[1],
        ) => plain(cardDeliveryFact(publicShipping, personal, text)?.short ?? "");
        expect(short(undefined, { eligibility: "OFFERED", pricePreview: preview })).toBe(
            "Versand 45,00 €",
        );
        expect(
            short(undefined, {
                eligibility: "OFFERED",
                pricePreview: { ...preview, price: { kind: "FREE" } },
            }),
        ).toBe("Kostenloser Versand");
        expect(short(undefined, { eligibility: "OFFERED" })).toBe("Liefert zu Ihnen");
        expect(short(undefined, { eligibility: "SUBJECT_TO_CONFIRMATION" })).toBe("Auf Anfrage");
        expect(
            short(undefined, {
                eligibility: "SUBJECT_TO_CONFIRMATION",
                pricePreview: {
                    ...preview,
                    price: { kind: "FROM", amount: { amountMinor: 24000, currency: "EUR" } },
                },
            }),
        ).toBe("Auf Anfrage ab 240,00 €");
        expect(
            short(undefined, { eligibility: "SUBJECT_TO_CONFIRMATION", pricePreview: preview }),
        ).toBe("Auf Anfrage 45,00 €");
        expect(short({ eligibility: "SUBJECT_TO_CONFIRMATION" }, undefined)).toBe("Auf Anfrage");
        expect(short({ eligibility: "NOT_OFFERED" }, undefined)).toBe("Keine Lieferung");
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
        ).toEqual({ eligibility: undefined, text: "Siehe Seite des Anbieters" });
        expect(summaryDeliveryRow(undefined, undefined, text)).toEqual({
            eligibility: undefined,
            text: "Nicht angegeben",
        });
    });

    describe("public undetermined outcome", () => {
        const zone = (area: ListingShippingArea) => ({ areas: [area], services: [] });
        const coverageDetail = (...areas: ListingShippingArea[]): ListingShippingDetail => ({
            terms: {
                shipping: {
                    kind: "COVERAGE",
                    coverage: {
                        referenceRelease: release,
                        completeness: "PARTIAL",
                        zones: areas.map(zone),
                    },
                },
            },
        });
        const row = (detail: ListingShippingDetail | undefined) =>
            summaryDeliveryRow(detail, undefined, text);

        it.each([
            "DESTINATION",
            "DESTINATION_COUNTRY",
            "DESTINATION_SUBDIVISION",
            "POSTAL_CODE",
        ] as const)("depends on the destination when %s is required", (input) => {
            expect(row({ requiredInputs: [input, "QUANTITY"] })).toEqual({
                eligibility: undefined,
                text: "Hängt vom Zielort ab",
            });
        });

        it("depends on the order when a qualifying amount is required", () => {
            // Only an explanation says so; the amount is never a required input.
            expect(
                row({
                    ...coverageDetail(country("DE")),
                    explanations: [{ code: "QUALIFYING_AMOUNT_REQUIRED", scope: "SELLER_ORDER" }],
                }).text,
            ).toBe("Hängt von der Bestellung ab");
        });

        it.each(["INCOMPLETE_COVERAGE", "SHIPPING_UNDETERMINED"] as const)(
            "calls delivery unclear when %s leaves it open without shown terms",
            (code) => {
                expect(row({ explanations: [{ code }] }).text).toBe("Unklar");
            },
        );

        it("calls delivery unclear when the coverage lists no zones", () => {
            expect(row(coverageDetail()).text).toBe("Unklar");
        });

        it("lets a destination input win over unreadable terms", () => {
            expect(
                row({
                    requiredInputs: ["POSTAL_CODE"],
                    terms: { shipping: { kind: "UNSUPPORTED" } },
                }).text,
            ).toBe("Hängt vom Zielort ab");
        });

        it("points to the provider for unsupported or unresolved terms", () => {
            expect(row({ terms: { shipping: { kind: "UNSUPPORTED" } } }).text).toBe(
                "Siehe Seite des Anbieters",
            );
            expect(
                row({ requiredInputs: ["QUANTITY"], explanations: [{ code: "UNRESOLVED_TERMS" }] })
                    .text,
            ).toBe("Siehe Seite des Anbieters");
        });

        it("depends on the order for other required inputs", () => {
            expect(row({ requiredInputs: ["QUANTITY"] })).toEqual({
                eligibility: undefined,
                text: "Hängt von der Bestellung ab",
            });
            expect(row({ requiredInputs: ["SELLER_ORDERS"], ...coverageDetail() }).text).toBe(
                "Hängt von der Bestellung ab",
            );
        });

        it("is unclear for coverage that reaches anywhere, else depends on the destination", () => {
            expect(row(coverageDetail(country("DE"), { kind: "ANYWHERE" })).text).toBe("Unklar");
            expect(row(coverageDetail(country("DE"))).text).toBe("Hängt vom Zielort ab");
        });

        it("is not stated otherwise", () => {
            expect(row({}).text).toBe("Nicht angegeben");
            expect(row({ explanations: [{ code: "NOT_ASSERTED" }] }).text).toBe("Nicht angegeben");
            expect(
                row({
                    terms: { collection: { dependency: "INDEPENDENT", eligibility: "OFFERED" } },
                }).text,
            ).toBe("Nicht angegeben");
        });
    });

    it("never counts or prices a refused option", () => {
        expect(
            plain(
                summaryDeliveryRow(
                    undefined,
                    personalDetail({
                        eligibility: "OFFERED",
                        options: [
                            option("PARCEL", 2500),
                            { ...option("FREIGHT", 9000), eligibility: "NOT_OFFERED" },
                        ],
                    }),
                    text,
                ),
            ),
        ).toEqual({
            eligibility: "OFFERED",
            text: "Möglich: Frankreich",
            price: "25,00 € pro Sendung",
        });
        expect(
            summaryDeliveryRow(
                undefined,
                personalDetail({
                    eligibility: "OFFERED",
                    options: [
                        option("PARCEL", 2500),
                        option("COURIER", 5000),
                        { ...option("FREIGHT", 9000), eligibility: "NOT_OFFERED" },
                    ],
                }),
                text,
            ).price,
        ).toBe("2 Versandarten");
        expect(
            summaryDeliveryRow(
                undefined,
                personalDetail({
                    eligibility: "SUBJECT_TO_CONFIRMATION",
                    options: [{ ...option("FREIGHT", 9000), eligibility: "NOT_OFFERED" }],
                }),
                text,
            ).price,
        ).toBeUndefined();
    });
});

describe("availableOptions", () => {
    it("keeps offered, on-request and undetermined options, never refused ones", () => {
        const refused: ShippingOption = { ...option("FREIGHT", 9000), eligibility: "NOT_OFFERED" };
        const onRequest: ShippingOption = {
            service: "COURIER",
            eligibility: "SUBJECT_TO_CONFIRMATION",
        };
        const undetermined: ShippingOption = { service: "POST", requiredInputs: ["QUANTITY"] };
        expect(
            availableOptions([option("PARCEL", 2500), refused, onRequest, undetermined]),
        ).toEqual([option("PARCEL", 2500), onRequest, undetermined]);
        expect(availableOptions(undefined)).toEqual([]);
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

    it("keeps the viewer's undetermined outcome instead of the public terms", () => {
        const detail: ListingShippingDetail = {
            terms: { collection: { dependency: "INDEPENDENT", eligibility: "OFFERED" } },
        };
        expect(
            collectionEligibility(
                detail,
                personalDetail({ collection: { requiredInputs: ["POSTAL_CODE"] } }),
            ),
        ).toBeUndefined();
    });
});

describe("summaryCollectionText", () => {
    it("calls published terms without an eligibility unclear, not unstated", () => {
        expect(
            summaryCollectionText(
                { dependency: "SHIPPING", arrangement: { kind: "BY_APPOINTMENT" } },
                undefined,
                text,
            ),
        ).toBe("Unklar");
        expect(summaryCollectionText(undefined, undefined, text)).toBe("Nicht angegeben");
    });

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

    it("calls an undetermined collection unclear, but keeps a decided one", () => {
        expect(summaryCollectionText(undefined, undefined, text, true)).toBe("Unklar");
        expect(summaryCollectionText(undefined, "NOT_OFFERED", text, true)).toBe("Nicht angeboten");
    });
});

describe("a gallery's listing seen by a viewer with a search location", () => {
    // The gallery advertises white-glove delivery at EUR 80 and freight for its cabinets; for
    // the viewer's destination the backend assessed white glove at EUR 95 and refused freight,
    // because the listing's cabinet class is prohibited there. Collection is offered to everyone.
    const publicTerms: ListingShippingDetail = {
        terms: {
            shipping: {
                kind: "COVERAGE",
                coverage: {
                    referenceRelease: release,
                    completeness: "PARTIAL",
                    zones: [
                        {
                            areas: [{ kind: "ANYWHERE" }],
                            services: [
                                {
                                    code: "WHITE_GLOVE",
                                    eligibility: "OFFERED",
                                    rate: {
                                        price: {
                                            kind: "FIXED",
                                            amount: { amountMinor: 8000, currency: "EUR" },
                                        },
                                        basis: "PER_ITEM",
                                    },
                                },
                                {
                                    code: "FREIGHT",
                                    eligibility: "NOT_OFFERED",
                                    applicability: { class: "cabinet" },
                                },
                            ],
                        },
                    ],
                },
            },
            collection: { dependency: "INDEPENDENT", eligibility: "OFFERED" },
        },
    };
    const publicSummary: ListingShippingSummary = { collection: { eligibility: "OFFERED" } };
    const viewerRate = {
        price: { kind: "FIXED" as const, amount: { amountMinor: 9500, currency: "EUR" as const } },
        basis: "PER_ITEM" as const,
    };
    const personal = personalDetail({
        eligibility: "OFFERED",
        collection: { eligibility: "OFFERED" },
        options: [
            { service: "WHITE_GLOVE", eligibility: "OFFERED", rate: viewerRate },
            { service: "FREIGHT", eligibility: "NOT_OFFERED", requiredInputs: ["VARIANT"] },
        ],
    });
    const personalSummary: PersonalizedShippingSummary = {
        eligibility: "OFFERED",
        collection: { eligibility: "OFFERED" },
        pricePreview: { service: "WHITE_GLOVE", basis: "PER_ITEM", price: viewerRate.price },
    };

    it("shows the viewer's rate on the card, not the advertised one", () => {
        expect(plain(cardDeliveryFact(publicSummary, personalSummary, text))).toMatchObject({
            kind: "delivery",
            text: "Liefert zu Ihnen",
            price: "95,00 € pro Objekt",
        });
    });

    it("prices the one service that delivers and never counts the refused one", () => {
        expect(plain(summaryDeliveryRow(publicTerms, personal, text))).toEqual({
            eligibility: "OFFERED",
            text: "Möglich: Frankreich",
            price: "95,00 € pro Objekt",
        });
    });

    it("still offers collection", () => {
        const eligibility = collectionEligibility(publicTerms, personal);
        expect(eligibility).toBe("OFFERED");
        expect(summaryCollectionText(publicTerms.terms?.collection, eligibility, text, false)).toBe(
            "Angeboten",
        );
    });
});
