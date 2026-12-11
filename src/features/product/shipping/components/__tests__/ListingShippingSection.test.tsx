import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    ListingShippingCoverage,
    ListingShippingDetail,
    PersonalizedShippingDetail,
    ShippingOption,
} from "@/data/internal/shipping/ListingShipping.ts";
import { ListingShippingSection } from "@/features/product/shipping/components/ListingShippingSection.tsx";
import { renderWithRouter } from "@/test/utils.tsx";

const release = "iso-codes-4.20.1" as never;
const country = (code: string) => ({
    kind: "COUNTRY" as const,
    code: code as CountryCode,
    referenceRelease: release,
});

function coverage(overrides: Partial<ListingShippingCoverage> = {}): ListingShippingDetail {
    return {
        terms: {
            shipping: {
                kind: "COVERAGE",
                coverage: {
                    referenceRelease: release,
                    completeness: "COMPLETE",
                    zones: [
                        {
                            areas: [country("DE")],
                            services: [
                                {
                                    code: "PARCEL",
                                    rate: {
                                        price: {
                                            kind: "FIXED",
                                            amount: { amountMinor: 1500, currency: "EUR" },
                                        },
                                        basis: "PER_ITEM",
                                    },
                                    leadTimes: {
                                        handling: { minimum: 1, maximum: 3, unit: "DAYS" },
                                    },
                                },
                                { code: "white_glove", features: ["INSURED"] },
                            ],
                        },
                        {
                            areas: [country("AT"), country("CH")],
                            services: [{ code: "FREIGHT", eligibility: "SUBJECT_TO_CONFIRMATION" }],
                        },
                    ],
                    ...overrides,
                },
            },
        },
    };
}

const assessed: PersonalizedShippingDetail = {
    destination: { referenceRelease: release, country: "AT" as CountryCode, postalCode: "1010" },
    eligibility: "OFFERED",
    attribution: { provider: "Amazon Location Service", url: "https://example.com/attribution" },
    options: [
        {
            service: "PARCEL",
            eligibility: "OFFERED",
            rate: {
                price: { kind: "FIXED", amount: { amountMinor: 2500, currency: "EUR" } },
                basis: "PER_SHIPMENT",
            },
        },
        { service: "art_courier", eligibility: "SUBJECT_TO_CONFIRMATION" },
    ],
};

function forYouBox() {
    return screen.getByText("Für Ihren Suchstandort").parentElement as HTMLElement;
}

