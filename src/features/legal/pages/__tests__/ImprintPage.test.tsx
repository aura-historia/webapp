import { describe, it, expect, vi, beforeEach } from "vitest";
import { IMPRINT_LOCALE_MAP } from "@/features/legal/content/imprint/imprint-asset-map.ts";
import { ImprintPage } from "../ImprintPage.tsx";
import { renderWithQueryClient } from "@/test/utils.tsx";
import { act, screen, within } from "@testing-library/react";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => {
            const translations: Record<string, string> = {
                "imprint.title": "Impressum",
            };
            return translations[key] || key;
        },
        i18n: {
            language: "de",
        },
    }),
}));

describe("ImprintPage", () => {
    beforeEach(async () => {
        await act(async () => {
            renderWithQueryClient(<ImprintPage />);
        });
    });

    it("renders the imprint title", () => {
        expect(screen.getByText("Impressum")).toBeInTheDocument();
    });

    it("renders the markdown content", () => {
        // Check for key content from the German imprint
        expect(screen.getByRole("heading", { name: "Diensteanbieter" })).toBeInTheDocument();
    });

    it("renders the service provider name", () => {
        expect(screen.getByText("Aura Historia")).toBeInTheDocument();
    });

    it("renders the owner name", () => {
        const elements = screen.queryAllByText(/Julian Bruder \(Einzelunternehmer\)/);
        expect(elements.length).toBeGreaterThan(0);
    });

    it("renders the VAT ID", () => {
        expect(screen.getByText(/DE463899077/)).toBeInTheDocument();
    });

    it("renders personal email link", () => {
        const emailLinks = screen.getAllByRole("link", {
            name: /julian\.bruder@aura-historia\.com/i,
        });
        expect(emailLinks.length).toBeGreaterThan(0);
        expect(emailLinks[0]).toHaveAttribute("href", "mailto:julian.bruder@aura-historia.com");
    });

    it("renders contact information with email link", () => {
        const emailLinks = screen.getAllByRole("link", {
            name: /contact@aura-historia.com/i,
        });
        expect(emailLinks.length).toBeGreaterThan(0);
        expect(emailLinks[0]).toHaveAttribute("href", "mailto:contact@aura-historia.com");
    });

    it("renders main section headings", () => {
        expect(screen.getByRole("heading", { name: "Art des Angebots" })).toBeInTheDocument();
        expect(
            screen.getByRole("heading", {
                name: "Öffentliche Quellen, historische Inhalte und sensible Darstellungen",
            }),
        ).toBeInTheDocument();
    });

    it("renders legal section headings", () => {
        expect(screen.getByRole("heading", { name: "Hinweise zu Inhalten" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Urheberrecht" })).toBeInTheDocument();
        expect(
            screen.getByRole("heading", {
                name: "Meldung von Rechtsverletzungen und Kontaktstellen",
            }),
        ).toBeInTheDocument();
    });

    it("links each section from the contents list", () => {
        const [contents] = screen.getAllByRole("navigation", { name: "legal.contents" });
        const firstLink = within(contents).getAllByRole("link")[0];
        expect(firstLink).toHaveTextContent("Diensteanbieter");
        expect(firstLink).toHaveAttribute("href", "#section-diensteanbieter");
        expect(document.getElementById("section-diensteanbieter")).toHaveTextContent(
            "Diensteanbieter",
        );
    });

    it("applies correct markdown styles to links", () => {
        const emailLinks = screen.getAllByRole("link", {
            name: /contact@aura-historia.com/i,
        });
        expect(emailLinks.length).toBeGreaterThan(0);
        for (const link of emailLinks) {
            expect(link).toHaveClass("underline");
        }
    });
});

describe("Imprint Page Logic", () => {
    describe("IMPRINT_LOCALE_MAP", () => {
        it("should contain German locale content", () => {
            expect(IMPRINT_LOCALE_MAP).toHaveProperty("de");
            expect(typeof IMPRINT_LOCALE_MAP.de).toBe("string");
        });

        it("should contain English locale content", () => {
            expect(IMPRINT_LOCALE_MAP).toHaveProperty("en");
            expect(typeof IMPRINT_LOCALE_MAP.en).toBe("string");
        });

        it("should contain Spanish locale content", () => {
            expect(IMPRINT_LOCALE_MAP).toHaveProperty("es");
            expect(typeof IMPRINT_LOCALE_MAP.es).toBe("string");
        });

        it("should contain French locale content", () => {
            expect(IMPRINT_LOCALE_MAP).toHaveProperty("fr");
            expect(typeof IMPRINT_LOCALE_MAP.fr).toBe("string");
        });

        it("should fall back to English when language is not available", () => {
            const unknownLanguage = "ww";
            const content = IMPRINT_LOCALE_MAP[unknownLanguage] || IMPRINT_LOCALE_MAP.en;
            expect(content).toBe(IMPRINT_LOCALE_MAP.en);
        });

        it("should return correct content for existing language", () => {
            const germanContent = IMPRINT_LOCALE_MAP.de;
            const fallbackContent = IMPRINT_LOCALE_MAP.de || IMPRINT_LOCALE_MAP.en;
            expect(fallbackContent).toBe(germanContent);
        });

        it("should have non-empty content for all locales", () => {
            const localeKeys = Object.keys(IMPRINT_LOCALE_MAP);
            for (const key of localeKeys) {
                expect(IMPRINT_LOCALE_MAP[key]).toBeTruthy();
                expect(IMPRINT_LOCALE_MAP[key].length).toBeGreaterThan(0);
            }
        });
    });

    describe("Locale key extraction", () => {
        it("should have correct locale keys extracted from file paths", () => {
            const localeKeys = Object.keys(IMPRINT_LOCALE_MAP);

            expect(localeKeys).toContain("de");
            expect(localeKeys).toContain("en");
            expect(localeKeys).toContain("es");
            expect(localeKeys).toContain("fr");
        });

        it("should not have file extension in locale keys", () => {
            const localeKeys = Object.keys(IMPRINT_LOCALE_MAP);

            for (const key of localeKeys) {
                expect(key).not.toContain(".md");
            }
        });

        it("should not have 'imprint-' prefix in locale keys", () => {
            const localeKeys = Object.keys(IMPRINT_LOCALE_MAP);

            for (const key of localeKeys) {
                expect(key).not.toContain("imprint-");
            }
        });
    });

    describe("Markdown content structure", () => {
        it("should contain expected sections in German content", () => {
            const germanContent = IMPRINT_LOCALE_MAP.de;
            expect(germanContent).toContain("Diensteanbieter");
            expect(germanContent).toContain("Art des Angebots");
            expect(germanContent).toContain(
                "Öffentliche Quellen, historische Inhalte und sensible Darstellungen",
            );
            expect(germanContent).toContain("## Hinweise zu Inhalten\n");
        });

        it("should contain expected sections in English content", () => {
            const englishContent = IMPRINT_LOCALE_MAP.en;
            expect(englishContent).toContain("Service Provider");
            expect(englishContent).toContain("Type of Offering");
            expect(englishContent).toContain(
                "Public Sources, Historical Content, and Sensitive Depictions",
            );
            expect(englishContent).toContain("## Content Notice\n");
        });

        it.each([
            ["contact email", "contact@aura-historia.com"],
            ["service name", "Aura Historia"],
            ["owner name", "Julian Bruder"],
            ["personal email", "julian.bruder@aura-historia.com"],
            ["VAT ID", "DE463899077"],
            ["Stripe wording", "Stripe"],
        ])("should contain %s in all locales", (_description, expectedPhrase) => {
            for (const content of Object.values(IMPRINT_LOCALE_MAP)) {
                expect(content).toContain(expectedPhrase);
            }
        });
    });
});
