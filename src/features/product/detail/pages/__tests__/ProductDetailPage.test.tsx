import { makeProductListingDetail } from "@/test/fixtures.ts";
import type { ProductListingDetail } from "@/data/internal/product/ProductListingDetail.ts";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProductDetailPage } from "../ProductDetailPage.tsx";
import { vi } from "vitest";
import { renderWithQueryClient } from "@/test/utils.tsx";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";

vi.mock("@/features/product/detail/components/ProductInfo.tsx", () => ({
    ProductInfo: ({ product }: { product: ProductListingDetail }) => (
        <div data-testid="product-info">ProductInfo: {product.title}</div>
    ),
}));

const mocks = vi.hoisted(() => ({
    user: undefined as { userId: string } | undefined,
    getBrowsingDestination: vi.fn(),
    currency: "EUR",
    useOptionalProductListingHistory: vi.fn((_id?: string, _currency?: string) => ({
        data: undefined,
    })),
}));

vi.mock("@/features/preferences/hooks/useUserPreferences.tsx", () => ({
    useUserPreferences: () => ({
        preferences: { currency: mocks.currency, unitSystem: "METRIC" },
        updatePreferences: vi.fn(),
    }),
}));

vi.mock("@/features/authentication/hooks/useResolvedAuth.ts", () => ({
    // Sign-in resolves only with a user, so a signed-out page stays in its link-free checking state.
    useResolvedAuth: () => ({
        user: mocks.user,
        isAuthenticated: !!mocks.user,
        isLoading: !mocks.user,
        isResolved: !!mocks.user,
        signOut: vi.fn(),
    }),
}));

vi.mock("@/client", () => ({ getBrowsingDestination: mocks.getBrowsingDestination }));

vi.mock("@/features/product/detail/api/productListingHistoryQuery.ts", () => ({
    useOptionalProductListingHistory: mocks.useOptionalProductListingHistory,
}));

vi.mock("@/features/product/detail/components/ProductPriceChart.tsx", () => ({
    ProductPriceChart: ({ displayCurrency }: { displayCurrency?: string }) => (
        <div data-testid="product-price-chart">ProductPriceChart {displayCurrency}</div>
    ),
}));

vi.mock("@/features/product/detail/components/ProductHistory.tsx", () => ({
    ProductHistory: ({ displayCurrency }: { displayCurrency?: string }) => (
        <div data-testid="product-history">ProductHistory {displayCurrency}</div>
    ),
}));

vi.mock("@/features/product/detail/components/similar/ProductSimilar.tsx", () => ({
    ProductSimilar: () => <div data-testid="product-similar">ProductSimilar</div>,
}));

vi.mock("@/features/product/detail/components/dealer/ProductDealerItems.tsx", () => ({
    ProductDealerItems: () => <div data-testid="product-dealer-items">ProductDealerItems</div>,
}));

describe("ProductDetailPage", () => {
    const mockProduct = makeProductListingDetail({ title: "Test Product" });

    beforeEach(() => {
        mocks.currency = "EUR";
        mocks.user = undefined;
        mocks.useOptionalProductListingHistory.mockClear();
        mocks.getBrowsingDestination.mockReset();
        mocks.getBrowsingDestination.mockReturnValue(new Promise(() => {}));
    });

    function renderPage(product: ProductListingDetail) {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");
        const view = render(
            <QueryClientProvider client={queryClient}>
                <ProductDetailPage product={product} />
            </QueryClientProvider>,
        );
        const rerenderPage = (next: ProductListingDetail) =>
            view.rerender(
                <QueryClientProvider client={queryClient}>
                    <ProductDetailPage product={next} />
                </QueryClientProvider>,
            );
        return { ...view, invalidate, rerenderPage };
    }

    it("keeps the full delivery section off the page and reads the search location", () => {
        mocks.user = { userId: "user-1" };
        renderPage(mockProduct);

        // The summary rows (in ProductInfo) open the section in a dialog.
        expect(
            screen.queryByRole("heading", { name: "Lieferung & Abholung" }),
        ).not.toBeInTheDocument();
        expect(mocks.getBrowsingDestination).toHaveBeenCalledTimes(1);
    });

    it("renders no delivery section and reads no search location for a withdrawn listing", () => {
        mocks.user = { userId: "user-1" };
        renderPage({ ...mockProduct, lifecycle: "WITHDRAWN" });

        expect(
            screen.queryByRole("heading", { name: "Lieferung & Abholung" }),
        ).not.toBeInTheDocument();
        expect(mocks.getBrowsingDestination).not.toHaveBeenCalled();
    });

    it("reads the listing again once for a signed-in viewer it has no user state for", () => {
        mocks.user = { userId: "user-1" };
        const withoutUserState = { ...mockProduct, userState: undefined };
        const { invalidate, rerenderPage } = renderPage(withoutUserState);

        expect(invalidate).toHaveBeenCalledTimes(1);
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: [...productListingQueryKeys.all, "detail"],
        });
        rerenderPage(withoutUserState);
        rerenderPage(mockProduct);
        expect(invalidate).toHaveBeenCalledTimes(1);
    });

    it("does not read the listing again when it has user state or nobody is signed in", () => {
        mocks.user = { userId: "user-1" };
        expect(renderPage(mockProduct).invalidate).not.toHaveBeenCalled();

        mocks.user = undefined;
        expect(
            renderPage({ ...mockProduct, userState: undefined }).invalidate,
        ).not.toHaveBeenCalled();
    });

    it("requests and displays history in the preferred currency", () => {
        mocks.currency = "RON";
        renderWithQueryClient(
            <ProductDetailPage product={mockProduct} productListingId="pl_123" />,
        );

        expect(mocks.useOptionalProductListingHistory).toHaveBeenCalledWith("pl_123", "RON");
        expect(screen.getByTestId("product-price-chart")).toHaveTextContent("RON");
        expect(screen.getByTestId("product-history")).toHaveTextContent("RON");
    });

    it("should render ProductInfo component", () => {
        renderWithQueryClient(<ProductDetailPage product={mockProduct} />);
        expect(screen.getByTestId("product-info")).toBeInTheDocument();
        expect(screen.getByText("ProductInfo: Test Product")).toBeInTheDocument();
    });

    it.each(["product-price-chart", "product-history", "product-dealer-items"])(
        "should render %s component",
        (testId) => {
            renderWithQueryClient(<ProductDetailPage product={mockProduct} />);
            expect(screen.getByTestId(testId)).toBeInTheDocument();
        },
    );

    it("should render all components together", () => {
        renderWithQueryClient(<ProductDetailPage product={mockProduct} />);
        expect(screen.getByTestId("product-info")).toBeInTheDocument();
        expect(screen.getByTestId("product-price-chart")).toBeInTheDocument();
        expect(screen.getByTestId("product-history")).toBeInTheDocument();
        expect(screen.getByTestId("product-similar")).toBeInTheDocument();
        expect(screen.getByTestId("product-dealer-items")).toBeInTheDocument();
    });
});
