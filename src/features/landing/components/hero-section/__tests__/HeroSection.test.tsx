import { act, fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { HeroShowcaseListing } from "@/data/internal/landing/HeroShowcase.ts";
import HeroSection from "@/features/landing/components/hero-section/HeroSection.tsx";
import type { HeroWallState } from "@/features/landing/hooks/useHeroWall.ts";
import { renderWithRouter } from "@/test/utils.tsx";

const mockUseHeroWall = vi.hoisted(() => vi.fn());

vi.mock("@/features/landing/hooks/usePublicOverview.ts", () => ({
    usePublicOverview: () => ({ data: undefined, isPending: true }),
}));

vi.mock("@/features/landing/hooks/useHeroWall.ts", () => ({
    useHeroWall: mockUseHeroWall,
}));

const listing: HeroShowcaseListing = {
    productListingId: "pl_1",
    productListingTitleSlugId: "madonna-and-child-1a2b3c",
    title: "Madonna mit Kind, Öl auf Holz",
    providerName: "Galerie Exemple",
    partner: true,
    country: "FR" as CountryCode,
    price: { amount: 1450000, currency: "EUR" },
    imageUrl: "https://provider.example/madonna.jpg",
};

function wallState(overrides: Partial<HeroWallState> = {}): HeroWallState {
    return {
        status: "off",
        layout: "wide",
        placeholder: undefined,
        listings: [listing],
        answered: -1,
        answerKey: "first",
        animate: false,
        still: false,
        showControl: false,
        paused: false,
        togglePause: vi.fn(),
        stop: vi.fn(),
        heroRef: vi.fn(),
        ...overrides,
    };
}

async function renderHero(state: HeroWallState) {
    mockUseHeroWall.mockReturnValue(state);
    let container: HTMLElement | undefined;
    await act(async () => {
        container = renderWithRouter(<HeroSection />, { initialEntries: ["/"] }).container;
    });
    return container as HTMLElement;
}

describe("HeroSection", () => {
    beforeEach(() => {
        mockUseHeroWall.mockReset();
    });

    it("renders the upright headline on the ink ground", async () => {
        await renderHero(wallState());
        const heading = screen.getByRole("heading", { level: 1 });

        expect(heading).toHaveTextContent(
            "Der weltweite Kunst- und Antiquitätenmarkt in einer Suche",
        );
        expect(heading.querySelector("em")).toBeNull();
        expect(heading.closest("section")).toHaveAttribute("data-theme", "dark");
    });

    it("names dealers, auction houses and marketplaces in the lead", async () => {
        await renderHero(wallState());

        expect(
            screen.getByText(/Eine Suche über Händler, Auktionshäuser und Marktplätze hinweg/),
        ).toBeInTheDocument();
    });

    it("renders the global search on a parchment panel", async () => {
        await renderHero(wallState());
        const search = screen.getByRole("search");

        expect(search).toHaveAttribute("data-theme", "light");
        expect(screen.getByLabelText("Den weltweiten Markt durchsuchen")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Markt durchsuchen" })).toBeInTheDocument();
    });

    it("shows no wall, row or control when the wall is off", async () => {
        const container = await renderHero(wallState({ status: "off" }));

        expect(container.querySelector(".catalogue-wall")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Bewegte Objekte/ })).not.toBeInTheDocument();
    });

    it("keeps the phone row's room while the wall is pending", async () => {
        const container = await renderHero(wallState({ status: "pending", placeholder: "" }));

        expect(container.querySelector(".catalogue-wall")).not.toBeInTheDocument();
        expect(container.querySelector(".md\\:hidden [aria-hidden='true']")).toBeInTheDocument();
        expect(screen.getByLabelText("Den weltweiten Markt durchsuchen")).toHaveAttribute(
            "placeholder",
            "",
        );
    });

    it("draws the wide wall behind the copy, with cards that link to their listing", async () => {
        const container = await renderHero(
            wallState({ status: "shown", layout: "wide", answered: 0, showControl: true }),
        );
        const wall = container.querySelector(".catalogue-wall");
        const card = wall?.querySelector("a");

        expect(wall).toHaveAttribute("aria-hidden", "true");
        expect(card).toHaveAttribute("href", "/de/products/madonna-and-child-1a2b3c");
        expect(card).toHaveAttribute("tabindex", "-1");
        expect(card).toHaveTextContent("Galerie Exemple");
        expect(card).toHaveTextContent("Partner");
        expect(card).toHaveTextContent("Frankreich");
        expect(card).toHaveTextContent("14.500,00 €");
        expect(wall?.querySelectorAll("[data-state='lit']").length).toBeGreaterThan(0);
        expect(wall?.querySelectorAll("[data-state='dim']").length).toBeGreaterThan(0);
    });

    it("pauses and plays the wall with a labelled control", async () => {
        const togglePause = vi.fn();
        await renderHero(
            wallState({ status: "shown", layout: "wide", showControl: true, togglePause }),
        );

        const pause = screen.getByRole("button", { name: "Bewegte Objekte anhalten" });
        expect(pause).toHaveTextContent("Anhalten");
        expect(pause).not.toHaveAttribute("aria-pressed");
        fireEvent.click(pause);
        expect(togglePause).toHaveBeenCalledTimes(1);
    });

    it("offers Play while paused", async () => {
        await renderHero(
            wallState({ status: "shown", layout: "wide", showControl: true, paused: true }),
        );

        expect(screen.getByRole("button", { name: "Bewegte Objekte abspielen" })).toHaveTextContent(
            "Abspielen",
        );
    });

    it("shows no control once the wall rests", async () => {
        await renderHero(wallState({ status: "shown", layout: "wide", showControl: false }));

        expect(screen.queryByRole("button", { name: /Bewegte Objekte/ })).not.toBeInTheDocument();
    });

    it("runs a row with name, country and price under the search on phones", async () => {
        const container = await renderHero(
            wallState({ status: "shown", layout: "narrow", answered: 0, showControl: true }),
        );
        const row = container.querySelector(".md\\:hidden .catalogue-wall");
        const card = row?.querySelector("a");

        expect(card).toHaveTextContent("Galerie Exemple");
        expect(card).toHaveTextContent("Frankreich");
        expect(card).toHaveTextContent("14.500,00 €");
        expect(card).not.toHaveTextContent("Madonna mit Kind");
        expect(row?.querySelectorAll("[data-state='dim']")).toHaveLength(0);
    });

    it("ends the demo when the visitor presses or types in the search field", async () => {
        const stop = vi.fn();
        await renderHero(wallState({ status: "shown", stop, placeholder: "Madonna Ölgemälde" }));
        const field = screen.getByLabelText("Den weltweiten Markt durchsuchen");

        expect(field).toHaveAttribute("placeholder", "Madonna Ölgemälde");
        fireEvent.focus(field);
        expect(stop).not.toHaveBeenCalled();
        fireEvent.pointerDown(field);
        fireEvent.change(field, { target: { value: "Kommode" } });
        expect(stop).toHaveBeenCalledTimes(2);
    });

    it("hands keyboard focus to the search field when the control leaves", async () => {
        let state = wallState({ status: "shown", layout: "wide", showControl: true });
        mockUseHeroWall.mockImplementation(() => state);
        let forceRender = () => {};
        function Harness() {
            const [, setTick] = useState(0);
            forceRender = () => setTick((tick) => tick + 1);
            return <HeroSection />;
        }
        await act(async () => {
            renderWithRouter(<Harness />, { initialEntries: ["/"] });
        });
        act(() => screen.getByRole("button", { name: "Bewegte Objekte anhalten" }).focus());

        state = { ...state, showControl: false };
        act(() => forceRender());

        expect(screen.queryByRole("button", { name: /Bewegte Objekte/ })).not.toBeInTheDocument();
        expect(screen.getByLabelText("Den weltweiten Markt durchsuchen")).toHaveFocus();
    });
});
