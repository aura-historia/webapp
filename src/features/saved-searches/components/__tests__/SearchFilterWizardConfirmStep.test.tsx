import { fireEvent, render, screen } from "@testing-library/react";
import { FormProvider, useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { SearchFilterWizardConfirmStep } from "../SearchFilterWizardConfirmStep.tsx";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import type { ProductListing } from "@/data/internal/product/ProductListing.ts";

type PreviewData = { items: ProductListing[]; candidateLimitReached: boolean };
type PreviewResult = {
    isPending: boolean;
    error: Error | null;
    data: PreviewData | undefined;
};

const mockPreview = vi.hoisted(() =>
    vi.fn(
        (): PreviewResult => ({
            isPending: false,
            error: null,
            data: { items: [], candidateLimitReached: false },
        }),
    ),
);

vi.mock("@/features/geography/hooks/useSubdivisionNames.ts", () => ({
    useSubdivisionNames: () => ({
        names: undefined,
        formatSubdivisionName: (code: string) => code,
    }),
}));

vi.mock("@/features/saved-searches/api/useSearchFilterPreviewProducts.ts", () => {
    class SearchFilterPreviewError extends Error {
        constructor(
            readonly code: string,
            message: string,
        ) {
            super(message);
            this.name = "SearchFilterPreviewError";
        }
    }
    return { useSearchFilterPreviewProducts: mockPreview, SearchFilterPreviewError };
});

vi.mock("@/features/search/products/components/results/SearchResultCard.tsx", () => ({
    SearchResultCard: ({ product }: { product: ProductListing }) => (
        <div data-testid="search-result-card">{product.title}</div>
    ),
}));

vi.mock("@/features/preferences/hooks/useUserPreferences.tsx", () => ({
    useUserPreferences: () => ({ preferences: { currency: "EUR" }, updatePreferences: vi.fn() }),
}));

import { SearchFilterPreviewError } from "@/features/saved-searches/api/useSearchFilterPreviewProducts.ts";

function FormWrapper({ children }: { children: ReactNode }) {
    const methods = useForm({
        defaultValues: { availability: ["AVAILABLE"] },
    });
    return <FormProvider {...methods}>{children}</FormProvider>;
}

function renderConfirmStep(
    name: string,
    filters: SearchFilterArguments,
    onChangeStep?: (step: number) => void,
) {
    return render(
        <FormWrapper>
            <SearchFilterWizardConfirmStep
                name={name}
                filters={filters}
                onChangeStep={onChangeStep}
            />
        </FormWrapper>,
    );
}

/** The value text of the summary row labelled `label`. */
function rowValue(label: string) {
    return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

describe("SearchFilterWizardConfirmStep", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockPreview.mockReturnValue({
            isPending: false,
            error: null,
            data: { items: [], candidateLimitReached: false },
        });
    });

    it("includes the current enhanced description in the preview search", () => {
        render(
            <FormWrapper>
                <SearchFilterWizardConfirmStep
                    name="Filter"
                    filters={{ q: "Tisch", enhancedSearchDescription: "Alte Möbel" }}
                    enhancedSearchDescription="Aktuelle Beschreibung"
                />
            </FormWrapper>,
        );

        expect(mockPreview).toHaveBeenCalledWith(
            expect.objectContaining({ enhancedSearchDescription: "Aktuelle Beschreibung" }),
            true,
            undefined,
            undefined,
        );
    });

    it("sends the geography the save will send to the preview", () => {
        const geography = {
            countries: [],
            subdivisions: [],
            origin: { latitude: 51.34, longitude: 12.37 },
            radius: { amount: 50, unit: "KILOMETERS" as const },
            mode: "APPROXIMATE" as const,
        };
        render(
            <FormWrapper>
                <SearchFilterWizardConfirmStep
                    name="Filter"
                    filters={{ q: "Tisch" }}
                    location={{ geography, originLabel: "Zuhause" }}
                    preview={{ geography, key: "address:a1:3|50KILOMETERS" }}
                />
            </FormWrapper>,
        );

        expect(mockPreview).toHaveBeenCalledWith(
            expect.anything(),
            true,
            {
                geography,
                key: "address:a1:3|50KILOMETERS",
            },
            undefined,
        );
        expect(rowValue("Standort")).toHaveTextContent("Im Umkreis von 50 km um Zuhause");
    });

    it("waits with the preview while the starting point cannot be used", () => {
        render(
            <FormWrapper>
                <SearchFilterWizardConfirmStep
                    name="Filter"
                    filters={{ q: "Tisch" }}
                    preview="waiting"
                />
            </FormWrapper>,
        );

        expect(mockPreview).toHaveBeenCalledWith(expect.anything(), false, undefined, undefined);
        expect(
            screen.getByText("Die Vorschau erscheint, sobald der Ausgangspunkt bereit ist."),
        ).toBeInTheDocument();
    });

    it("shows no preview for a kept location the app cannot send", () => {
        render(
            <FormWrapper>
                <SearchFilterWizardConfirmStep
                    name="Filter"
                    filters={{ q: "Tisch" }}
                    location={{ geography: "UNSUPPORTED" }}
                    preview="unsupported"
                />
            </FormWrapper>,
        );

        expect(mockPreview).toHaveBeenCalledWith(expect.anything(), false, undefined, undefined);
        expect(rowValue("Standort")).toHaveTextContent(
            "Standort festgelegt – hier nicht darstellbar",
        );
    });

    describe("summary", () => {
        it("shows the filter name", () => {
            renderConfirmStep("Barock Möbel", { q: "" });
            expect(screen.getByText("Barock Möbel")).toBeInTheDocument();
        });

        it("shows multiple query terms with the plural label", () => {
            renderConfirmStep("Filter", { q: "Tisch", queryTerms: ["Tisch", "Stuhl"] });
            expect(screen.getByText("Suchbegriffe")).toBeInTheDocument();
            expect(screen.getByText("“Tisch” · “Stuhl”")).toBeInTheDocument();
        });

        it("uses the form's availability rather than the debounced filters", () => {
            renderConfirmStep("Filter", { q: "" });
            expect(screen.getByText("Verfügbarkeit: Verfügbar")).toBeInTheDocument();
        });

        it("shows the price range when priceFrom/priceTo are set", () => {
            renderConfirmStep("Filter", { q: "", priceFrom: 100, priceTo: 500 });
            expect(
                screen.getByText("Preisspanne: 100 €–500 € · Verfügbarkeit: Verfügbar"),
            ).toBeInTheDocument();
        });

        it("passes onChangeStep to the summary", () => {
            const onChangeStep = vi.fn();
            renderConfirmStep("Filter", { q: "" }, onChangeStep);
            fireEvent.click(screen.getByRole("button", { name: "Anbieter ändern" }));
            expect(onChangeStep).toHaveBeenCalledWith(4);
        });
    });

    describe("listing preview", () => {
        it("renders the preview heading", () => {
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(
                screen.getByRole("heading", { name: "Vorschau der Angebote" }),
            ).toBeInTheDocument();
        });

        it("renders skeletons while the preview loads", () => {
            mockPreview.mockReturnValue({ isPending: true, error: null, data: undefined });
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
            expect(screen.getAllByTestId("search-result-skeleton")).toHaveLength(2);
        });

        it("shows the generic preview error for an unrecognized failure", () => {
            mockPreview.mockReturnValue({
                isPending: false,
                error: new Error("x"),
                data: undefined,
            });
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(screen.getByRole("status")).toHaveTextContent(
                "Die Vorschau konnte nicht geladen werden.",
            );
        });

        it("shows a reassuring message and does not block saving when the classifier is temporarily unavailable", () => {
            mockPreview.mockReturnValue({
                isPending: false,
                error: new SearchFilterPreviewError(
                    "SEARCH_FILTER_TEMPORARILY_UNAVAILABLE",
                    "generic message",
                ),
                data: undefined,
            });
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(screen.getByRole("status")).toHaveTextContent(
                "Die Vorschau ist vorübergehend nicht verfügbar. Der Suchauftrag kann trotzdem gespeichert werden.",
            );
        });

        it("shows the restricted-field message from the API error", () => {
            mockPreview.mockReturnValue({
                isPending: false,
                error: new SearchFilterPreviewError(
                    "SEARCH_FILTER_RESTRICTED_FEATURE",
                    "Some of your active filters are only available for premium users.",
                ),
                data: undefined,
            });
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(screen.getByRole("status")).toHaveTextContent(
                "Some of your active filters are only available for premium users.",
            );
        });

        it("shows an empty note when nothing matches", () => {
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(
                screen.getByText("Derzeit entsprechen keine Angebote diesen Kriterien."),
            ).toBeInTheDocument();
        });

        it("renders a result card per preview listing", () => {
            mockPreview.mockReturnValue({
                isPending: false,
                error: null,
                data: {
                    items: [
                        { productListingId: "1", title: "Barocktisch" },
                        { productListingId: "2", title: "Barockstuhl" },
                    ] as ProductListing[],
                    candidateLimitReached: false,
                },
            });
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(screen.getAllByTestId("search-result-card")).toHaveLength(2);
            expect(screen.getByText("Barocktisch")).toBeInTheDocument();
        });

        it("hints that more listings may match when the candidate limit was reached", () => {
            mockPreview.mockReturnValue({
                isPending: false,
                error: null,
                data: {
                    items: [{ productListingId: "1", title: "Barocktisch" }] as ProductListing[],
                    candidateLimitReached: true,
                },
            });
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(
                screen.getByText("Es könnten mehr Angebote passen, als hier angezeigt werden."),
            ).toBeInTheDocument();
        });

        it("does not show the candidate-limit hint once four listings are shown", () => {
            mockPreview.mockReturnValue({
                isPending: false,
                error: null,
                data: {
                    items: [
                        { productListingId: "1", title: "A" },
                        { productListingId: "2", title: "B" },
                        { productListingId: "3", title: "C" },
                        { productListingId: "4", title: "D" },
                    ] as ProductListing[],
                    candidateLimitReached: true,
                },
            });
            renderConfirmStep("Filter", { q: "Tisch" });
            expect(
                screen.queryByText("Es könnten mehr Angebote passen, als hier angezeigt werden."),
            ).not.toBeInTheDocument();
        });
    });
});
