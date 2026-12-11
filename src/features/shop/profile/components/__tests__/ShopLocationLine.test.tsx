import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ShopLocationLine } from "../ShopLocationLine.tsx";

vi.mock("@tanstack/react-router", () => ({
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

const GERMANY = { name: "Deutschland", segments: ["deutschland"] };
const BAVARIA = { name: "Bayern", segments: ["deutschland", "bayern"] };

describe("ShopLocationLine", () => {
    it("links the region and the country to their directory pages and names the site's roles", () => {
        render(
            <ShopLocationLine
                places={{ country: GERMANY, region: BAVARIA }}
                roles={["BUSINESS_PREMISES", "WAREHOUSE"]}
            />,
        );

        const line = screen.getByTestId("shop-location");
        expect(line).toHaveTextContent("Standort: Bayern, Deutschland · Geschäftsräume, Lager");
        expect(screen.getByRole("link", { name: "Bayern" })).toHaveAttribute(
            "href",
            "/de/providers/in/deutschland/bayern",
        );
        expect(screen.getByRole("link", { name: "Deutschland" })).toHaveAttribute(
            "href",
            "/de/providers/in/deutschland",
        );
    });

    it("names the country alone and leaves the roles out when the site has none", () => {
        render(<ShopLocationLine places={{ country: GERMANY }} roles={[]} />);

        expect(screen.getByTestId("shop-location")).toHaveTextContent(/^Standort: Deutschland$/);
        expect(screen.getAllByRole("link")).toHaveLength(1);
    });

    it("says what a registered or correspondence address is", () => {
        render(<ShopLocationLine places={{ country: GERMANY }} roles={["REGISTERED_ADDRESS"]} />);

        expect(screen.getByTestId("shop-location")).toHaveTextContent(
            "Deutschland · Eingetragene Anschrift",
        );
    });
});