describe("ListingShippingSection viewer states", () => {
    it("asks a signed-out viewer to sign in", async () => {
        renderWithRouter(<ListingShippingSection viewer="signedOut" />);

        const link = await screen.findByRole("link", { name: "Anmelden" });
        expect(link.getAttribute("href")).toContain("/de/login");
        expect(
            screen.getByText(/Melden Sie sich an und wählen Sie einen Suchstandort/),
        ).toBeInTheDocument();
    });

    it("asks a viewer without a search location to choose one", async () => {
        renderWithRouter(<ListingShippingSection viewer="noLocation" />);

        const link = await screen.findByRole("link", { name: "Suchstandort wählen" });
        expect(link.getAttribute("href")).toContain("/de/me/account#saved-addresses");
    });

    it("marks the check as busy without announcing it", async () => {
        renderWithRouter(<ListingShippingSection viewer="checking" />);

        const checking = await screen.findByText("Lieferung an Ihren Suchstandort wird geprüft");
        expect(checking).toHaveClass("sr-only");
        expect(checking.parentElement).toHaveAttribute("aria-busy", "true");
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    it("says the provider published no terms to check against", async () => {
        renderWithRouter(<ListingShippingSection viewer="noTerms" />);

        expect(
            await screen.findByText(
                /Der Anbieter hat für dieses Objekt keine Lieferbedingungen veröffentlicht/,
            ),
        ).toBeInTheDocument();
        expect(
            screen.queryByText(/Wir konnten die Lieferung an Ihren Suchstandort nicht prüfen/),
        ).not.toBeInTheDocument();
    });

    it("says when the assessment is unavailable", async () => {
        renderWithRouter(<ListingShippingSection viewer="unavailable" />);

        expect(
            await screen.findByRole("heading", { level: 3, name: "Für Ihren Suchstandort" }),
        ).toBeInTheDocument();

        expect(
            await screen.findByText(/Wir konnten die Lieferung an Ihren Suchstandort nicht prüfen/),
        ).toBeInTheDocument();
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    it("shows the assessment: headline, chip, options and attribution", async () => {
        renderWithRouter(
            <ListingShippingSection viewer="assessed" personal={assessed} shipping={coverage()} />,
        );

        expect(await screen.findByText("Lieferung möglich: Österreich")).toBeInTheDocument();
        expect(screen.getByText("Österreich, 1010")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Suchstandort ändern" })).toBeInTheDocument();

        const options = screen.getByRole("list", { name: "Versandarten für Ihren Suchstandort" });
        const rows = within(options).getAllByRole("listitem");
        expect(rows).toHaveLength(2);
        expect(rows[0]).toHaveTextContent("Parcel");
        expect(rows[0]).toHaveTextContent(/25,00\s€ pro Sendung/);
        expect(rows[1]).toHaveTextContent("Art courier");
        expect(rows[1]).toHaveTextContent("Bestätigt der Anbieter");
        expect(rows[1]).toHaveTextContent("Preis nicht angegeben");

        expect(within(forYouBox()).getByText(/^Abholung: /)).toHaveTextContent(
            "Abholung: Nicht angegeben",
        );
        // Collection shows once: in the assessment, not again under the terms.
        expect(screen.queryByText("Abholung", { selector: "dt" })).not.toBeInTheDocument();

        const attribution = screen.getByRole("link", { name: "Amazon Location Service" });
        expect(attribution).toHaveAttribute("href", "https://example.com/attribution");
        expect(attribution).toHaveAttribute("target", "_blank");
        expect(attribution).toHaveAttribute("rel", "noopener noreferrer");
    });

    it("lists every option of a refused assessment, refused ones unpriced, and the reasons for an undetermined one", async () => {
        const { unmount } = renderWithRouter(
            <ListingShippingSection
                viewer="assessed"
                personal={{
                    ...assessed,
                    eligibility: "NOT_OFFERED",
                    options: [
                        {
                            service: "PARCEL",
                            eligibility: "NOT_OFFERED",
                            rate: {
                                price: {
                                    kind: "FIXED",
                                    amount: { amountMinor: 2500, currency: "EUR" },
                                },
                                basis: "PER_SHIPMENT",
                            },
                        },
                    ],
                }}
            />,
        );
        expect(await screen.findByText("Keine Lieferung: Österreich")).toBeInTheDocument();
        const refused = within(
            screen.getByRole("list", { name: "Versandarten für Ihren Suchstandort" }),
        ).getAllByRole("listitem");
        expect(refused).toHaveLength(1);
        expect(refused[0]).toHaveTextContent("Parcel");
        expect(refused[0]).toHaveTextContent("Nicht angeboten");
        expect(refused[0]).not.toHaveTextContent(/25,00/);
        expect(refused[0]).not.toHaveTextContent("Preis nicht angegeben");
        unmount();

        renderWithRouter(
            <ListingShippingSection
                viewer="assessed"
                personal={{
                    destination: { referenceRelease: release },
                    requiredInputs: ["POSTAL_CODE"],
                }}
            />,
        );
        expect(await screen.findByText("Lieferung unklar: Ihr Suchstandort")).toBeInTheDocument();
        expect(
            screen.getByText("Hängt von der Postleitzahl ab, die Ihr Suchstandort nicht angibt."),
        ).toBeInTheDocument();
        expect(screen.getByText("Fragen Sie vor dem Kauf beim Anbieter nach.")).toBeInTheDocument();
        expect(
            screen.queryByRole("list", { name: "Versandarten für Ihren Suchstandort" }),
        ).not.toBeInTheDocument();
    });

    it("shows an option's charge for this listing", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="assessed"
                personal={{
                    ...assessed,
                    options: [
                        {
                            ...(assessed.options?.[0] as ShippingOption),
                            charge: {
                                kind: "FIXED",
                                amount: { amountMinor: 5000, currency: "EUR" },
                            },
                        },
                    ],
                }}
            />,
        );

        const row = within(
            await screen.findByRole("list", { name: "Versandarten für Ihren Suchstandort" }),
        ).getByRole("listitem");
        expect(row).toHaveTextContent(/Kosten für dieses Objekt: 50,00\s€/);
        expect(row).toHaveTextContent(/25,00\s€ pro Sendung/);
    });

    it("shows a converted rate with the advertised source price", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="assessed"
                personal={{
                    ...assessed,
                    options: [
                        {
                            service: "PARCEL",
                            eligibility: "OFFERED",
                            rate: {
                                price: {
                                    kind: "FIXED",
                                    amount: { amountMinor: 2000, currency: "GBP" },
                                },
                                displayPrice: {
                                    kind: "FIXED",
                                    amount: { amountMinor: 2350, currency: "EUR" },
                                },
                                basis: "PER_SHIPMENT",
                            },
                        },
                    ],
                }}
            />,
        );

        const row = within(
            await screen.findByRole("list", { name: "Versandarten für Ihren Suchstandort" }),
        ).getByRole("listitem");
        expect(within(row).getByText(/23,50\s€ pro Sendung/).tagName).toBe("STRONG");
        expect(row).toHaveTextContent(/Angegeben: 20,00\s£ pro Sendung/);
    });

    it("lists the reasons an undetermined collection gives", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="assessed"
                shipping={{
                    terms: { collection: { dependency: "INDEPENDENT", eligibility: "OFFERED" } },
                }}
                personal={{
                    ...assessed,
                    collection: { requiredInputs: ["QUANTITY"] },
                }}
            />,
        );

        await screen.findByText("Lieferung möglich: Österreich");
        expect(within(forYouBox()).getByText(/^Abholung: /)).toHaveTextContent("Abholung: Unklar");
        expect(
            within(forYouBox()).getByText("Hängt von der bestellten Menge ab."),
        ).toBeInTheDocument();
    });
});

