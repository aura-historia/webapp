import { makeProductListingDetail, makeProductListingUserState } from "@/test/fixtures.ts";
import type React from "react";
import type { CountryCode, SubdivisionCode } from "@/data/internal/geography/GeographicCodes.ts";
vi.mock("@/env", () => ({
    env: { VITE_APP_URL: "https://aura-historia.com" },
}));

vi.mock("@tanstack/react-router", async () => {
    const actual =
        await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");

    return {
        ...actual,
        Link: ({
            to,
            params,
            search,
            children,
            ...props
        }: {
            to: string;
            params?:
                | true
                | Record<string, string>
                | ((current: Record<string, string>) => Record<string, string>);
            search?: Record<string, string>;
            children: React.ReactNode;
            className?: string;
        }) => {
            const resolvedParams =
                typeof params === "function"
                    ? params({ lng: "de" })
                    : params === true || params === undefined
                      ? { lng: "de" }
                      : params;
            let href = to;
            for (const [key, value] of Object.entries(resolvedParams)) {
                href = href.replace(`$${key}`, value);
            }
            const query = new URLSearchParams(search ?? {}).toString();
            if (query) href = `${href}?${query}`;
            return (
                <a href={href} {...props}>
                    {children}
                </a>
            );
        },
        useParams: () => ({}),
        useRouteContext: () => ({ timeZone: "UTC" }),
        useLocation: () => "/de/products/antique-chair",
    };
});

import { screen } from "@testing-library/react";
import { ProductInfo } from "../ProductInfo.tsx";
import { renderWithQueryClient } from "@/test/utils.tsx";
import { mapToProductListingDetail } from "@/data/internal/product/ProductListingDetail.ts";
import { generateProductJsonLd } from "@/features/product/detail/lib/seo/productJsonLd.ts";

beforeAll(() => {
    Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: (query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => true,
        }),
    });
});

