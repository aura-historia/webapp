import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ListingShippingDisclosure } from "@/components/common/ListingShippingDisclosure.tsx";
import type { PersonalizedShippingSummary } from "@/data/internal/shipping/ListingShipping.ts";

const amazon = { provider: "Amazon Location Service", url: "https://example.com/amazon" };
const other = { provider: "Other Geodata", url: "https://example.com/other" };

function display(currency: "EUR" | "CHF", capturedAt: string) {
    return { currency, fxRateId: `fxr-${capturedAt}`, capturedAt: new Date(capturedAt) };
}

function listing(shipping?: PersonalizedShippingSummary) {
    return { userState: shipping ? { shipping } : {} };
}

describe("ListingShippingDisclosure", () => {
    it("renders nothing without an assessment that needs disclosing", () => {
        const { container } = render(
            <ListingShippingDisclosure
                listings={[{}, { userState: null }, listing(), listing({ eligibility: "OFFERED" })]}
            />,
        );

        expect(container).toBeEmptyDOMElement();
        expect(screen.queryByTestId("listing-shipping-disclosure")).not.toBeInTheDocument();
    });

    it("names each distinct attribution once, linked by its provider name", () => {
        render(
            <ListingShippingDisclosure
                listings={[
                    listing({ eligibility: "OFFERED", attribution: amazon }),
                    listing({ eligibility: "NOT_OFFERED", attribution: amazon }),
                    listing({ eligibility: "OFFERED", attribution: other }),
                ]}
            />,
        );

        const links = screen.getAllByRole("link");
        expect(links.map((link) => link.textContent)).toEqual([amazon.provider, other.provider]);
        const link = screen.getByRole("link", { name: amazon.provider });
        expect(link).toHaveAttribute("href", amazon.url);
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
        expect(link.parentElement).toHaveTextContent(
            "Der Gebietsabgleich nutzt Daten von Amazon Location Service",
        );
    });

    it("notes one conversion per currency and UTC date", () => {
        render(
            <ListingShippingDisclosure
                listings={[
                    // Same UTC day (though the next day in Europe for the second one): one line.
                    listing({ display: display("EUR", "2026-03-04T08:00:00Z") }),
                    listing({ display: display("EUR", "2026-03-04T23:30:00Z") }),
                    listing({ display: display("EUR", "2026-03-05T08:00:00Z") }),
                    listing({ display: display("CHF", "2026-03-04T08:00:00Z") }),
                ]}
            />,
        );

        const lines = screen.getAllByText(/^Versandpreise in /).map((line) => line.textContent);
        expect(lines).toEqual([
            "Versandpreise in EUR sind mit Wechselkursen vom 04.03.2026 umgerechnet.",
            "Versandpreise in EUR sind mit Wechselkursen vom 05.03.2026 umgerechnet.",
            "Versandpreise in CHF sind mit Wechselkursen vom 04.03.2026 umgerechnet.",
        ]);
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
});
