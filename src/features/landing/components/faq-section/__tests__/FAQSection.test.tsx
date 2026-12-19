import FAQSection from "@/features/landing/components/faq-section/FAQSection.tsx";
import { renderWithRouter } from "@/test/utils.tsx";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

describe("FAQSection", () => {
    beforeEach(async () => {
        await act(async () => {
            renderWithRouter(<FAQSection />);
        });
    });

    it("renders the chapter heading and the contact address", () => {
        expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
            "Häufig gestellte Fragen",
        );
        expect(screen.getByRole("link", { name: "contact@aura-historia.com" })).toHaveAttribute(
            "href",
            "mailto:contact@aura-historia.com",
        );
    });

    it("renders all FAQ questions", () => {
        expect(screen.getByText("Was ist Aura Historia?")).toBeInTheDocument();
        expect(screen.getByText("Kann ich direkt über Aura Historia kaufen?")).toBeInTheDocument();
        expect(screen.getByText("Was kann Aura Historia für mich beobachten?")).toBeInTheDocument();
        expect(
            screen.getByText("Hilft Aura Historia bei fremdsprachigen Angeboten?"),
        ).toBeInTheDocument();
        expect(screen.getByText("Wie aktuell sind die Angebote?")).toBeInTheDocument();
        expect(screen.getByText("Welche Quellen fließen ein?")).toBeInTheDocument();
        expect(
            screen.getByText("Kann ich einen Händler oder eine Quelle vorschlagen?"),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Kann ich meine Objekte als Händler oder Auktionshaus auf Aura Historia zeigen?",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("Was kostet das Partnerprogramm?")).toBeInTheDocument();
        expect(
            screen.getByText("Worin unterscheidet sich Aura Historia von Auktionsaggregatoren?"),
        ).toBeInTheDocument();
        expect(screen.getByText("Ist Aura Historia eine Preisdatenbank?")).toBeInTheDocument();
    });

    it("links the partner program under the answers for dealers and auction houses", async () => {
        const user = userEvent.setup();
        // Only the open answer is shown; the first answer has no link.
        expect(screen.queryByRole("link", { name: "Zum Partnerprogramm" })).not.toBeInTheDocument();

        await user.click(
            screen.getByRole("button", {
                name: /Kann ich meine Objekte als Händler oder Auktionshaus/,
            }),
        );
        expect(screen.getByText(/Ja, über unser Partnerprogramm/)).toBeVisible();
        expect(screen.getByRole("link", { name: "Zum Partnerprogramm" })).toHaveAttribute(
            "href",
            "/de/partner-program",
        );

        await user.click(screen.getByRole("button", { name: /Was kostet das Partnerprogramm/ }));
        expect(screen.getByText(/Nichts\. Es fallen keine/)).toBeVisible();
        expect(screen.getByRole("link", { name: "Zum Partnerprogramm" })).toHaveAttribute(
            "href",
            "/de/partner-program",
        );
    });

    it("opens the first answer by default", () => {
        expect(screen.getByRole("button", { name: /Was ist Aura Historia\?/ })).toHaveAttribute(
            "aria-expanded",
            "true",
        );
        expect(screen.getByText(/Aura Historia ist eine globale Plattform/)).toBeVisible();
    });

    it("keeps one answer open at a time", async () => {
        const user = userEvent.setup();
        const first = screen.getByRole("button", { name: /Was ist Aura Historia\?/ });
        const second = screen.getByRole("button", {
            name: /Kann ich direkt über Aura Historia kaufen\?/,
        });

        await user.click(second);

        expect(second).toHaveAttribute("aria-expanded", "true");
        expect(first).toHaveAttribute("aria-expanded", "false");
        expect(screen.getByText(/Aura Historia ist eine globale Plattform/)).not.toBeVisible();
        // Closed again, the answer stays findable by find-in-page.
        expect(document.getElementById(first.getAttribute("aria-controls") ?? "")).toHaveAttribute(
            "hidden",
            "until-found",
        );
    });

    it("closes an open answer when clicked again", async () => {
        const user = userEvent.setup();
        const first = screen.getByRole("button", { name: /Was ist Aura Historia\?/ });

        await user.click(first);

        expect(first).toHaveAttribute("aria-expanded", "false");
    });

    it("keeps closed answers findable and opens one when find-in-page reaches it", () => {
        const second = screen.getByRole("button", {
            name: /Kann ich direkt über Aura Historia kaufen\?/,
        });
        const answer = document.getElementById(second.getAttribute("aria-controls") ?? "");

        expect(answer).toHaveAttribute("hidden", "until-found");

        // The browser removes `hidden` and fires `beforematch` on the element it reveals.
        act(() => {
            answer?.removeAttribute("hidden");
            answer?.dispatchEvent(new Event("beforematch", { bubbles: true }));
        });

        expect(second).toHaveAttribute("aria-expanded", "true");
        expect(answer).not.toHaveAttribute("hidden");
    });
});
