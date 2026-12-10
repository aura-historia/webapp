import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { PersonalizedShippingDetail } from "@/data/internal/shipping/ListingShipping.ts";
import { ListingShippingRows } from "@/features/product/shipping/components/ListingShippingRows.tsx";
import { renderWithRouter, stubMatchMedia } from "@/test/utils.tsx";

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
        expect(screen.getByText("Nicht angegeben")).toBeInTheDocument(); // collection row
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

    describe("details", () => {
        afterEach(() => vi.unstubAllGlobals());

        it.each([
            ["a dialog on wide screens", true],
            ["a bottom sheet on narrow screens", false],
        ])("opens the delivery details in %s and closes them again", async (_, wide) => {
            stubMatchMedia(() => wide);
            const user = userEvent.setup();
            renderWithRouter(<ListingShippingRows viewer="signedOut" />);

            const details = await screen.findByRole("button", { name: "Details" });
            expect(details).toHaveAttribute("aria-haspopup", "dialog");
            expect(screen.getByText("Nicht angegeben", { selector: "span" })).toBeInTheDocument();
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

            await user.click(details);
            const dialog = await screen.findByRole("dialog", { name: "Lieferung & Abholung" });
            expect(dialog).toHaveTextContent("Melden Sie sich an");

            // The dialog has its close button; the sheet, like every sheet, closes with Escape.
            if (wide) await user.click(screen.getByRole("button", { name: "Schließen" }));
            else await user.keyboard("{Escape}");
            // The sheet's exit animation never ends in jsdom: closed is enough.
            await waitFor(() =>
                expect(screen.queryByRole("dialog")?.getAttribute("data-state") ?? "closed").toBe(
                    "closed",
                ),
            );
        });
    });
});