describe("ListingShippingSection provider terms", () => {
    it("renders a table with column headers and one row per zone and service", async () => {
        renderWithRouter(<ListingShippingSection viewer="signedOut" shipping={coverage()} />);

        const table = await screen.findByRole("table", {
            name: "Liefergebiete und Preise laut Angabe",
        });
        expect(
            within(table)
                .getAllByRole("columnheader")
                .map((header) => header.textContent),
        ).toEqual(["Gebiet", "Versandart", "Zeiten", "Preis"]);

        const rows = within(table).getAllByRole("row").slice(1);
        expect(rows).toHaveLength(3);
        expect(within(rows[0]).getByRole("rowheader")).toHaveTextContent("Deutschland");
        expect(rows[0]).toHaveTextContent("Parcel");
        expect(rows[0]).toHaveTextContent("Bearbeitungszeit: 1–3 Tage");
        expect(rows[0]).toHaveTextContent(/15,00\s€ pro Objekt/);
        expect(rows[1]).toHaveTextContent("White glove");
        expect(rows[1]).toHaveTextContent("Versichert");
        expect(rows[1]).toHaveTextContent("Preis nicht angegeben");
        expect(within(rows[2]).getByRole("rowheader")).toHaveTextContent("Österreich und Schweiz");
        expect(rows[2]).toHaveTextContent("Freight");
        expect(rows[2]).toHaveTextContent("Vorbehaltlich der Bestätigung des Anbieters");
        expect(rows[2]).toHaveTextContent("Nicht angegeben");
    });

    it("shows no price for a service the provider does not offer there", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={coverage({
                    zones: [
                        {
                            areas: [country("DE")],
                            services: [
                                {
                                    code: "PARCEL",
                                    eligibility: "NOT_OFFERED",
                                    rate: {
                                        price: {
                                            kind: "FIXED",
                                            amount: { amountMinor: 1500, currency: "EUR" },
                                        },
                                        basis: "PER_ITEM",
                                    },
                                },
                            ],
                        },
                    ],
                })}
            />,
        );

        const table = await screen.findByRole("table");
        const [, row] = within(table).getAllByRole("row");
        expect(row).toHaveTextContent("Nicht angeboten");
        expect(row).not.toHaveTextContent(/15,00/);
        expect(row).not.toHaveTextContent("Preis nicht angegeben");
    });

    it("notes complete coverage with exclusions and shared conditions", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={coverage({
                    exclusions: [country("LI")],
                    applicability: { quantity: { minimum: 1, maximum: 2 } },
                })}
            />,
        );

        expect(
            await screen.findByText(
                "Vollständige Liste: Der Anbieter liefert nur in diese Gebiete.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("Ausgenommen: Liechtenstein.")).toBeInTheDocument();
        expect(
            screen.getByText("Für alle Lieferbedingungen gilt: für 1–2 Objekte."),
        ).toBeInTheDocument();
    });

    it("notes partial coverage", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={coverage({ completeness: "PARTIAL" })}
            />,
        );

        expect(
            await screen.findByText(
                "Der Anbieter nennt nur diese Gebiete. Für andere Ziele sind keine Versandinformationen angegeben.",
            ),
        ).toBeInTheDocument();
    });

    it("states no completeness note when a zone covers anywhere, but keeps exclusions and conditions", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={{
                    terms: {
                        shipping: {
                            kind: "COVERAGE",
                            coverage: {
                                referenceRelease: release,
                                completeness: "PARTIAL",
                                exclusions: [country("RU")],
                                applicability: { quantity: { minimum: 1, maximum: 2 } },
                                zones: [
                                    {
                                        areas: [{ kind: "ANYWHERE" }],
                                        services: [{ code: "PARCEL" }],
                                    },
                                ],
                            },
                        },
                    },
                }}
            />,
        );

        const table = await screen.findByRole("table");
        expect(within(table).getByRole("rowheader")).toHaveTextContent("Überallhin");
        expect(screen.getByText("Ausgenommen: Russland.")).toBeInTheDocument();
        expect(
            screen.getByText("Für alle Lieferbedingungen gilt: für 1–2 Objekte."),
        ).toBeInTheDocument();
        expect(screen.queryByText(/Der Anbieter nennt nur diese Gebiete/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Vollständige Liste/)).not.toBeInTheDocument();
    });

    it.each([
        [{ shipping: { kind: "PROHIBITED" } }, "Der Anbieter versendet dieses Objekt nicht."],
        [
            { shipping: { kind: "UNSUPPORTED" } },
            /Ein Teil dieser Bedingungen liegt in einer Form vor/,
        ],
        [{}, "Für dieses Objekt sind keine Lieferbedingungen veröffentlicht."],
    ] as const)("notes terms %o without a table", async (terms, note) => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={{ terms: terms as ListingShippingDetail["terms"] }}
            />,
        );

        expect(await screen.findByText(note)).toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });

    it("notes withheld terms when the backend could not resolve them", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={{ explanations: [{ code: "UNRESOLVED_TERMS" }] }}
            />,
        );

        expect(
            await screen.findByText(/Ein Teil dieser Bedingungen liegt in einer Form vor/),
        ).toBeInTheDocument();
        expect(
            screen.queryByText("Für dieses Objekt sind keine Lieferbedingungen veröffentlicht."),
        ).not.toBeInTheDocument();
    });

    it("notes missing terms when there is no shipping at all", async () => {
        renderWithRouter(<ListingShippingSection viewer="signedOut" />);

        expect(
            await screen.findByText(
                "Für dieses Objekt sind keine Lieferbedingungen veröffentlicht.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("Nicht angegeben.")).toBeInTheDocument();
    });

    it("lists the zone for the search location first, then the provider's order", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="assessed"
                personal={assessed}
                shipping={coverage({
                    zones: [
                        { areas: [country("DE")], services: [{ code: "PARCEL" }] },
                        {
                            areas: [country("AT")],
                            services: [{ code: "PARCEL" }, { code: "art_courier" }],
                        },
                    ],
                })}
            />,
        );

        const table = await screen.findByRole("table");
        expect(
            within(table)
                .getAllByRole("rowheader")
                .map((cell) => cell.textContent),
        ).toEqual(["Österreich", "Österreich", "Deutschland"]);
    });

    it("draws no second rule straight under the table when no hint follows it", async () => {
        const { container } = renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={coverage({
                    zones: [{ areas: [{ kind: "ANYWHERE" }], services: [{ code: "PARCEL" }] }],
                })}
            />,
        );

        await screen.findByRole("table");
        expect(screen.queryByRole("list")).not.toBeInTheDocument();
        expect(container.querySelector("dl")).not.toHaveClass("border-t");
    });

    it("keeps the rule above collection when hints sit between", async () => {
        const { container } = renderWithRouter(
            <ListingShippingSection viewer="signedOut" shipping={coverage()} />,
        );

        await screen.findByRole("table");
        expect(container.querySelector("dl")).toHaveClass("border-t");
    });

    it("ends each collection condition as its own sentence", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={{
                    terms: {
                        collection: {
                            dependency: "INDEPENDENT",
                            eligibility: "OFFERED",
                            applicability: { quantity: { minimum: 1, maximum: 3 } },
                        },
                    },
                }}
            />,
        );

        expect(
            await screen.findByText(
                /Bedingung: für 1–3 Objekte\. Den Ort nennt Ihnen der Anbieter/,
            ),
        ).toBeInTheDocument();
    });

    it("words the collection terms", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={{
                    terms: {
                        collection: {
                            dependency: "INDEPENDENT",
                            eligibility: "SUBJECT_TO_CONFIRMATION",
                            arrangement: { kind: "BY_APPOINTMENT" },
                        },
                    },
                }}
            />,
        );

        expect(
            await screen.findByText(
                "Auf Anfrage. Nach Vereinbarung. Unabhängig von der Lieferung angeboten. Den Ort nennt Ihnen der Anbieter bei der Absprache.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("Abholung", { selector: "dt" })).toBeInTheDocument();
    });

    it("says collection is not offered", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={{
                    terms: { collection: { dependency: "SHIPPING", eligibility: "NOT_OFFERED" } },
                }}
            />,
        );

        expect(await screen.findByText("Nicht angeboten.")).toBeInTheDocument();
    });
});

