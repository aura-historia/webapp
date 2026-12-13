import { act, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { getCareerRole } from "@/features/careers/content/careerRoles.ts";
import {
    type CareerRole,
    type DatedCareerRole,
    withRoleDates,
} from "@/features/careers/lib/careerRole.ts";
import { CareerRolePage } from "@/features/careers/pages/CareerRolePage.tsx";
import { renderWithRouter } from "@/test/utils";

const ROLE = withRoleDates(getCareerRole("co-founder-growth", "de") as CareerRole, "de");

async function renderPage(role: DatedCareerRole = ROLE) {
    await act(async () => {
        renderWithRouter(<CareerRolePage role={role} language="de" />);
    });
}

describe("CareerRolePage", () => {
    it("renders the title with its italic close, the summary and the dates", async () => {
        await renderPage();

        const title = screen.getByRole("heading", { level: 1 });
        expect(title).toHaveTextContent("Mitgründer Growth (m/w/d)");
        expect(within(title).getByText("Growth").tagName).toBe("EM");
        expect(screen.getByText(ROLE.summary)).toBeInTheDocument();
        expect(
            screen.getByText("Veröffentlicht am 12.12.2026 · Bewerbung bis 31.03.2027"),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Alle offenen Stellen" })).toHaveAttribute(
            "href",
            "/de/careers",
        );
    });

    it("renders the Markdown body with anchored sections", async () => {
        await renderPage();

        expect(screen.getByRole("heading", { level: 2, name: "Deine Aufgaben" })).toHaveAttribute(
            "id",
            "section-deine-aufgaben",
        );
        expect(screen.getByText("Formale Marketingerfahrung ist nicht erforderlich.").tagName).toBe(
            "STRONG",
        );
    });

    it("shows the facts and applies by email with the role in the subject", async () => {
        await renderPage();

        const facts = screen.getByRole("complementary", { name: "Auf einen Blick" });
        expect(within(facts).getByText("Offen")).toBeInTheDocument();
        expect(within(facts).getByText("Mindestens 15 Stunden pro Woche")).toBeInTheDocument();
        expect(within(facts).getByText("31. März 2027")).toBeInTheDocument();
        expect(within(facts).getByText("Julian Bruder")).toBeInTheDocument();

        const applyLinks = screen.getAllByRole("link", { name: "Per E-Mail bewerben" });
        expect(applyLinks).toHaveLength(2);
        for (const link of applyLinks) {
            expect(link).toHaveAttribute(
                "href",
                `mailto:contact@aura-historia.com?subject=${encodeURIComponent("Bewerbung: Mitgründer Growth (m/w/d)")}`,
            );
        }
        expect(within(facts).queryByText("Auch ausgeschrieben auf")).not.toBeInTheDocument();
    });

    it("lists the job boards that also carry the role, opening in a new tab", async () => {
        await renderPage({
            ...ROLE,
            postedOn: [{ label: "Example Jobs", url: "https://jobs.example/role" }],
        });

        const facts = screen.getByRole("complementary", { name: "Auf einen Blick" });
        expect(within(facts).getByText("Auch ausgeschrieben auf")).toBeInTheDocument();
        const board = within(facts).getByRole("link", { name: /Example Jobs/ });
        expect(board).toHaveAttribute("href", "https://jobs.example/role");
        expect(board).toHaveAttribute("target", "_blank");
        expect(board).toHaveAttribute("rel", "noopener noreferrer");
    });

    it("keeps a closed role readable without an apply action", async () => {
        await renderPage({ ...ROLE, status: "closed" });

        expect(screen.getByText("Diese Stelle ist nicht mehr ausgeschrieben.")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Per E-Mail bewerben" })).not.toBeInTheDocument();
        expect(screen.getAllByText("Geschlossen").length).toBeGreaterThan(0);
        expect(
            screen.getByText(
                "Die Bewerbungsfrist für diese Stelle endete am 31. März 2027. Vielen Dank für Dein Interesse.",
            ),
        ).toBeInTheDocument();
    });
});
