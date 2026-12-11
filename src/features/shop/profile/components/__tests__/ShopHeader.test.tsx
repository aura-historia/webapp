import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
import { makePublicListingSource } from "@/test/fixtures.ts";
import { ShopHeader } from "../ShopHeader.tsx";

function renderWithQueryClient(ui: ReactElement) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

vi.mock("@tanstack/react-router", () => ({
    Link: ({
        to,
        search,
        params,
        children,
        className,
    }: {
        to: string;
        search?: Record<string, string | boolean>;
        params?: true | ((current: Record<string, string>) => Record<string, string>);
        children?: ReactNode;
        className?: string;
    }) => {
        // Place links (`/providers/in/$`) name their path in `_splat`.
        const splat = typeof params === "function" ? params({ lng: "de" })._splat : undefined;
        // `/$lng/providers/in/$`: the language, then the splat as the last segment.
        const path = to.replace(/^\/\$lng\//, "/de/").replace(/\/\$$/, splat ? `/${splat}` : "");
        const query = search
            ? `?${new URLSearchParams(
                  Object.entries(search).map(([key, value]) => [key, String(value)]),
              ).toString()}`
            : "";
        return (
            <a href={`${path}${query}`} className={className}>
                {children}
            </a>
        );
    },
}));

const WEBSITE_LINK = /^Website besuchen/;

describe("ShopHeader", () => {
    it("renders the eyebrow, provider name, operator, partner badge and buying note for a partner", () => {
        renderWithQueryClient(<ShopHeader shop={makePublicListingSource({ partner: true })} />);

        expect(screen.getByText("Anbieter")).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { level: 1, name: "Antique Store" }),
        ).toBeInTheDocument();
        expect(screen.getByText("Betreiber: Antique Operator")).toBeInTheDocument();
        expect(screen.getByTestId("partner-badge")).toHaveTextContent("Partner von Aura Historia");
        expect(
            screen.getByText(
                "Aura Historia erfasst die öffentlichen Angebote dieses Anbieters. Sie kaufen direkt beim Anbieter.",
            ),
        ).toBeInTheDocument();
        expect(screen.queryByTestId("non-partner-notice")).not.toBeInTheDocument();
    });

    it("replaces the buying note with the non-partner notice and shows no badge", () => {
        renderWithQueryClient(<ShopHeader shop={makePublicListingSource()} />);

        const notice = screen.getByRole("complementary", { name: "Anbieterstatus" });
        expect(notice).toHaveTextContent(
            "Kein Partner von Aura Historia. Angebote automatisch auf der Website des Anbieters gefunden. Rechte an Texten und Bildern liegen beim Anbieter oder den jeweiligen Rechteinhabern.",
        );
        expect(screen.queryByTestId("partner-badge")).not.toBeInTheDocument();
        expect(
            screen.queryByText(/^Aura Historia erfasst die öffentlichen Angebote/),
        ).not.toBeInTheDocument();

        // The notice opens the notice form with the provider pre-filled (#1326), not a mailto.
        expect(screen.getByRole("link", { name: "Entfernung beantragen" })).toHaveAttribute(
            "href",
            "/de/content-notice?provider=antique-store",
        );
    });

    it.each([true, false])(
        "links every provider (partner: %s) to the notice form under the partner line",
        (partner) => {
            renderWithQueryClient(<ShopHeader shop={makePublicListingSource({ partner })} />);

            expect(screen.getByRole("link", { name: "Anbieter melden" })).toHaveAttribute(
                "href",
                "/de/content-notice?provider=antique-store",
            );
        },
    );

    it("no longer renders a separate profile heading", () => {
        renderWithQueryClient(<ShopHeader shop={makePublicListingSource()} />);

        expect(screen.getAllByRole("heading")).toHaveLength(1);
    });

    it("links the source's view link in a new tab using nofollow", () => {
        renderWithQueryClient(<ShopHeader shop={makePublicListingSource()} />);

        // jsdom's name computation drops the leading space inside the sr-only span.
        const link = screen.getByRole("link", {
            name: /^Website besuchen\s*\(öffnet in neuem Tab\)$/,
        });
        expect(link).toHaveAttribute(
            "href",
            "https://example.com/?utm_source=aura_historia&utm_medium=referral",
        );
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "nofollow noopener noreferrer");
    });

    it("sends visitors to an affiliate view link instead of the raw url, marked sponsored", () => {
        const url = "https://prf.hn/click/camref:1100lAbCd/destination:https%3A%2F%2Fexample.com";
        renderWithQueryClient(
            <ShopHeader shop={makePublicListingSource({ viewLink: { url, affiliate: true } })} />,
        );

        const link = screen.getByRole("link", { name: WEBSITE_LINK });
        expect(link).toHaveAttribute("href", url);
        expect(link).toHaveAttribute("rel", "sponsored nofollow noopener noreferrer");
    });

    it("falls back to the raw url when the response has no view link", () => {
        renderWithQueryClient(
            <ShopHeader shop={makePublicListingSource({ viewLink: undefined })} />,
        );

        expect(screen.getByRole("link", { name: WEBSITE_LINK })).toHaveAttribute(
            "href",
            "https://example.com",
        );
    });

    it("omits the website action when no public URL exists", () => {
        renderWithQueryClient(
            <ShopHeader shop={makePublicListingSource({ url: undefined, viewLink: undefined })} />,
        );

        expect(screen.queryByRole("link", { name: WEBSITE_LINK })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Als Partner bewerben" })).toBeInTheDocument();
    });

    it("links operators to a new application with this provider chosen", () => {
        renderWithQueryClient(<ShopHeader shop={makePublicListingSource()} />);

        expect(screen.getByText(/^Ist das Ihr Unternehmen\?/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Als Partner bewerben" })).toHaveAttribute(
            "href",
            `/de/partners/applications?create=true&provider=${makePublicListingSource().slugId}`,
        );
    });

    it("shows the provider's initial without an image", () => {
        const { container } = renderWithQueryClient(
            <ShopHeader shop={makePublicListingSource({ name: "  ébéniste Paris" })} />,
        );

        const initial = screen.getByTestId("shop-header-initial");
        expect(initial).toHaveTextContent(/^É$/);
        expect(initial).toHaveAttribute("aria-hidden", "true");
        expect(container.querySelector("img")).not.toBeInTheDocument();
    });

    it("renders the public image as decoration instead of the initial", () => {
        const { container } = renderWithQueryClient(
            <ShopHeader
                shop={makePublicListingSource({ image: "https://example.com/source.jpg" })}
            />,
        );

        const image = container.querySelector("img");
        expect(image).toHaveAttribute("src", "https://example.com/source.jpg");
        expect(image).toHaveAttribute("alt", "");
        expect(screen.queryByTestId("shop-header-initial")).not.toBeInTheDocument();
    });

    describe("location (#1382)", () => {
        const location = {
            country: "DE" as CountryCode,
            subdivision: "DE-BY" as SubdivisionCode,
            roles: ["BUSINESS_PREMISES"] as const,
            attribution: {
                provider: "Amazon Location Service",
                url: "https://docs.aws.amazon.com/location/latest/developerguide/data-attribution.html",
            },
        };

        it("shows no location line for a provider without a location", () => {
            renderWithQueryClient(<ShopHeader shop={makePublicListingSource()} />);

            expect(screen.queryByTestId("shop-location")).not.toBeInTheDocument();
        });

        it("links the region and country of the provider's site, with its roles", async () => {
            renderWithQueryClient(
                <ShopHeader shop={makePublicListingSource({ location: { ...location } })} />,
            );

            const line = await screen.findByTestId("shop-location");
            await waitFor(() =>
                expect(line).toHaveTextContent("Standort: Bayern, Deutschland · Geschäftsräume"),
            );
            expect(screen.getByRole("link", { name: "Bayern" })).toHaveAttribute(
                "href",
                "/de/providers/in/deutschland/bayern",
            );
            expect(screen.getByRole("link", { name: "Deutschland" })).toHaveAttribute(
                "href",
                "/de/providers/in/deutschland",
            );
        });

        it("puts the attribution under the line only when the page shows no map", async () => {
            const shop = makePublicListingSource({ location: { ...location } });
            const { unmount } = renderWithQueryClient(<ShopHeader shop={shop} />);
            await screen.findByTestId("shop-location");
            expect(
                screen.getByRole("link", { name: "Amazon Location Service" }),
            ).toBeInTheDocument();
            unmount();

            renderWithQueryClient(<ShopHeader shop={shop} showsMap />);
            await screen.findByTestId("shop-location");
            expect(screen.queryByRole("link", { name: "Amazon Location Service" })).toBeNull();
        });
    });
});