describe("ProductInfo", () => {
    const product = makeProductListingDetail({
        title: "Test Product Title",
        displayPrice: "99,99 €",
        viewLink: {
            url: new URL("https://example.com/product?utm_source=aura_historia"),
            affiliate: false,
        },
    });

    it("renders the title, public source and display price", () => {
        renderWithQueryClient(<ProductInfo product={product} />);
        expect(screen.getByRole("heading", { name: "Test Product Title" })).toBeInTheDocument();
        expect(screen.getByTestId("product-price")).toHaveTextContent("99,99 €");
        expect(screen.getByRole("link", { name: "Antique Store" })).toHaveAttribute(
            "href",
            "/de/providers/antique-store",
        );
    });
    it("shows the non-partner notice under the title and no partner badge", () => {
        renderWithQueryClient(<ProductInfo product={product} />);
        const notice = screen.getByRole("complementary", { name: "Anbieterstatus" });
        expect(notice).toHaveTextContent(
            "Kein Partner von Aura Historia. Angebot automatisch auf der Website von Antique Store gefunden. Rechte an Texten und Bildern liegen beim Anbieter oder den jeweiligen Rechteinhabern.",
        );
        // Opens the notice form (#1326) instead of the interim mailto.
        expect(screen.getByRole("link", { name: "Entfernung beantragen" })).toHaveAttribute(
            "href",
            "/de/content-notice?listing=antique-chair-listing-1",
        );
        expect(screen.getByRole("button", { name: "Über dieses Angebot" })).toBeInTheDocument();
        expect(screen.queryByTestId("partner-badge")).not.toBeInTheDocument();
    });
    it("shows no translation note when the title is in the page language", () => {
        renderWithQueryClient(<ProductInfo product={{ ...product, titleLanguage: "de" }} />);
        expect(screen.queryByTestId("listing-translation-note")).not.toBeInTheDocument();
    });
    it("says a new listing in another language is still being processed", () => {
        const created = new Date("2026-11-27T10:00:00Z");
        renderWithQueryClient(
            <ProductInfo
                product={{ ...product, titleLanguage: "fr", created }}
                loadedAt={Date.parse("2026-11-27T12:00:00Z")}
            />,
        );
        expect(screen.getByTestId("listing-translation-note")).toHaveTextContent(
            "Dieses Objekt wird noch verarbeitet. Der Text erscheint auf Französisch, bis die Übersetzung fertig ist.",
        );
        expect(screen.getByRole("heading", { name: "Test Product Title" })).toHaveAttribute(
            "lang",
            "fr",
        );
    });
    it("makes no processing claim for an older listing without a translation", () => {
        renderWithQueryClient(
            <ProductInfo
                product={{ ...product, titleLanguage: "fr" }}
                loadedAt={Date.parse("2026-11-27T12:00:00Z")}
            />,
        );
        expect(screen.getByTestId("listing-translation-note")).toHaveTextContent(
            "Auf Französisch angezeigt, da für dieses Objekt keine Übersetzung vorliegt.",
        );
    });
    it("says the listing is machine-translated when its shown text is a translation", () => {
        renderWithQueryClient(<ProductInfo product={{ ...product, translated: true }} />);
        expect(screen.getByRole("complementary", { name: "Anbieterstatus" })).toHaveTextContent(
            "Angebot automatisch auf der Website von Antique Store gefunden, maschinell übersetzt.",
        );
    });
    it("shows the partner badge after the provider name and no notice for a partner", () => {
        renderWithQueryClient(
            <ProductInfo product={{ ...product, source: { ...product.source, partner: true } }} />,
        );
        expect(screen.getByTestId("partner-badge")).toHaveTextContent("Partner von Aura Historia");
        expect(screen.queryByTestId("non-partner-notice")).not.toBeInTheDocument();
    });
    it.each([true, false])(
        "links every listing (partner: %s) to the notice form under its actions",
        (partner) => {
            renderWithQueryClient(
                <ProductInfo product={{ ...product, source: { ...product.source, partner } }} />,
            );
            expect(screen.getByRole("link", { name: "Angebot melden" })).toHaveAttribute(
                "href",
                "/de/content-notice?listing=antique-chair-listing-1",
            );
        },
    );

    it("shows no report link without a listing slug to link to", () => {
        renderWithQueryClient(
            <ProductInfo product={{ ...product, productListingTitleSlugId: undefined }} />,
        );
        expect(screen.queryByRole("link", { name: "Angebot melden" })).not.toBeInTheDocument();
    });

    it("uses the referral URL with a nofollow relationship", () => {
        renderWithQueryClient(<ProductInfo product={product} />);
        const link = screen.getByRole("link", { name: /Zur Seite des Anbieters/ });
        expect(link).toHaveAttribute("href", product.viewLink?.url.href);
        expect(link).toHaveAttribute("rel", "nofollow noopener noreferrer");
    });
    it("marks an affiliate link as sponsored", () => {
        const affiliateUrl = new URL("https://prf.hn/click/camref:abc/destination:x");
        renderWithQueryClient(
            <ProductInfo
                product={{ ...product, viewLink: { url: affiliateUrl, affiliate: true } }}
            />,
        );
        for (const link of screen.getAllByRole("link", { name: /Zur Seite des Anbieters/ })) {
            expect(link).toHaveAttribute("href", affiliateUrl.href);
            expect(link).toHaveAttribute("rel", "sponsored nofollow noopener noreferrer");
        }
    });
    it("falls back to the source URL", () => {
        renderWithQueryClient(<ProductInfo product={{ ...product, viewLink: undefined }} />);
        expect(screen.getAllByRole("link", { name: /Zur Seite des Anbieters/ })[0]).toHaveAttribute(
            "href",
            product.url?.href,
        );
    });
    it("disables the merchant action for a withdrawn listing", () => {
        renderWithQueryClient(<ProductInfo product={{ ...product, lifecycle: "WITHDRAWN" }} />);
        expect(
            screen.queryByRole("link", { name: /Zur Seite des Anbieters/ }),
        ).not.toBeInTheDocument();
        for (const action of screen.getAllByText("Zur Seite des Anbieters")) {
            expect(action.closest("[aria-disabled]")).toHaveAttribute("aria-disabled", "true");
        }
        expect(
            screen.getByText("Dieses Angebot wurde von seiner Quelle zurückgezogen."),
        ).toBeInTheDocument();
        expect(screen.queryByLabelText("Lieferung und Abholung")).not.toBeInTheDocument();
        expect(screen.queryByText("Lieferung")).not.toBeInTheDocument();
    });
    it("shows the delivery and collection rows for an active listing", () => {
        renderWithQueryClient(<ProductInfo product={product} />);
        expect(screen.getAllByLabelText("Lieferung und Abholung").length).toBeGreaterThan(0);
    });
    const geography = {
        locationId: "ploc_1",
        basis: "SOURCE_DEFAULT_DERIVED",
        referenceRelease: "iso-codes-4.20.1",
        country: "DE" as CountryCode,
        subdivision: "DE-BY" as SubdivisionCode,
    } as const;
    it("shows the provider's location as the first row under the price", async () => {
        renderWithQueryClient(<ProductInfo product={{ ...product, geography }} />);
        const row = await screen.findByTestId("listing-provider-location");
        expect(row).toHaveTextContent("Standort: Bayern, Deutschland");
        // Its own list, before the delivery rows, which keep their label.
        const delivery = screen.getAllByLabelText("Lieferung und Abholung")[0];
        expect(
            row.compareDocumentPosition(delivery) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(delivery).not.toContainElement(row);
    });
    it("keeps the provider's location on a withdrawn listing without delivery rows", async () => {
        renderWithQueryClient(
            <ProductInfo product={{ ...product, geography, lifecycle: "WITHDRAWN" }} />,
        );
        expect(await screen.findByTestId("listing-provider-location")).toBeInTheDocument();
        expect(screen.queryByLabelText("Lieferung und Abholung")).not.toBeInTheDocument();
    });
    it("shows no provider row without a location", () => {
        renderWithQueryClient(<ProductInfo product={product} />);
        expect(screen.queryByText("Anbieter")).not.toBeInTheDocument();
    });
    it("leaves no empty slot on a withdrawn listing without a location", () => {
        const { container } = renderWithQueryClient(
            <ProductInfo product={{ ...product, lifecycle: "WITHDRAWN" }} />,
        );
        // The ledger slot stays empty, so `empty:hidden` takes it out of the column's gap.
        const slot = container.querySelector(".empty\\:hidden");
        expect(slot).not.toBeNull();
        expect(slot).toBeEmptyDOMElement();
    });
    it("disables the merchant action for a redacted URL", () => {
        renderWithQueryClient(
            <ProductInfo product={{ ...product, url: undefined, viewLink: undefined }} />,
        );
        expect(
            screen.queryByRole("link", { name: /Zur Seite des Anbieters/ }),
        ).not.toBeInTheDocument();
    });
    it("renders on-request prices", () => {
        renderWithQueryClient(
            <ProductInfo
                product={{ ...product, price: { type: "ON_REQUEST" }, displayPrice: undefined }}
            />,
        );
        expect(screen.getByTestId("product-price")).toHaveTextContent("Preis auf Anfrage");
    });
    it("renders missing prices", () => {
        renderWithQueryClient(
            <ProductInfo product={{ ...product, price: undefined, displayPrice: undefined }} />,
        );
        expect(screen.getByTestId("product-price")).toHaveTextContent("Preis unbekannt");
    });
    it("renders an unavailable historical SEK conversion as unknown, not as 0, EUR or the source amount", () => {
        const sold = mapToProductListingDetail(
            {
                item: {
                    productListingId: "listing-sold",
                    eventId: "evt-1",
                    source: {
                        listingSourceId: "source-1",
                        name: "Antique Store",
                        slugId: "antique-store",
                        operator: { name: "Antique Operator", partner: false },
                    },
                    sourceListingId: "item-1",
                    title: { localized: { text: "Sold Chair", language: "de" } },
                    pricing: {
                        source: { price: { type: "MONETARY", amount: 250000, currency: "EUR" } },
                        display: {},
                        valuation: {
                            type: "SALE_OBSERVATION",
                            fxRateId: "fx_sale",
                            capturedAt: "2026-08-31T00:00:00Z",
                            observedAt: "2026-08-30T00:00:00Z",
                        },
                    },
                    availability: "SOLD_OUT",
                    lifecycle: "ACTIVE",
                    url: "https://example.com/chair",
                    viewLink: { url: "https://example.com/chair", affiliate: false },
                    images: [],
                    created: "2026-08-01T00:00:00Z",
                    updated: "2026-09-01T00:00:00Z",
                },
            },
            "de",
        );

        const { container } = renderWithQueryClient(<ProductInfo product={sold} />);
        expect(screen.getByTestId("product-price")).toHaveTextContent("Preis unbekannt");
        const content = container.textContent ?? "";
        expect(content).not.toMatch(/€|EUR|SEK|2\.500|0,00/);
        expect(content).not.toContain("undefined");
        expect(generateProductJsonLd(sold).offers).toBeUndefined();
    });

    it("renders authoritative auction and lot names", () => {
        renderWithQueryClient(
            <ProductInfo
                product={{
                    ...product,
                    auction: {
                        auctionId: "auction-1",
                        name: { text: "Winter Sale", language: "en" },
                        schedule: {
                            biddingOpens: null,
                            liveStarts: null,
                            lotsBeginClosing: null,
                            scheduledEnd: null,
                        },
                    },
                    lot: {
                        lotNumber: "42",
                        cataloguePosition: null,
                        biddingOpens: null,
                        scheduledCloses: null,
                        reportedClosedAt: null,
                    },
                }}
            />,
        );
        expect(screen.getByText("Winter Sale")).toBeInTheDocument();
        expect(screen.getByText(/42/)).toBeInTheDocument();
    });
    it("shows the matched search filter", () => {
        const userState = makeProductListingUserState({
            searchFilter: {
                matched: true,
                userSearchFilterId: "filter-1",
                userSearchFilterName: "My filter",
            },
        });
        renderWithQueryClient(<ProductInfo product={{ ...product, userState }} />);
        expect(screen.getByRole("link", { name: /My filter/ })).toHaveAttribute(
            "href",
            "/de/me/search-filter/filter-1",
        );
    });
    it("shows the estimate under the price", () => {
        renderWithQueryClient(
            <ProductInfo
                product={{
                    ...product,
                    pricing: {
                        ...product.pricing,
                        display: {
                            ...product.pricing.display,
                            priceEstimateMin: { amount: 260000, currency: "EUR" },
                            priceEstimateMax: { amount: 320000, currency: "EUR" },
                        },
                    },
                }}
            />,
        );
        expect(screen.getByTestId("product-price")).toHaveTextContent("99,99 €");
        expect(screen.getByText("Schätzung")).toBeInTheDocument();
        expect(screen.getByText(/2\.600.*3\.200/)).toBeInTheDocument();
    });
    it("shows the estimate as the figure when there is no price", () => {
        renderWithQueryClient(
            <ProductInfo
                product={{
                    ...product,
                    price: undefined,
                    displayPrice: undefined,
                    pricing: {
                        ...product.pricing,
                        display: { priceEstimateMin: { amount: 400000, currency: "EUR" } },
                    },
                }}
            />,
        );
        expect(screen.getByTestId("product-price")).toHaveTextContent(/^Ab 4\.000/);
        expect(screen.getByText("Schätzung")).toBeInTheDocument();
    });
    it("shows no description section, since the backend returns none", () => {
        renderWithQueryClient(<ProductInfo product={product} />);
        expect(screen.queryByRole("heading", { name: "Beschreibung" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Mehr anzeigen/ })).not.toBeInTheDocument();
    });
});
