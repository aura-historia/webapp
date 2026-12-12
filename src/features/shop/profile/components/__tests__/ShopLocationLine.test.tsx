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
    it("links the region and the country to their directory pages", () => {
        render(<ShopLocationLine places={{ country: GERMANY, region: BAVARIA }} />);

        const line = screen.getByTestId("shop-location");
        expect(line).toHaveTextContent(/^Standort: Bayern, Deutschland$/);
        expect(screen.getByRole("link", { name: "Bayern" })).toHaveAttribute(
            "href",
            "/de/providers/in/deutschland/bayern",
        );
        expect(screen.getByRole("link", { name: "Deutschland" })).toHaveAttribute(
            "href",
            "/de/providers/in/deutschland",
        );
    });

    it("names the country alone without a region", () => {
        render(<ShopLocationLine places={{ country: GERMANY }} />);

        expect(screen.getByTestId("shop-location")).toHaveTextContent(/^Standort: Deutschland$/);
        expect(screen.getAllByRole("link")).toHaveLength(1);
    });
});
