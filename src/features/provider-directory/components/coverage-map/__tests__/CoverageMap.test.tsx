import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { CoverageMap } from "@/features/provider-directory/components/coverage-map/CoverageMap.tsx";
import { COVERAGE_HOVER_DELAY_MS } from "@/features/provider-directory/hooks/useCoverageMapSelection.ts";
import {
    coverageFixture,
    SAMPLE_COVERAGE,
} from "@/features/provider-directory/lib/__tests__/coverageFixture.ts";
import { renderWithQueryClient } from "@/test/utils.tsx";

const navigate = vi.fn();

vi.mock("@tanstack/react-router", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@tanstack/react-router")>()),
    useNavigate: () => navigate,
}));

const countryHref = (place: { slug: string }) => `/de/anbieter/${place.slug}`;
const GERMANY_HREF = "/de/anbieter/deutschland";

function renderMap(type: "DEALER" | "AUCTION_HOUSE" = "DEALER") {
    return renderWithQueryClient(
        <CoverageMap coverage={SAMPLE_COVERAGE} type={type} countryHref={countryHref} />,
    );
}

function panel() {
    return screen.getByRole("complementary");
}

/** The panel once the country names have loaded and filled it. */
function filledPanel() {
    return screen.findByRole("complementary");
}

function panelHeading() {
    return within(panel()).getByRole("heading").textContent;
}

function map() {
    return screen.getByRole("group", { name: /Händler nach Land|Auktionshäuser nach Land/ });
}

/** A plain country (no link) by the title it carries once the names have loaded. */
function plainCountry(title: string): Element {
    const path = screen.getByText(title).parentElement;
    if (!path) throw new Error(`No country titled ${title}`);
    return path;
}

function wait(ms: number) {
    return act(() => new Promise((resolve) => setTimeout(resolve, ms)));
}

