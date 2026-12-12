import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingGeography } from "@/data/internal/geography/ListingGeography.ts";
import { renderWithQueryClient } from "@/test/utils.tsx";
import { ListingProviderLocationRow } from "../ListingProviderLocationRow.tsx";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@tanstack/react-router")>()),
    Link: ({
        params,
        children,
        className,
    }: {
        params: (current: Record<string, string>) => { _splat: string };
        children?: ReactNode;
        className?: string;
    }) => (
        <a href={`/de/providers/in/${params({ lng: "de" })._splat}`} className={className}>
            {children}
        </a>
    ),
}));

function geography(overrides: Partial<ListingGeography> = {}): ListingGeography {
    return {
        locationId: "ploc_01kcd2r7hsfvbs4t2y3kz6m8qa",
        basis: "SOURCE_DEFAULT_DERIVED",
        referenceRelease: "iso-codes-4.20.1",
        country: "DE" as CountryCode,
        subdivision: "DE-BY" as SubdivisionCode,
        ...overrides,
    };
}

describe("ListingProviderLocationRow", () => {
    it("names the provider's region and country, each linked to its directory page", async () => {
        renderWithQueryClient(<ListingProviderLocationRow geography={geography()} />);

        const value = await screen.findByTestId("listing-provider-location");
        expect(value).toHaveTextContent(/^Standort: Bayern, Deutschland$/);
        expect(screen.getByRole("term")).toHaveTextContent("Anbieter");
        expect(screen.getByRole("link", { name: "Bayern" })).toHaveAttribute(
            "href",
            "/de/providers/in/deutschland/bayern",
        );
        expect(screen.getByRole("link", { name: "Deutschland" })).toHaveAttribute(
            "href",
            "/de/providers/in/deutschland",
        );
    });

    it("names the country alone without a subdivision", async () => {
        const { subdivision: _subdivision, ...countryOnly } = geography({
            country: "CH" as CountryCode,
        });
        renderWithQueryClient(<ListingProviderLocationRow geography={countryOnly} />);

        expect(await screen.findByTestId("listing-provider-location")).toHaveTextContent(
            /^Standort: Schweiz$/,
        );
        expect(screen.getAllByRole("link")).toHaveLength(1);
    });

    it("takes the country from the subdivision when only that is known", async () => {
        const { country: _country, ...subdivisionOnly } = geography();
        renderWithQueryClient(<ListingProviderLocationRow geography={subdivisionOnly} />);

        expect(await screen.findByTestId("listing-provider-location")).toHaveTextContent(
            /^Standort: Bayern, Deutschland$/,
        );
    });

    it("renders nothing without a location", () => {
        const { container } = renderWithQueryClient(
            <ListingProviderLocationRow geography={undefined} />,
        );

        expect(container).toBeEmptyDOMElement();
    });

    it("joins the delivery rows below it, or closes itself when none follow", async () => {
        const { unmount } = renderWithQueryClient(
            <ListingProviderLocationRow geography={geography()} />,
        );
        const joined = (await screen.findByTestId("listing-provider-location")).parentElement;
        expect(joined).toHaveClass("border-b-0");
        unmount();

        renderWithQueryClient(<ListingProviderLocationRow geography={geography()} last />);
        const last = (await screen.findByTestId("listing-provider-location")).parentElement;
        expect(last).not.toHaveClass("border-b-0");
    });
});
