import { act, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { listOpenCareerRoles } from "@/features/careers/content/careerRoles.ts";
import { type DatedCareerRole, withRoleDates } from "@/features/careers/lib/careerRole.ts";
import { CareersPage } from "@/features/careers/pages/CareersPage.tsx";
import { renderWithRouter } from "@/test/utils";

const ROLES = listOpenCareerRoles("de").map((role) => withRoleDates(role, "de"));

async function renderPage(roles: readonly DatedCareerRole[] = ROLES) {
    await act(async () => {
        renderWithRouter(<CareersPage language="de" roles={roles} />);
    });
}

describe("CareersPage", () => {
    it("renders the hero, the open roles, the team and the closing band", async () => {
        await renderPage();

        expect(
            screen.getByRole("heading", { level: 1, name: "Bauen Sie Aura Historia mit uns auf." }),
        ).toBeInTheDocument();
        expect(screen.getByText("1 offene Stelle")).toBeInTheDocument();
        expect(
            screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
        ).toEqual([
            "Offene Stellen.",
            "Mit wem Sie arbeiten würden.",
            "Nichts Passendes dabei? Schreiben Sie trotzdem.",
        ]);
        expect(screen.getByText("4")).toBeInTheDocument();
    });

    it("links each open role to its page, named by its title", async () => {
        await renderPage();

        const link = screen.getByRole("link", { name: "Mitgründer Growth (m/w/d)" });
        expect(link).toHaveAttribute("href", "/de/careers/co-founder-growth");
        expect(within(link).getByText("Bewerbung bis 31.03.2027")).toBeInTheDocument();
        expect(within(link).getByRole("list", { name: "Eckdaten" })).toBeInTheDocument();
    });

    it("shows the empty panel without open roles", async () => {
        await renderPage([]);

        expect(screen.getByText("Keine offenen Stellen")).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { level: 3, name: "Gerade keine offenen Stellen." }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Schreiben Sie uns" })).toHaveAttribute(
            "href",
            "#write",
        );
    });

    it("offers the address with Copy and links the privacy policy's applications section", async () => {
        await renderPage();

        expect(screen.getByRole("link", { name: "contact@aura-historia.com" })).toHaveAttribute(
            "href",
            "mailto:contact@aura-historia.com",
        );
        expect(screen.getByRole("button", { name: "E-Mail-Adresse kopieren" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Datenschutzerklärung" })).toHaveAttribute(
            "href",
            "/de/privacy#section-9",
        );
    });
});
