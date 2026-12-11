import { screen, act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SearchFilterMatchCard } from "../SearchFilterMatchCard.tsx";
import { renderWithQueryClient } from "@/test/utils.tsx";
import type { ProductListing } from "@/data/internal/product/ProductListing.ts";

vi.mock("@/features/search/products/components/results/SearchResultCard.tsx", () => ({
    SearchResultCard: ({ product }: { product: ProductListing }) => (
        <div data-testid="search-result-card">{product.title}</div>
    ),
}));

vi.mock("@/features/saved-searches/components/MatchFeedbackButtons.tsx", () => ({
    MatchFeedbackButtons: (props: {
        filterId: string;
        productListingId: string;
        currentFeedback?: boolean;
    }) => (
        <div
            data-testid="feedback-buttons"
            data-filter-id={props.filterId}
            data-feedback={String(props.currentFeedback)}
        />
    ),
}));

const baseProduct: ProductListing = {
    productListingId: "listing-1",
    source: { listingSourceId: "source-1", name: "Antik AG", slugId: "antik-ag", partner: false },
    sourceListingId: "source-listing-1",
    title: "Barocktisch",
    priceValuation: "CURRENT",
    valuation: { type: "CURRENT", fxRateId: "fx-1", capturedAt: new Date("2024-01-01") },
    availability: "AVAILABLE",
    lifecycle: "ACTIVE",
    contentPolicy: null,
    updated: new Date("2024-01-01"),
};

describe("SearchFilterMatchCard", () => {
    it("renders the SearchResultCard", async () => {
        await act(() => {
            renderWithQueryClient(<SearchFilterMatchCard product={baseProduct} filterId="f-1" />);
        });
        expect(screen.getByTestId("search-result-card")).toBeInTheDocument();
        expect(screen.getByText("Barocktisch")).toBeInTheDocument();
    });

    it("renders MatchFeedbackButtons below the card", async () => {
        await act(() => {
            renderWithQueryClient(<SearchFilterMatchCard product={baseProduct} filterId="f-1" />);
        });
        const card = screen.getByTestId("search-result-card");
        expect(card.nextElementSibling).toBe(screen.getByTestId("feedback-buttons"));
    });

    it("passes filterId to MatchFeedbackButtons", async () => {
        await act(() => {
            renderWithQueryClient(
                <SearchFilterMatchCard product={baseProduct} filterId="filter-abc" />,
            );
        });
        expect(screen.getByTestId("feedback-buttons")).toHaveAttribute(
            "data-filter-id",
            "filter-abc",
        );
    });

    it("passes matchFeedback from searchFilterData to MatchFeedbackButtons", async () => {
        const product: ProductListing = {
            ...baseProduct,
            userState: {
                watchlist: { watching: false, notifications: false },
                notification: { unseenNotificationIds: [], hasUnseenNotification: false },
                contentVisibility: { showUnassessedOrSensitiveContent: true },
                searchFilter: { matched: true, matchFeedback: true },
            },
        };
        await act(() => {
            renderWithQueryClient(<SearchFilterMatchCard product={product} filterId="f-1" />);
        });
        expect(screen.getByTestId("feedback-buttons")).toHaveAttribute("data-feedback", "true");
    });

    it("passes undefined matchFeedback when no searchFilterData", async () => {
        await act(() => {
            renderWithQueryClient(<SearchFilterMatchCard product={baseProduct} filterId="f-1" />);
        });
        expect(screen.getByTestId("feedback-buttons")).toHaveAttribute(
            "data-feedback",
            "undefined",
        );
    });

    describe("shipping match evidence", () => {
        const valuation = {
            interpretation: "WHOLE_COUNTRY_PER_ITEM_FX_V1" as const,
            fxRateId: "fx-1",
            capturedAt: new Date("2026-03-03T14:20:00Z"),
            maximumPerItem: { amount: 4000, currency: "EUR" as const },
        };

        it("states the maximum and the UTC capture time the match was decided on", async () => {
            await act(() => {
                renderWithQueryClient(
                    <SearchFilterMatchCard
                        product={{
                            ...baseProduct,
                            userState: {
                                searchFilter: {
                                    matched: true,
                                    userSearchFilterId: "f-1",
                                    shippingMatchValuation: valuation,
                                },
                            },
                        }}
                        filterId="f-1"
                    />,
                );
            });
            const evidence = screen.getByText(/Lieferung bis/);
            expect(evidence).toHaveTextContent("40,00");
            expect(evidence).toHaveTextContent("14:20 UTC");
            // Between the card and the relevance row.
            expect(screen.getByTestId("search-result-card").nextElementSibling).toBe(evidence);
        });

        it("shows nothing for a match without a valuation", async () => {
            await act(() => {
                renderWithQueryClient(
                    <SearchFilterMatchCard
                        product={{
                            ...baseProduct,
                            userState: {
                                searchFilter: { matched: true, userSearchFilterId: "f-1" },
                            },
                        }}
                        filterId="f-1"
                    />,
                );
            });
            expect(screen.queryByText(/Lieferung bis/)).toBeNull();
        });

        it("ignores a valuation of another filter's match", async () => {
            await act(() => {
                renderWithQueryClient(
                    <SearchFilterMatchCard
                        product={{
                            ...baseProduct,
                            userState: {
                                searchFilter: {
                                    matched: true,
                                    userSearchFilterId: "f-2",
                                    shippingMatchValuation: valuation,
                                },
                            },
                        }}
                        filterId="f-1"
                    />,
                );
            });
            expect(screen.queryByText(/Lieferung bis/)).toBeNull();
        });
    });
});
