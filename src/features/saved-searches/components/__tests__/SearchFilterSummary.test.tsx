import { fireEvent, render, screen } from "@testing-library/react";
import { GEOGRAPHIC_REFERENCE_RELEASE } from "@/data/internal/geography/GeographicCodes.ts";
import { describe, expect, it, vi } from "vitest";
import { SearchFilterSummary } from "../SearchFilterSummary.tsx";
import type { SearchFilterLocationInput } from "@/features/saved-searches/hooks/useSearchFilterCriteria.ts";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import {
    SEARCHABLE_LISTING_AVAILABILITIES,
    type SearchableListingAvailability,
} from "@/data/internal/product/ListingAvailability.ts";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";

const cc = (code: string) => code as CountryCode;

vi.mock("@/features/geography/hooks/useSubdivisionNames.ts", () => ({
    useSubdivisionNames: () => ({
        names: undefined,
        formatSubdivisionName: (code: string) => code,
    }),
}));

vi.mock("@/features/preferences/hooks/useUserPreferences.tsx", () => ({
    useUserPreferences: () => ({ preferences: { currency: "EUR" }, updatePreferences: vi.fn() }),
}));

function renderSummary(
    name: string,
    search: SearchFilterArguments,
    availability: SearchableListingAvailability[] = [...SEARCHABLE_LISTING_AVAILABILITIES],
    props: {
        showName?: boolean;
        onChangeStep?: (step: number) => void;
        location?: SearchFilterLocationInput;
    } = {},
) {
    return render(
        <SearchFilterSummary name={name} search={search} availability={availability} {...props} />,
    );
}

