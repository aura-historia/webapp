import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { PersonalizedShippingDetail } from "@/data/internal/shipping/ListingShipping.ts";
import { ListingShippingRows } from "@/features/product/shipping/components/ListingShippingRows.tsx";
import { renderWithRouter } from "@/test/utils.tsx";

const personal: PersonalizedShippingDetail = {
    destination: { referenceRelease: "iso-codes-4.20.1" as never, country: "AT" as CountryCode },
    eligibility: "OFFERED",
    options: [
        {
            service: "PARCEL",
            eligibility: "OFFERED",
            rate: {
                price: { kind: "FIXED", amount: { amountMinor: 3900, currency: "EUR" } },
                basis: "PER_ITEM",
            },
        },
    ],
};

describe("ListingShippingRows", () => {
    it("shows a skeleton with screen-reader text while checking", async () => {
        renderWithRouter(<ListingShippingRows viewer="checking" />);

        const checking = await screen.findByText("Lieferung an Ihren Suchstandort wird geprüft");
        expect(checking).toHaveClass("sr-only");
        expect(screen.queryByText("Nicht angegeben")).toBeInTheDocument(); // collection row
    });

    it("shows the assessed delivery row with its price", async () => {
        renderWithRouter(
            <ListingShippingRows
                viewer="assessed"
                personal={personal}
                shipping={{
                    terms: {
                        collection: {
                            dependency: "INDEPENDENT",
                            eligibility: "OFFERED",
                            arrangement: { kind: "BY_APPOINTMENT" },
                        },
                    },
                }}
            />,
        );

        expect(
            await screen.findByText("Möglich: Österreich", { exact: false }),
        ).toBeInTheDocument();
        expect(screen.getByText(/39,00\s€ pro Objekt/)).toBeInTheDocument();
        expect(screen.getByText("Nach Vereinbarung")).toBeInTheDocument();
        expect(
            screen.queryByText("Lieferung an Ihren Suchstandort wird geprüft"),
        ).not.toBeInTheDocument();
    });

    it("shows the personal row, not the skeleton, when an assessment arrives while checking", async () => {
        renderWithRouter(<ListingShippingRows viewer="checking" personal={personal} />);

        expect(
            await screen.findByText("Möglich: Österreich", { exact: false }),
        ).toBeInTheDocument();
        expect(
            screen.queryByText("Lieferung an Ihren Suchstandort wird geprüft"),
        ).not.toBeInTheDocument();
    });

    it("links Details to the delivery section", async () => {
        renderWithRouter(<ListingShippingRows viewer="signedOut" />);

        expect(await screen.findByRole("link", { name: "Details" })).toHaveAttribute(
            "href",
            "#delivery",
        );
        expect(screen.getByText("Nicht angegeben", { selector: "span" })).toBeInTheDocument();
    });
});