describe("CoverageMap", () => {
    beforeEach(() => navigate.mockClear());

    it("links every country with dealers, named with its figures", async () => {
        renderMap();

        const germany = await screen.findByRole("link", {
            name: "Deutschland: 200 Händler von geschätzt rund 1.000",
        });
        expect(germany).toHaveAttribute("href", GERMANY_HREF);
        expect(
            screen.getByRole("link", { name: "Japan: 47 Händler, noch ohne Schätzung" }),
        ).toBeInTheDocument();
        expect(map()).toHaveAccessibleName("Händler nach Land: 508 Händler in 5 Ländern");
        // Countries without dealers are not links.
        expect(screen.queryByRole("link", { name: /^Polen/ })).not.toBeInTheDocument();
        expect(within(map()).getAllByRole("link")).toHaveLength(5);
    });

    it("names only the sources located in a country in the map's label", async () => {
        renderWithQueryClient(
            <CoverageMap
                coverage={coverageFixture([{ country: "DE", sources: { DEALER: 3 } }], {
                    DEALER: 4,
                })}
                type="DEALER"
                countryHref={countryHref}
            />,
        );
        expect(map()).toHaveAccessibleName("Händler nach Land: 3 Händler in 1 Land");
    });

    it("opens on the country with most dealers, as an atomic polite live region", async () => {
        renderMap();

        const aside = await filledPanel();
        expect(within(aside).getByRole("heading", { name: "Frankreich" })).toBeInTheDocument();
        expect(aside).toHaveAttribute("aria-live", "polite");
        expect(aside).toHaveAttribute("aria-atomic", "true");
    });

    it("shows figures, the share and the country link for a covered country (state 01)", async () => {
        renderMap();

        fireEvent.focus(await screen.findByRole("link", { name: /^Deutschland:/ }));

        const aside = panel();
        expect(within(aside).getByRole("heading", { name: "Deutschland" })).toBeInTheDocument();
        expect(within(aside).getByText("200")).toBeInTheDocument();
        expect(within(aside).getByText("~1.000")).toBeInTheDocument();
        expect(aside.querySelector("[data-share-bar]")).toHaveStyle({
            width: "20%",
            background: "#ccb288",
        });
        const link = within(aside).getByRole("link", { name: "Händler anzeigen: Deutschland" });
        expect(link).toHaveAttribute("href", GERMANY_HREF);

        fireEvent.click(link);
        expect(navigate).toHaveBeenCalledWith({ href: GERMANY_HREF });
    });

    it("keeps a sliver of share bar for a share that would round to 0", async () => {
        renderMap();

        fireEvent.focus(await screen.findByRole("link", { name: /^Vereinigte Staaten:/ }));

        expect(panel().querySelector("[data-share-bar]")).toHaveStyle({ width: "2%" });
    });

    it("says no estimate yet and shows no share for a covered country without an estimate", async () => {
        renderMap();

        fireEvent.focus(await screen.findByRole("link", { name: /^Japan:/ }));

        expect(within(panel()).getByText("Noch keine Schätzung")).toBeInTheDocument();
        expect(panel().querySelector("[data-share-bar]")).toBeNull();
    });

    it("invites a dealer suggestion for a country without dealers (state 02)", async () => {
        renderMap();
        await screen.findByRole("link", { name: /^Deutschland:/ });

        fireEvent.click(plainCountry("Polen: noch nicht erfasst"));

        const aside = panel();
        expect(within(aside).getByRole("heading", { name: "Polen" })).toBeInTheDocument();
        expect(
            within(aside).getByText(
                "Hier ist noch kein Händler gelistet. Kennen Sie einen, den wir aufnehmen sollten?",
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
        expect(plainCountry("Deutschland: noch nicht erfasst").getAttribute("style")).toMatch(
            /fill: url\("?#coverage-hatch-/,
        );
        expect(screen.getByText("0 Auktionshäuser")).toBeInTheDocument();
    });

    describe("country links", () => {
        it("shows a tapped country in the panel before following its link", async () => {
            renderMap();
            const germany = await screen.findByRole("link", { name: /^Deutschland:/ });

            // A tap on a phone: pointerdown, then focus from the compatibility mousedown, then click.
            fireEvent.pointerDown(germany, { pointerType: "touch" });
            fireEvent.focus(germany);
            fireEvent.click(germany, { detail: 1 });
            expect(navigate).not.toHaveBeenCalled();
            expect(panelHeading()).toBe("Deutschland");

            fireEvent.pointerDown(germany, { pointerType: "touch" });
            fireEvent.focus(germany);
            fireEvent.click(germany, { detail: 1 });
            expect(navigate).toHaveBeenCalledWith({ href: GERMANY_HREF });
        });

        it("treats a pen like a finger", async () => {
            renderMap();
            const germany = await screen.findByRole("link", { name: /^Deutschland:/ });

            fireEvent.pointerDown(germany, { pointerType: "pen" });
            fireEvent.click(germany, { detail: 1 });
            expect(navigate).not.toHaveBeenCalled();
            expect(panelHeading()).toBe("Deutschland");
        });

        it("follows a country link on the first mouse click", async () => {
            renderMap();
            const germany = await screen.findByRole("link", { name: /^Deutschland:/ });

            fireEvent.pointerDown(germany, { pointerType: "mouse" });
            fireEvent.click(germany, { detail: 1 });
            expect(navigate).toHaveBeenCalledWith({ href: GERMANY_HREF });
        });

        it("follows a link activated from the keyboard, even after a cancelled touch", async () => {
            renderMap();
            const germany = await screen.findByRole("link", { name: /^Deutschland:/ });
            const japan = screen.getByRole("link", { name: /^Japan:/ });

            // A touch that turned into a scroll: no click follows it.
            fireEvent.pointerDown(japan, { pointerType: "touch" });
            fireEvent.focus(germany);
            fireEvent.click(germany, { detail: 0 });
            expect(navigate).toHaveBeenCalledWith({ href: GERMANY_HREF });

            navigate.mockClear();
            fireEvent.pointerDown(japan, { pointerType: "touch" });
            fireEvent.focus(japan);
            fireEvent.click(japan, { detail: 0 });
            expect(navigate).toHaveBeenCalledWith({ href: "/de/anbieter/japan" });
        });

        it("leaves a modified click to the browser", async () => {
            renderMap();
            fireEvent.click(await screen.findByRole("link", { name: /^Deutschland:/ }), {
                ctrlKey: true,
                detail: 1,
            });
            expect(navigate).not.toHaveBeenCalled();
        });
    });

    describe("hover", () => {
        it("shows a country the mouse rests on", async () => {
            renderMap();
            const germany = await screen.findByRole("link", { name: /^Deutschland:/ });
            expect(panelHeading()).toBe("Frankreich");

            fireEvent.pointerOver(germany, { pointerType: "mouse" });
            expect(panelHeading()).toBe("Frankreich");
            await waitFor(() => expect(panelHeading()).toBe("Deutschland"));
        });

        it("keeps the chosen country while the mouse crosses others on its way to the panel", async () => {
            renderMap();
            await screen.findByRole("link", { name: /^Deutschland:/ });
            fireEvent.click(plainCountry("Polen: noch nicht erfasst"), { detail: 1 });
            expect(panelHeading()).toBe("Polen");

            const chile = plainCountry("Chile: noch nicht erfasst");
            fireEvent.pointerOver(chile, { pointerType: "mouse" });
            fireEvent.pointerOut(chile, { pointerType: "mouse" });
            await wait(COVERAGE_HOVER_DELAY_MS * 2);

            expect(panelHeading()).toBe("Polen");
        });

        it("ignores touch hover, which a tap handles", async () => {
            renderMap();
            const germany = await screen.findByRole("link", { name: /^Deutschland:/ });

            fireEvent.pointerOver(germany, { pointerType: "touch" });
            await wait(COVERAGE_HOVER_DELAY_MS * 2);

            expect(panelHeading()).toBe("Frankreich");
        });
    });

    it("switches the map area with pressed buttons", async () => {
        const { container } = renderMap();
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

    it("shows the snapshot date and the legend", () => {
        renderMap();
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

    it("colours covered countries on the scale", async () => {
        renderWithQueryClient(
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
        expect(plainCountry("Paraguay: noch nicht erfasst").getAttribute("style")).toMatch(
            /fill: url\("?#coverage-hatch-/,
        );
    });

    describe("once the place names have loaded", () => {
        /** Renders `ui` beside an interactive map, and waits until that map has its links. */
        async function renderBesideLoadedMap(ui: React.ReactElement) {
            const { container } = renderWithQueryClient(
                <>
                    <div data-testid="subject">{ui}</div>
                    <CoverageMap
                        coverage={SAMPLE_COVERAGE}
                        type="DEALER"
                        countryHref={countryHref}
                    />
                </>,
            );
            await screen.findByRole("link", { name: /^Deutschland:/ });
            return container.querySelector("[data-testid='subject']") as HTMLElement;
        }

        it("draws plain outlines without links or a panel when there is no coverage", async () => {
            const subject = await renderBesideLoadedMap(
                <CoverageMap type="DEALER" countryHref={countryHref} />,
            );

            expect(
                within(subject).getByRole("group", {
                    name: "Weltkarte der Länder, die Aura Historia abdeckt",
                }),
            ).toBeInTheDocument();
            expect(subject.querySelectorAll("svg[viewBox] path").length).toBeGreaterThan(170);
            expect(subject.querySelectorAll("svg a")).toHaveLength(0);
            // The live region stays mounted, empty and hidden, until there is a country to show.
            expect(subject.querySelector("aside[aria-live='polite']")).toHaveAttribute("hidden");
        });

        it("renders the teaser hidden from assistive technology and without tab stops", async () => {
            const subject = await renderBesideLoadedMap(
                <CoverageMap coverage={SAMPLE_COVERAGE} type="DEALER" variant="teaser" />,
            );

            expect(subject.querySelector("figure")).toHaveAttribute("aria-hidden", "true");
            expect(subject.querySelectorAll("a, button, [tabindex]")).toHaveLength(0);
            expect(subject.querySelector("aside")).toBeNull();
            expect(subject.querySelector("title")).toBeNull();
            expect(
                within(subject).getByText(
                    "Gezählt werden nur Händler, deren Angebote wir derzeit erfassen",
                ),
            ).not.toHaveClass("invisible");
        });

        it("holds the teaser's footnote line while its snapshot loads", async () => {
            const subject = await renderBesideLoadedMap(
                <CoverageMap type="DEALER" variant="teaser" />,
            );

            const footnote = within(subject).getByText(
                "Gezählt werden nur Händler, deren Angebote wir derzeit erfassen",
            );
            expect(footnote).toHaveClass("invisible");
        });
    });
});
