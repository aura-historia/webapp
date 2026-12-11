import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { PublicListingSource } from "@/data/internal/shop/PublicListingSource.ts";
import { makePublicListingSource } from "@/test/fixtures.ts";
import { ShopProfilePage } from "../ShopProfilePage.tsx";

function renderWithQueryClient(ui: ReactElement) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

vi.mock("@tanstack/react-router", () => ({
    Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));

vi.mock("@/features/shop/profile/components/ShopListings.tsx", () => ({
    ShopListings: ({
        source,
        query,
        onQueryChange,
    }: {
        source: PublicListingSource;
        query: string;
        onQueryChange: (query: string) => void;
    }) => (
        <div data-testid="shop-listings">
            <span>{`${source.listingSourceId}:${query}`}</span>
            <button type="button" onClick={() => onQueryChange("lamp")}>
                search
            </button>
        </div>
    ),
}));

const config = vi.hoisted(() => ({ embedKey: "browser-key" as string | undefined }));

vi.mock("@/env.ts", () => ({
    env: {
        get VITE_GOOGLE_MAPS_EMBED_KEY() {
            return config.embedKey;
        },
    },
}));

vi.mock("@/features/shop/profile/components/ShopLocationMap.tsx", () => ({
    ShopLocationMap: ({
        point,
        attribution,
    }: {
        point: { latitude: number; longitude: number };
        attribution?: { provider: string; url: string };
    }) => (
        <section data-testid="shop-location-map">
            {`${point.latitude},${point.longitude}`}
            {attribution && <a href={attribution.url}>{attribution.provider}</a>}
        </section>
    ),
}));

describe("ShopProfilePage", () => {
    it("composes the header and the source-scoped listings", () => {
        renderWithQueryClient(
            <ShopProfilePage
                shop={makePublicListingSource()}
                query="vase"
                onQueryChange={vi.fn()}
            />,
        );

        expect(
            screen.getByRole("heading", { level: 1, name: "Antique Store" }),
        ).toBeInTheDocument();
        expect(screen.getByTestId("shop-listings")).toHaveTextContent("ls_01TESTSOURCE:vase");
    });

    it("sends visitors to the source's view link", () => {
        renderWithQueryClient(
            <ShopProfilePage shop={makePublicListingSource()} query="" onQueryChange={vi.fn()} />,
        );

        expect(screen.getByRole("link", { name: /Website besuchen/ })).toHaveAttribute(
            "href",
            "https://example.com/?utm_source=aura_historia&utm_medium=referral",
        );
    });

    it("falls back to the raw url when the source has no view link", () => {
        renderWithQueryClient(
            <ShopProfilePage
                shop={makePublicListingSource({ viewLink: undefined })}
                query=""
                onQueryChange={vi.fn()}
            />,
        );

        expect(screen.getByRole("link", { name: /Website besuchen/ })).toHaveAttribute(
            "href",
            "https://example.com",
        );
    });

    it("offers no website link for a source without a url", () => {
        renderWithQueryClient(
            <ShopProfilePage
                shop={makePublicListingSource({ url: undefined, viewLink: undefined })}
                query=""
                onQueryChange={vi.fn()}
            />,
        );

        expect(screen.queryByRole("link", { name: /Website besuchen/ })).not.toBeInTheDocument();
    });

    it("forwards query changes from the listings", () => {
        const onQueryChange = vi.fn();
        renderWithQueryClient(
            <ShopProfilePage
                shop={makePublicListingSource()}
                query=""
                onQueryChange={onQueryChange}
            />,
        );

        fireEvent.click(screen.getByRole("button", { name: "search" }));

        expect(onQueryChange).toHaveBeenCalledWith("lamp");
    });

    describe("location map (#1382)", () => {
        const premises = {
            country: "DE" as CountryCode,
            roles: ["BUSINESS_PREMISES"] as const,
            point: { latitude: 48.137, longitude: 11.575 },
        };

        it("shows the map of the business premises between the header and the listings", () => {
            config.embedKey = "browser-key";
            renderWithQueryClient(
                <ShopProfilePage
                    shop={makePublicListingSource({ location: { ...premises } })}
                    query=""
                    onQueryChange={vi.fn()}
                />,
            );

            const map = screen.getByTestId("shop-location-map");
            expect(map).toHaveTextContent("48.137,11.575");
            expect(
                map.compareDocumentPosition(screen.getByTestId("shop-listings")) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
        });

        it("shows no map without a point or without an embed key", () => {
            config.embedKey = "browser-key";
            const { unmount } = renderWithQueryClient(
                <ShopProfilePage
                    shop={makePublicListingSource({
                        location: { country: "DE" as CountryCode, roles: ["REGISTERED_ADDRESS"] },
                    })}
                    query=""
                    onQueryChange={vi.fn()}
                />,
            );
            expect(screen.queryByTestId("shop-location-map")).not.toBeInTheDocument();
            unmount();

            config.embedKey = undefined;
            renderWithQueryClient(
                <ShopProfilePage
                    shop={makePublicListingSource({ location: { ...premises } })}
                    query=""
                    onQueryChange={vi.fn()}
                />,
            );
            expect(screen.queryByTestId("shop-location-map")).not.toBeInTheDocument();
        });
        it("names the geocoding attribution once, under the map or under the line", async () => {
            const attribution = {
                provider: "Amazon Location Service",
                url: "https://docs.aws.amazon.com/location/latest/developerguide/data-attribution.html",
            };
            const shop = makePublicListingSource({ location: { ...premises, attribution } });

            config.embedKey = "browser-key";
            const { unmount } = renderWithQueryClient(
                <ShopProfilePage shop={shop} query="" onQueryChange={vi.fn()} />,
            );
            await screen.findByTestId("shop-location");
            const inMap = screen.getAllByRole("link", { name: "Amazon Location Service" });
            expect(inMap).toHaveLength(1);
            expect(screen.getByTestId("shop-location-map")).toContainElement(inMap[0]);
            unmount();

            config.embedKey = undefined;
            renderWithQueryClient(<ShopProfilePage shop={shop} query="" onQueryChange={vi.fn()} />);
            await screen.findByTestId("shop-location");
            expect(screen.getAllByRole("link", { name: "Amazon Location Service" })).toHaveLength(
                1,
            );
            expect(screen.queryByTestId("shop-location-map")).not.toBeInTheDocument();
        });
    });
});
