import PartnerProgramPage from "@/features/partner/partner-program/pages/PartnerProgramPage.tsx";
import {
    SHOPIFY_APP_STORE_URL,
    WORDPRESS_PLUGIN_DIRECTORY_URL,
} from "@/features/partner/partner-program/config/partnerProgramLinks.ts";
import { renderWithRouter } from "@/test/utils.tsx";
import { act, fireEvent, screen, within } from "@testing-library/react";

describe("PartnerProgramPage", () => {
    beforeEach(async () => {
        await act(async () => {
            renderWithRouter(<PartnerProgramPage />);
        });
    });

    it("renders the hero and every chapter heading", () => {
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Das Partnerprogramm für Händler und Auktionshäuser",
            }),
        ).toBeInTheDocument();
        for (const name of [
            "Was Partner gewinnen",
            "Aufnahme nach Prüfung anhand veröffentlichter Standards",
            "Ihren Bestand anbinden",
            "Fragen von Partnern",
            "Bewerben Sie sich als Partner",
        ]) {
            expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
        }
    });

    it("runs the chapters in order, without numbered eyebrows", () => {
        expect(
            screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
        ).toEqual([
            "Was Partner gewinnen",
            "Aufnahme nach Prüfung anhand veröffentlichter Standards",
            "Ihren Bestand anbinden",
            "Fragen von Partnern",
            "Bewerben Sie sich als Partner",
        ]);
        expect(screen.queryByText(/^[IVX]+ — /)).not.toBeInTheDocument();
    });

    it("leaves out the AI discovery and ownership chapters", () => {
        expect(document.getElementById("discovery")).toBeNull();
        expect(document.getElementById("what-stays-yours")).toBeNull();
        expect(screen.queryByText(/Pew Research/)).not.toBeInTheDocument();
        expect(screen.queryByText("Kundenbeziehung")).not.toBeInTheDocument();
    });

    it("drops the unconfirmed partner statistics", () => {
        expect(screen.queryByText("Was unsere Partner erleben")).not.toBeInTheDocument();
        expect(screen.queryByText(/XX/)).not.toBeInTheDocument();
    });

    it("leads the partner terms under the hero with admission by review", () => {
        const terms = screen.getByText("Provision auf Verkäufe").closest("dl") as HTMLElement;
        expect(terms).toHaveAccessibleName("Partnerbedingungen");
        const labels = within(terms)
            .getAllByRole("term")
            .map((term) => term.textContent);
        expect(labels).toEqual([
            "Jede Bewerbung wird von unserem Team überprüft",
            "Provision auf Verkäufe",
            "Ihres Umsatzes bleiben bei Ihnen",
            "Ohne Frist aussteigen",
        ]);
        expect(within(terms).getByText("Nach Prüfung")).toBeInTheDocument();
        expect(within(terms).queryByText("Einrichtungs- oder Listinggebühren")).toBeNull();
    });

    it("lists the five admission criteria before the path to partnership", () => {
        const section = screen
            .getByRole("heading", {
                level: 2,
                name: "Aufnahme nach Prüfung anhand veröffentlichter Standards",
            })
            .closest("section") as HTMLElement;
        expect(
            within(section)
                .getAllByRole("heading", { level: 3 })
                .map((heading) => heading.textContent),
        ).toEqual(["Fünf Kriterien für die Aufnahme", "Bewerben", "Prüfung", "Anbinden"]);

        const criteria = within(section).getByRole("list", {
            name: "Fünf Kriterien für die Aufnahme",
        });
        expect(
            within(criteria)
                .getAllByRole("heading", { level: 4 })
                .map((heading) => heading.textContent),
        ).toEqual([
            "Ein eigenes Geschäft",
            "Einzelne Objekte online im Angebot",
            "Überwiegend vor etwa 1970 entstanden",
            "Keine zeitgenössische Kunst",
            "Fairer und seriöser Handel",
        ]);
        expect(criteria.closest("#standards")).not.toBeNull();
        // Nothing to tick: the criteria are a plain list.
        expect(within(section).queryByRole("checkbox")).toBeNull();
        // Borderline businesses are invited to apply, not to write first.
        expect(within(section).getByText(/bewerben Sie sich trotzdem/)).toBeInTheDocument();
        expect(section.querySelector('a[href^="mailto:"]')).toBeNull();

        expect(
            within(
                within(section).getByRole("list", { name: "Der Weg zur Partnerschaft" }),
            ).getAllByRole("listitem"),
        ).toHaveLength(3);
        expect(
            within(section).getByText(/Nicht jede Bewerbung wird angenommen\./),
        ).toBeInTheDocument();
    });

    it("links the closing band back to the criteria", () => {
        expect(
            screen.getByRole("link", { name: "Vorher die fünf Kriterien prüfen" }),
        ).toHaveAttribute("href", "#standards");
    });

    it("asks for admission everywhere and never to simply become a partner", () => {
        const applyLinks = screen.getAllByRole("link", { name: "Aufnahme beantragen" });
        expect(applyLinks.map((link) => link.getAttribute("href"))).toEqual([
            "#apply",
            "#apply",
            "/de/partners/applications",
        ]);
        expect(screen.queryByRole("link", { name: /Partner werden/ })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "So funktioniert die Aufnahme" })).toHaveAttribute(
            "href",
            "#how-easy",
        );
    });

    it("uses the shared contact email in the final CTA", () => {
        expect(screen.getByRole("link", { name: /E-Mail an Partner-Team/i })).toHaveAttribute(
            "href",
            "mailto:contact@aura-historia.com",
        );
    });

    it("renders integration cards linking to the external plugin listings and custom API page", () => {
        const woocommerce = screen.getByText("Partner Connect für WooCommerce®").closest("a");
        expect(woocommerce).toHaveAttribute("href", WORDPRESS_PLUGIN_DIRECTORY_URL);
        expect(woocommerce).toHaveAttribute("target", "_blank");

        const shopify = screen.getByText("Partner Connect für Shopify").closest("a");
        expect(shopify).toHaveAttribute("href", SHOPIFY_APP_STORE_URL);
        expect(shopify).toHaveAttribute("target", "_blank");

        const customApi = screen.getByText("Eigene API-Integration").closest("a");
        expect(customApi).toHaveAttribute("href", "/de/partner-program/custom-integration");
        expect(customApi).not.toHaveAttribute("target");
        expect(customApi).toHaveTextContent('"sourceListingId": "demo-violin-001"');
    });

    it("puts Shopify above WooCommerce with the same badge and no ranking", () => {
        const shopify = screen.getByText("Partner Connect für Shopify").closest("a") as HTMLElement;
        const woocommerce = screen
            .getByText("Partner Connect für WooCommerce®")
            .closest("a") as HTMLElement;
        expect(
            shopify.compareDocumentPosition(woocommerce) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();

        expect(within(shopify).getByText("Ohne Code")).toBeInTheDocument();
        expect(within(woocommerce).getByText("Ohne Code")).toBeInTheDocument();
        expect(screen.queryByText("Empfohlen")).not.toBeInTheDocument();
        expect(screen.queryByText("Beliebt")).not.toBeInTheDocument();
        expect(
            screen.getByText(/WooCommerce® und die zugehörigen Designs sind Marken von Automattic/),
        ).toBeInTheDocument();
    });

    it("opens the FAQ with who is admitted, exceptions and how long the review takes", () => {
        const faq = screen
            .getByRole("heading", { level: 2, name: "Fragen von Partnern" })
            .closest("section") as HTMLElement;
        const buttons = within(faq).getAllByRole("button");
        expect(buttons.slice(0, 4)).toEqual([
            within(faq).getByRole("button", { name: "Wer wird aufgenommen?" }),
            within(faq).getByRole("button", {
                name: "Was, wenn mein Unternehmen nicht jedes Kriterium erfüllt?",
            }),
            within(faq).getByRole("button", { name: "Wie lange dauert die Prüfung?" }),
            within(faq).getByRole("button", { name: "Was kostet das Partner-Programm?" }),
        ]);
        expect(within(faq).queryByText("Welche Shops passen ins Programm?")).toBeNull();
        expect(within(faq).getByText(/vor etwa 1970 entstandene Kunst/)).toBeInTheDocument();
        expect(within(faq).getByText(/Zeitgenössische Kunst ist nicht Teil/)).toBeInTheDocument();

        fireEvent.click(
            within(faq).getByRole("button", {
                name: "Was, wenn mein Unternehmen nicht jedes Kriterium erfüllt?",
            }),
        );
        expect(within(faq).getByText(/kann Ausnahmen machen/)).toBeVisible();
    });

    it("keeps one FAQ answer open at a time", () => {
        const first = screen.getByRole("button", { name: /Wer wird aufgenommen\?/ });
        const second = screen.getByRole("button", { name: /Wie lange dauert die Prüfung\?/ });
        expect(first).toHaveAttribute("aria-expanded", "true");
        expect(second).toHaveAttribute("aria-expanded", "false");

        fireEvent.click(second);

        expect(first).toHaveAttribute("aria-expanded", "false");
        expect(second).toHaveAttribute("aria-expanded", "true");
    });
});
