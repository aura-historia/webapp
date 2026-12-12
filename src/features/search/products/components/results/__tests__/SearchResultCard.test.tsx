import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ListingGeography } from "@/data/internal/geography/ListingGeography.ts";
import { SearchResultCard } from "@/features/search/products/components/results/SearchResultCard.tsx";
import { makeProductListing, makeProductListingUserState } from "@/test/fixtures.ts";
import { renderWithRouter } from "@/test/utils.tsx";

function geography(overrides: Partial<ListingGeography>): ListingGeography {
    return {
        locationId: "loc_1",
        basis: "SOURCE_DEFAULT_DERIVED",
        referenceRelease: "iso-codes-4.20.1",
        ...overrides,
    } as ListingGeography;
}

const premisesNearby = geography({
    country: "DE" as never,
    subdivision: "DE-SN" as never,
    distanceKm: 3.44,
    position: { point: { latitude: 51.3, longitude: 12.3 }, precision: "PREMISES" },
});

/** The card's facts line, with `Intl`'s no-break spaces made plain. */
async function factsLine() {
    const line = await screen.findByTestId("listing-card-facts");
    return { line, text: line.textContent?.replace(/[  ]/g, " ") ?? "" };
}

describe("SearchResultCard layout", () => {
    it("has no Details link and shows the availability in the footer", async () => {
        renderWithRouter(<SearchResultCard product={makeProductListing()} />);

        await waitFor(() => expect(screen.getAllByText(/Antique Chair/).length).toBeGreaterThan(0));
        expect(screen.queryByText("Details")).not.toBeInTheDocument();
        const toProvider = screen.getByText("Zur Seite des Anbieters");
        expect(toProvider.closest("div")?.textContent).toContain("Auf Lager");
    });
});

describe("SearchResultCard facts line", () => {
    it("shows the distance rounded by precision and never the place name", async () => {
        renderWithRouter(
            <SearchResultCard
                product={makeProductListing({ geography: premisesNearby })}
                distanceUnit="KILOMETERS"
            />,
        );

        const { text } = await factsLine();
        expect(text).toContain("3,4 km bis zum erfassten Standort des Anbieters");
        expect(text).not.toMatch(/Sachsen|Deutschland|DE-SN/);
    });

    it("marks a locality-level distance as approximate", async () => {
        renderWithRouter(
            <SearchResultCard
                product={makeProductListing({
                    geography: geography({
                        country: "DE" as never,
                        distanceKm: 38,
                        position: {
                            point: { latitude: 51.3, longitude: 12.3 },
                            precision: "LOCALITY",
                        },
                    }),
                })}
                distanceUnit="KILOMETERS"
            />,
        );

        const { text } = await factsLine();
        expect(text).toContain("40 km bis zum erfassten Standort des Anbieters");
        expect(text).not.toContain("etwa");
        expect(text).not.toContain("Deutschland");
    });

    it("shows no line in a region search without shipping, nor without geography", async () => {
        const { unmount } = renderWithRouter(
            <SearchResultCard
                product={makeProductListing({ geography: geography({ country: "AT" as never }) })}
            />,
        );
        await screen.findByText("Antique Chair");
        expect(screen.queryByTestId("listing-card-facts")).not.toBeInTheDocument();
        expect(screen.queryByText(/Österreich/)).not.toBeInTheDocument();
        unmount();

        renderWithRouter(
            <SearchResultCard product={makeProductListing({ geography: undefined })} />,
        );
        await screen.findByText("Antique Chair");
        expect(screen.queryByTestId("listing-card-facts")).not.toBeInTheDocument();
    });

    it("shows the delivery fact alone without a distance", async () => {
        renderWithRouter(
            <SearchResultCard
                product={makeProductListing({
                    geography: geography({ country: "AT" as never }),
                    shipping: { eligibility: "OFFERED" },
                })}
            />,
        );

        const { text } = await factsLine();
        expect(text).toContain("Lieferung angeboten");
        expect(text).not.toContain("bis zum erfassten Standort");
    });

    it("shows the distance and the delivery fact together", async () => {
        renderWithRouter(
            <SearchResultCard
                product={makeProductListing({
                    geography: premisesNearby,
                    shipping: {
                        eligibility: "NOT_OFFERED",
                        collection: { eligibility: "OFFERED" },
                    },
                })}
                distanceUnit="KILOMETERS"
            />,
        );

        const { text } = await factsLine();
        expect(text).toContain("3,4 km bis zum erfassten Standort des Anbieters. Nur Abholung");
    });

    it("shows the personal preview price", async () => {
        renderWithRouter(
            <SearchResultCard
                product={makeProductListing({
                    shipping: { eligibility: "OFFERED" },
                    userState: {
                        ...makeProductListingUserState(),
                        shipping: {
                            eligibility: "OFFERED",
                            pricePreview: {
                                service: "PARCEL",
                                basis: "PER_ITEM",
                                price: {
                                    kind: "FIXED",
                                    amount: { amountMinor: 4500, currency: "EUR" },
                                },
                            },
                        },
                    },
                })}
            />,
        );

        const { line, text } = await factsLine();
        expect(text).not.toContain("Lieferung angeboten");
        // The card shows the short wording beside the truck; screen readers get the full sentence.
        const plainText = (element: Element | null) =>
            element?.textContent?.replace(/[\u00a0\u202f]/g, " ");
        const shown = line.querySelector("[aria-hidden='true']");
        expect(plainText(shown)).toContain("Versand 45,00 €");
        expect(plainText(shown)).not.toContain("pro Objekt");
        expect(plainText(line.querySelector(".sr-only"))).toBe(
            "Liefert zu Ihnen, 45,00 € pro Objekt",
        );
    });

    it("leaves out a delivery the backend could not decide for the viewer (#1505)", async () => {
        const undetermined = {
            ...makeProductListingUserState(),
            shipping: {
                requiredInputs: ["POSTAL_CODE" as const],
                explanations: [{ code: "INCOMPLETE_COVERAGE" as const }],
            },
        };
        const { unmount } = renderWithRouter(
            <SearchResultCard product={makeProductListing({ userState: undetermined })} />,
        );
        await screen.findByText("Antique Chair");
        expect(screen.queryByTestId("listing-card-facts")).not.toBeInTheDocument();
        unmount();

        renderWithRouter(
            <SearchResultCard
                product={makeProductListing({
                    geography: premisesNearby,
                    userState: undetermined,
                })}
                distanceUnit="KILOMETERS"
            />,
        );
        const { line, text } = await factsLine();
        expect(text).toContain("3,4 km bis zum erfassten Standort des Anbieters");
        expect(text).not.toMatch(/unklar/i);
        expect(line.querySelector(".bg-line-strong")).toBeNull();
    });

    it("shows no line on a withdrawn listing", async () => {
        renderWithRouter(
            <SearchResultCard
                product={makeProductListing({
                    lifecycle: "WITHDRAWN",
                    geography: premisesNearby,
                    shipping: { eligibility: "OFFERED" },
                })}
                distanceUnit="KILOMETERS"
            />,
        );

        await waitFor(() => expect(screen.getAllByText(/Antique Chair/).length).toBeGreaterThan(0));
        expect(screen.queryByTestId("listing-card-facts")).not.toBeInTheDocument();
    });
});
