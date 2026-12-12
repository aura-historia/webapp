import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GEOGRAPHIC_REFERENCE_RELEASE } from "@/data/internal/geography/GeographicCodes.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import type { ShippingDestinationChoice } from "@/features/saved-searches/lib/savedSearchShipping.ts";
import { ShippingFilterFields } from "@/features/search/products/components/filters/ShippingFilter.tsx";
import { renderWithRouter, stubMatchMedia } from "@/test/utils.tsx";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";

const cc = (code: string) => code as CountryCode;

const HOME: ShippingDestinationChoice = {
    key: "address:a1",
    label: "Zuhause",
    country: cc("DE"),
    searchLocation: true,
    acceptance: { kind: "ADDRESS", addressId: "a1" },
};

async function renderFields(
    props: Partial<Parameters<typeof ShippingFilterFields>[0]> & {
        value?: ShippingSearch;
    } = {},
) {
    const onChange = vi.fn();
    await act(() =>
        renderWithRouter(
            <ShippingFilterFields
                value={undefined}
                variant="sheet"
                onChange={onChange}
                {...props}
            />,
        ),
    );
    return onChange;
}

describe("ShippingFilterFields", () => {
    beforeEach(() => {
        // Desktop: the picker opens as a popover.
        stubMatchMedia(() => true);
    });

    it("offers account destinations under Any country and reports the chosen one", async () => {
        const user = userEvent.setup();
        const onChange = await renderFields({ destinations: [HOME] });

        await user.click(screen.getByRole("button", { name: /Liefert nach/ }));
        const listbox = await screen.findByRole("listbox");
        const options = within(listbox).getAllByRole("option");
        expect(options[0]).toHaveTextContent("Beliebiges Land");
        expect(options[1]).toHaveTextContent("Zuhause");
        expect(options[1]).toHaveTextContent("Deutschland · Suchstandort");

        await user.click(options[1]);
        expect(onChange).toHaveBeenCalledWith(
            {
                country: cc("DE"),
                referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
                interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            },
            HOME,
        );
    });

    it("says that only the country of a chosen address is saved", async () => {
        await renderFields({
            destinations: [HOME],
            destination: HOME,
            value: {
                country: cc("DE"),
                referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
                interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            },
        });
        expect(screen.getByText(/Gespeichert wird nur das Land/)).toBeInTheDocument();
        expect(screen.getByText("Aus Zuhause")).toBeInTheDocument();
    });

    it("keeps saying that a maximum saved for one currency compares only that currency", async () => {
        await renderFields({
            value: {
                country: cc("FR"),
                referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
                interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
                maximumPerItem: { amount: 4000, currency: "EUR" },
            },
        });
        expect(screen.getByText("Nur Preise in EUR zählen. Bleibt wie gespeichert.")).toBeVisible();
        expect(screen.queryByText(/Preise in jeder Währung zählen/)).toBeNull();
    });

    it("keeps the source-currency interpretation when pick-up is added", async () => {
        const user = userEvent.setup();
        const value: ShippingSearch = {
            country: cc("FR"),
            referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
            interpretation: "WHOLE_COUNTRY_PER_ITEM_V1",
            service: "EXPRESS",
            maximumPerItem: { amount: 4000, currency: "EUR" },
        };
        const onChange = await renderFields({ value });
        await user.click(screen.getByRole("checkbox"));
        expect(onChange).toHaveBeenCalledWith({ ...value, collectionOffered: true }, undefined);
    });
});
