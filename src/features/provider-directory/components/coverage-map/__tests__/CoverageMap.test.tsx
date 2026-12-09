import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoverageMap } from "@/features/provider-directory/components/coverage-map/CoverageMap.tsx";
import {
    coverageFixture,
    SAMPLE_COVERAGE,
} from "@/features/provider-directory/lib/__tests__/coverageFixture.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { renderWithQueryClient } from "@/test/utils.tsx";

const navigate = vi.fn();

vi.mock("@tanstack/react-router", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@tanstack/react-router")>()),
    useNavigate: () => navigate,
}));

const countryHref = (place: { slug: string }) => `/de/anbieter/${place.slug}`;

function panel() {
    return screen.getByRole("complementary");
}

/** The panel once the country names have loaded and filled it. */
function filledPanel() {
    return screen.findByRole("complementary");
}

function map() {
    return screen.getByRole("group", { name: /Händler nach Land|Auktionshäuser nach Land/ });
}

describe("CoverageMap", () => {
    beforeEach(() => navigate.mockClear());

    it("links every country with dealers, named with its figures", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );

        const germany = await screen.findByRole("link", {
            name: "Deutschland: 200 Händler von geschätzt rund 1.000",
        });
        expect(germany).toHaveAttribute("href", "/de/anbieter/deutschland");
        expect(
            screen.getByRole("link", { name: "Japan: 47 Händler, noch ohne Schätzung" }),
        ).toBeInTheDocument();
        expect(map()).toHaveAccessibleName("Händler nach Land: 508 Händler in 5 Ländern");
        // Countries without dealers are not links.
        expect(screen.queryByRole("link", { name: /^Polen/ })).not.toBeInTheDocument();
        expect(within(map()).getAllByRole("link")).toHaveLength(5);
    });

    it("opens on the country with most dealers, as a polite live region", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );

        expect(
            within(await filledPanel()).getByRole("heading", { name: "Frankreich" }),
        ).toBeInTheDocument();
        expect(panel()).toHaveAttribute("aria-live", "polite");
    });

    it("shows figures, the share and the country link for a covered country (state 01)", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );

        fireEvent.focus(await screen.findByRole("link", { name: /^Deutschland:/ }));

        const aside = panel();
        expect(within(aside).getByRole("heading", { name: "Deutschland" })).toBeInTheDocument();
        expect(within(aside).getByText("200")).toBeInTheDocument();
        expect(within(aside).getByText("~1.000")).toBeInTheDocument();
        expect(
            within(aside).getByText(/^Rund 20\s%\sder Händler, die nach unserer Schätzung/),
        ).toBeInTheDocument();
        const link = within(aside).getByRole("link", { name: "Händler in Deutschland anzeigen" });
        expect(link).toHaveAttribute("href", "/de/anbieter/deutschland");

        fireEvent.click(link);
        expect(navigate).toHaveBeenCalledWith({ href: "/de/anbieter/deutschland" });
    });

    it("says no estimate yet and shows no share for a covered country without an estimate", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );

        fireEvent.focus(await screen.findByRole("link", { name: /^Japan:/ }));

        expect(within(panel()).getByText("Noch keine Schätzung")).toBeInTheDocument();
        expect(within(panel()).queryByText(/^Rund/)).not.toBeInTheDocument();
    });

    it("invites a dealer suggestion for a country without dealers (state 02)", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );
        await screen.findByRole("link", { name: /^Deutschland:/ });

        const poland = screen.getByText("Polen: noch nicht erfasst").parentElement as Element;
        fireEvent.click(poland);

        const aside = panel();
        expect(within(aside).getByRole("heading", { name: "Polen" })).toBeInTheDocument();
        expect(
            within(aside).getByText(
                "Polen: Noch ist kein Händler gelistet. Kennen Sie einen, den wir aufnehmen sollten?",
            ),
        ).toBeInTheDocument();
        expect(
            within(aside).getByText("Geschätzt infrage kommende Händler: ~300"),
        ).toBeInTheDocument();
        const suggest = within(aside).getByRole("link", { name: "Händler vorschlagen" });
        const mailto = new URL(suggest.getAttribute("href") ?? "");
        expect(mailto.protocol).toBe("mailto:");
        expect(mailto.pathname).toBe("contact@aura-historia.com");
        expect(mailto.searchParams.get("subject")).toBe("Händlervorschlag: Polen");
        expect(mailto.searchParams.get("body")).toBe("Name des Händlers: \nWebsite: ");
    });

    it("hatches every country and says auction houses are not covered yet (state 03)", async () => {
        renderWithQueryClient(
            <CoverageMap
                coverage={SAMPLE_COVERAGE}
                type="AUCTION_HOUSE"
                countryHref={countryHref}
                initialCountry={"DE" as CountryCode}
            />,
        );

        const aside = await filledPanel();
        expect(within(aside).getByRole("heading", { name: "Deutschland" })).toBeInTheDocument();
        expect(
            within(aside).getByText(
                "Aura Historia erfasst noch keine Auktionshäuser. Händler sind in 5 Ländern gelistet.",
            ),
        ).toBeInTheDocument();
        expect(within(aside).queryByRole("link")).not.toBeInTheDocument();
        expect(map()).toHaveAccessibleName("Auktionshäuser nach Land: noch keine erfasst");
        expect(within(map()).queryAllByRole("link")).toHaveLength(0);
        expect(screen.getByText("0 Auktionshäuser")).toBeInTheDocument();
    });

    it("shows a tapped country in the panel before following its link", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );
        const germany = await screen.findByRole("link", { name: /^Deutschland:/ });

        fireEvent.pointerDown(germany, { pointerType: "touch" });
        fireEvent.click(germany);
        expect(navigate).not.toHaveBeenCalled();
        expect(within(panel()).getByRole("heading", { name: "Deutschland" })).toBeInTheDocument();

        fireEvent.pointerDown(germany, { pointerType: "touch" });
        fireEvent.click(germany);
        expect(navigate).toHaveBeenCalledWith({ href: "/de/anbieter/deutschland" });
    });

    it("follows a country link on the first mouse click", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );
        const germany = await screen.findByRole("link", { name: /^Deutschland:/ });

        fireEvent.pointerDown(germany, { pointerType: "mouse" });
        fireEvent.click(germany);
        expect(navigate).toHaveBeenCalledWith({ href: "/de/anbieter/deutschland" });
    });

    it("leaves a modified click to the browser", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );
        fireEvent.click(await screen.findByRole("link", { name: /^Deutschland:/ }), {
            ctrlKey: true,
        });
        expect(navigate).not.toHaveBeenCalled();
    });

    it("switches the map area with pressed buttons", async () => {
        const { container } = renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );
        const areas = screen.getByRole("group", { name: "Kartenausschnitt" });
        const world = within(areas).getByRole("button", { name: "Welt" });
        const europe = within(areas).getByRole("button", { name: "Europa" });
        expect(world).toHaveAttribute("aria-pressed", "true");
        expect(within(areas).getAllByRole("button")).toHaveLength(7);

        fireEvent.click(europe);

        expect(europe).toHaveAttribute("aria-pressed", "true");
        expect(world).toHaveAttribute("aria-pressed", "false");
        expect(container.querySelector("svg[viewBox]")).toHaveAttribute(
            "viewBox",
            "416 34 219 103",
        );
    });

    it("shows the snapshot date and the legend", async () => {
        renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" countryHref={countryHref} />,
        );
        expect(screen.getByText(/^Stand 8\. Dez/)).toBeInTheDocument();
        const legend = screen.getByRole("list", { name: "Legende" });
        expect(within(legend).getByText("Noch nicht erfasst")).toBeInTheDocument();
        expect(within(legend).getByText("Anteil der geschätzten Händler")).toBeInTheDocument();
        expect(within(legend).getByText("Noch keine Schätzung")).toBeInTheDocument();
    });

    it("places the host's How we estimate control in the legend", () => {
        renderWithQueryClient(
            <CoverageMap
                coverage={SAMPLE_COVERAGE}
                type="DEALER"
                countryHref={countryHref}
                estimateInfo={<button type="button">So schätzen wir</button>}
            />,
        );
        expect(
            within(screen.getByRole("list", { name: "Legende" })).getByRole("button", {
                name: "So schätzen wir",
            }),
        ).toBeInTheDocument();
    });

    it("draws plain outlines without a panel when there is no coverage", async () => {
        const { container } = renderWithQueryClient(
            <CoverageMap type="DEALER" countryHref={countryHref} />,
        );

        expect(
            screen.getByRole("group", {
                name: "Weltkarte der Länder, die Aura Historia abdeckt",
            }),
        ).toBeInTheDocument();
        expect(container.querySelectorAll("svg[viewBox] path").length).toBeGreaterThan(170);
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        // The live region stays mounted, empty and hidden, until there is a country to show.
        expect(container.querySelector("aside[aria-live='polite']")).toHaveAttribute("hidden");
    });

    it("renders the teaser hidden from assistive technology and without tab stops", async () => {
        const { container } = renderWithQueryClient(
            <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" variant="teaser" />,
        );
        // Let the place names load, which would turn covered countries into links elsewhere.
        await screen.findAllByText(/./);

        const figure = container.querySelector("figure");
        expect(figure).toHaveAttribute("aria-hidden", "true");
        expect(container.querySelectorAll("a, button, [tabindex]")).toHaveLength(0);
        expect(container.querySelector("aside")).toBeNull();
    });

    it("colours covered countries on the scale and hatches the rest", async () => {
        const { container } = renderWithQueryClient(
            <CoverageMap
                coverage={coverageFixture([
                    { country: "DE", sources: { DEALER: 200 }, estimate: { DEALER: 1000 } },
                ])}
                type="DEALER"
                countryHref={countryHref}
            />,
        );
        const germany = await screen.findByRole("link", { name: /^Deutschland:/ });

        expect(germany.querySelector("path")).toHaveStyle({ fill: "#ccb288" });
        const paraguay = screen.getByText("Paraguay: noch nicht erfasst").parentElement;
        expect(paraguay?.getAttribute("style")).toMatch(/fill: url\("?#coverage-hatch-/);
        expect(container.querySelector("pattern")).not.toBeNull();
    });
});