/** The value text of the row labelled `label`. */
function rowValue(label: string) {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

describe("SearchFilterSummary", () => {
    it("shows the name by default", () => {
        renderSummary("Barock Möbel", { q: "" });
        expect(rowValue("Name des Suchauftrags")).toHaveTextContent("Barock Möbel");
    });

    it("hides the name when showName is false", () => {
        renderSummary("Barock Möbel", { q: "" }, undefined, { showName: false });
        expect(screen.queryByText("Name des Suchauftrags")).not.toBeInTheDocument();
        expect(screen.queryByText("Barock Möbel")).not.toBeInTheDocument();
    });

    it("lists one row per wizard step", () => {
        renderSummary("Filter", { q: "" });
        expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
            "Name des Suchauftrags",
            "Suchbegriffe",
            "Preis & Status",
            "Standort",
            "Lieferung & Abholung",
            "Anbieter",
            "Zeitraum",
        ]);
    });

    it("shows a single query term with the singular label", () => {
        renderSummary("Filter", { q: "Tisch", queryTerms: ["Tisch"] });
        expect(rowValue("Suchbegriff")).toHaveTextContent("“Tisch”");
    });

    it("shows multiple query terms with the plural label", () => {
        renderSummary("Filter", { q: "Tisch", queryTerms: ["Tisch", "Stuhl"] });
        expect(rowValue("Suchbegriffe")).toHaveTextContent("“Tisch” · “Stuhl”");
    });

    it("shows 'any' for unset search terms, providers and dates", () => {
        renderSummary("Filter", { q: "" });
        expect(rowValue("Suchbegriffe")).toHaveTextContent("Beliebig");
        expect(rowValue("Anbieter")).toHaveTextContent("Beliebig");
        expect(rowValue("Zeitraum")).toHaveTextContent("Beliebig");
    });

    it("shows the price range and all states", () => {
        renderSummary("Filter", { q: "", priceFrom: 100, priceTo: 500 });
        expect(rowValue("Preis & Status")).toHaveTextContent(
            "Preisspanne: 100 €–500 € · Verfügbarkeit: Alle",
        );
    });

    it("shows the specific state, not 'all', when only one state is selected", () => {
        renderSummary("Filter", { q: "" }, ["AVAILABLE"]);
        expect(rowValue("Preis & Status")).toHaveTextContent("Verfügbarkeit: Verfügbar");
        expect(screen.queryByText(/Alle/)).not.toBeInTheDocument();
    });

    it("shows selected listing source count", () => {
        renderSummary("Filter", { q: "", listingSourceId: ["source-a", "source-b"] });
        expect(rowValue("Anbieter")).toHaveTextContent(
            "Anbieter einschließen: 2 Anbieter ausgewählt",
        );
    });

    it("shows date ranges", () => {
        renderSummary("Filter", { q: "", auctionDateFrom: new Date("2024-03-01") });
        expect(rowValue("Zeitraum")).toHaveTextContent("Auktionsdatum: Ab 1. März 2024");
    });

    it("hides the Change buttons without onChangeStep", () => {
        renderSummary("Filter", { q: "" });
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("shows 'any' for an unset location", () => {
        renderSummary("Filter", { q: "" });
        expect(rowValue("Standort")).toHaveTextContent("Beliebig");
    });

    it("names a new starting point by its label and a saved one generically", () => {
        const geography = {
            countries: [],
            subdivisions: [],
            origin: { latitude: 51.34, longitude: 12.37 },
            radius: { amount: 25, unit: "MILES" as const },
            mode: "APPROXIMATE" as const,
        };
        const { unmount } = renderSummary("Filter", { q: "" }, undefined, {
            location: { geography, originLabel: "Zuhause" },
        });
        expect(rowValue("Standort")).toHaveTextContent("Im Umkreis von 25 mi um Zuhause");
        unmount();

        renderSummary("Filter", { q: "" }, undefined, { location: { geography } });
        expect(rowValue("Standort")).toHaveTextContent(
            "Im Umkreis von 25 mi um den gespeicherten Ausgangspunkt",
        );
    });

    it("jumps back to the step of a row with Change", () => {
        const onChangeStep = vi.fn();
        renderSummary("Filter", { q: "" }, undefined, { onChangeStep });

        fireEvent.click(screen.getByRole("button", { name: "Name des Suchauftrags ändern" }));
        fireEvent.click(screen.getByRole("button", { name: "Suchbegriffe ändern" }));
        fireEvent.click(screen.getByRole("button", { name: "Preis & Status ändern" }));
        fireEvent.click(screen.getByRole("button", { name: "Standort ändern" }));
        fireEvent.click(screen.getByRole("button", { name: "Lieferung & Abholung ändern" }));
        fireEvent.click(screen.getByRole("button", { name: "Anbieter ändern" }));
        fireEvent.click(screen.getByRole("button", { name: "Zeitraum ändern" }));

        expect(onChangeStep.mock.calls).toEqual([[1], [1], [2], [3], [4], [5], [6]]);
    });

    describe("delivery & pick-up", () => {
        const base = { referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE } as const;

        it("shows Beliebig without delivery criteria", () => {
            renderSummary("Filter", { q: "" });
            expect(rowValue("Lieferung & Abholung")).toHaveTextContent("Beliebig");
        });

        it("names the country, a converted maximum and pick-up, and jumps to step 4", () => {
            const onChangeStep = vi.fn();
            renderSummary("Filter", { q: "" }, undefined, {
                onChangeStep,
                location: {
                    geography: undefined,
                    shipping: {
                        ...base,
                        country: cc("DE"),
                        interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1",
                        maximumPerItem: { amount: 4000, currency: "EUR" },
                        collectionOffered: true,
                    },
                },
            });
            const value = rowValue("Lieferung & Abholung");
            expect(value).toHaveTextContent("Liefert nach Deutschland");
            expect(value).toHaveTextContent("jede Währung umgerechnet");
            expect(value).toHaveTextContent("Abholung angeboten");
            fireEvent.click(screen.getByRole("button", { name: /Lieferung & Abholung/ }));
            expect(onChangeStep).toHaveBeenCalledWith(4);
        });

        it("keeps a source-currency maximum and a stored service apart", () => {
            renderSummary("Filter", { q: "" }, undefined, {
                location: {
                    geography: undefined,
                    shipping: {
                        ...base,
                        country: cc("FR"),
                        interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
                        service: "EXPRESS",
                        maximumPerItem: { amount: 4000, currency: "EUR" },
                    },
                },
            });
            const value = rowValue("Lieferung & Abholung");
            expect(value).toHaveTextContent("Versandart EXPRESS");
            expect(value).toHaveTextContent("nur Preise in EUR");
            expect(value).not.toHaveTextContent("umgerechnet");
        });

        it("only says that an unreadable predicate exists", () => {
            renderSummary("Filter", { q: "" }, undefined, {
                location: { geography: undefined, shipping: "UNSUPPORTED" },
            });
            expect(rowValue("Lieferung & Abholung")).toHaveTextContent(
                "Lieferkriterien festgelegt – hier nicht darstellbar",
            );
        });
    });
});
