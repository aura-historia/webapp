import { act, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CareersPage } from "@/features/careers/pages/CareersPage.tsx";
import { renderWithRouter } from "@/test/utils";

const mocks = vi.hoisted(() => ({ roles: undefined as unknown[] | undefined }));

vi.mock("@/features/careers/content/careerRoles.ts", async (importOriginal) => {
    const actual =
        await importOriginal<typeof import("@/features/careers/content/careerRoles.ts")>();
    return {
        ...actual,
        listOpenCareerRoles: (language: string) =>
            mocks.roles ?? actual.listOpenCareerRoles(language),
    };
});

async function renderPage() {
    await act(async () => {
        renderWithRouter(<CareersPage language="de" />);
    });
}

describe("CareersPage", () => {
    it("renders the hero, the open roles, the team and the closing band", async () => {
        mocks.roles = undefined;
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
    });

    it("links each open role to its page, named by its title", async () => {
        mocks.roles = undefined;
        await renderPage();

        const link = screen.getByRole("link", { name: "Mitgründer:in Growth (m/w/d)" });
        expect(link).toHaveAttribute("href", "/de/careers/co-founder-growth");
        expect(within(link).getByText("Bewerbung bis 31.03.2027")).toBeInTheDocument();
        expect(within(link).getByRole("list", { name: "Eckdaten" })).toBeInTheDocument();
    });

    it("shows the empty panel without open roles", async () => {
        mocks.roles = [];
        await renderPage();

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
        mocks.roles = undefined;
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
