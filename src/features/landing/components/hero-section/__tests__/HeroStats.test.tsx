import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithRouter } from "@/test/utils.tsx";
import { HeroStats } from "../HeroStats.tsx";

const mockUsePublicOverview = vi.hoisted(() => vi.fn());

vi.mock("@/features/landing/hooks/usePublicOverview.ts", () => ({
    usePublicOverview: mockUsePublicOverview,
}));

const overview = {
    asOf: new Date("2026-10-21T15:00:00Z"),
    sourcesIndexed: 1240,
    sourcesIndexedByType: {
        dealers: 1180,
        auctionHouses: 42,
        marketplaces: 12,
        auctionPlatforms: 6,
    },
    liveObjects: 182450,
    countries: 18,
    languages: 9,
    newObjectsLast7Days: 3120,
};

async function renderStats() {
    let container: HTMLElement | undefined;
    await act(async () => {
        container = renderWithRouter(<HeroStats />, { initialEntries: ["/"] }).container;
    });
    return container as HTMLElement;
}

/** The figures in reading order, without the separators, soft hyphens or no-break spaces. */
function statTexts(container: HTMLElement): string[] {
    return Array.from(container.querySelectorAll("li:not([aria-hidden])"), (item) =>
        (item.textContent ?? "").replaceAll("\u00ad", "").replaceAll("\u00a0", " "),
    );
}

describe("HeroStats", () => {
    beforeEach(() => {
        mockUsePublicOverview.mockReset();
    });

    it("lists sources by type, the reach and the weekly growth, exactly and in the page language", async () => {
        mockUsePublicOverview.mockReturnValue({ data: overview, isPending: false });
        const container = await renderStats();

        expect(statTexts(container)).toEqual([
            "1.180 Händler",
            "42 Auktionshäuser",
            "6 Auktionsplattformen",
            "12 Marktplätze",
            "182.450 Aktive Objekte",
            "3.120 In den letzten 7 Tagen hinzugefügt",
            "18 Länder",
        ]);
    });

    it("links the weekly figure to the newest listings in search", async () => {
        mockUsePublicOverview.mockReturnValue({ data: overview, isPending: false });
        await renderStats();

        expect(
            screen.getByRole("link", { name: "3.120 In den letzten 7 Tagen hinzugefügt" }),
        ).toHaveAttribute("href", "/de/search?sortField=CREATION_DATE&sortOrder=DESC");
    });

    it("uses the singular label for a figure of one", async () => {
        mockUsePublicOverview.mockReturnValue({
            data: { ...overview, countries: 1 },
            isPending: false,
        });
        const container = await renderStats();

        expect(statTexts(container)).toContain("1 Land");
    });

    it("leaves out figures at zero and keeps the rest in order", async () => {
        mockUsePublicOverview.mockReturnValue({
            data: {
                ...overview,
                sourcesIndexedByType: {
                    dealers: 1180,
                    auctionHouses: 0,
                    marketplaces: 0,
                    auctionPlatforms: 0,
                },
                newObjectsLast7Days: 0,
            },
            isPending: false,
        });
        const container = await renderStats();

        expect(statTexts(container)).toEqual([
            "1.180 Händler",
            "182.450 Aktive Objekte",
            "18 Länder",
        ]);
        expect(container.querySelectorAll("li[aria-hidden]")).toHaveLength(2);
    });

    it("shortens live and weekly objects from a million", async () => {
        mockUsePublicOverview.mockReturnValue({
            data: { ...overview, liveObjects: 1_800_000, newObjectsLast7Days: 1_044_298 },
            isPending: false,
        });
        const container = await renderStats();

        expect(statTexts(container)).toContain("1,8 Mio. Aktive Objekte");
        expect(statTexts(container)).toContain("1 Mio. In den letzten 7 Tagen hinzugefügt");
    });

    it("holds the line's room while the counts load", async () => {
        mockUsePublicOverview.mockReturnValue({ data: undefined, isPending: true });
        const container = await renderStats();

        expect(container.querySelector("[aria-hidden='true']")).toBeInTheDocument();
        expect(container.querySelector("ul")).not.toBeInTheDocument();
    });

    it("leaves the line out when every figure is zero", async () => {
        mockUsePublicOverview.mockReturnValue({
            data: {
                ...overview,
                sourcesIndexedByType: {
                    dealers: 0,
                    auctionHouses: 0,
                    marketplaces: 0,
                    auctionPlatforms: 0,
                },
                liveObjects: 0,
                countries: 0,
                newObjectsLast7Days: 0,
            },
            isPending: false,
        });
        const container = await renderStats();

        expect(container.querySelector("ul")).not.toBeInTheDocument();
    });

    it("leaves the line out when the figures cannot be read", async () => {
        mockUsePublicOverview.mockReturnValue({ data: undefined, isPending: false });
        const container = await renderStats();

        expect(container.querySelector("ul")).not.toBeInTheDocument();
        expect(container.querySelector("[aria-hidden='true']")).not.toBeInTheDocument();
    });
});