describe("ListingShippingSection footer", () => {
    const disclaimer = /^Jeder Preis ist der vom Anbieter angegebene Tarif/;

    it("shows only the disclaimer without a display valuation", async () => {
        renderWithRouter(<ListingShippingSection viewer="signedOut" shipping={coverage()} />);

        const footer = await screen.findByText(disclaimer);
        expect(footer.textContent).not.toContain("umgerechnet");
    });

    it("adds the conversion note with the valuation date in UTC", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="signedOut"
                shipping={{
                    ...coverage(),
                    // 23:30 UTC is already the next day in most of Europe; the note keeps UTC.
                    display: {
                        currency: "EUR",
                        fxRateId: "fxr_1",
                        capturedAt: new Date("2026-03-04T23:30:00Z"),
                    },
                }}
            />,
        );

        const footer = await screen.findByText(/umgerechnet/);
        expect(footer.textContent).toMatch(
            /^Preise zum Kurs vom 04\.03\.2026 in EUR umgerechnet; der Anbieter rechnet in seiner eigenen Währung ab\. Jeder Preis/,
        );
    });

    it("prefers the personal display valuation", async () => {
        renderWithRouter(
            <ListingShippingSection
                viewer="assessed"
                personal={{
                    ...assessed,
                    display: {
                        currency: "CHF",
                        fxRateId: "fxr_2",
                        capturedAt: new Date("2026-01-15T00:00:00Z"),
                    },
                }}
            />,
        );

        expect(
            await screen.findByText(/Preise zum Kurs vom 15\.01\.2026 in CHF umgerechnet/),
        ).toBeInTheDocument();
    });
});
