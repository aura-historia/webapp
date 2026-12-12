import type { ProductListing } from "@/data/internal/product/ProductListing.ts";
import { ShippingMatchEvidence } from "@/features/saved-searches/components/match/ShippingMatchEvidence.tsx";
import { MatchFeedbackButtons } from "@/features/saved-searches/components/MatchFeedbackButtons.tsx";
import { SearchResultCard } from "@/features/search/products/components/results/SearchResultCard.tsx";

type Props = {
    readonly product: ProductListing;
    readonly filterId: string;
};

/**
 * A search filter match: the search result card, how a converted delivery maximum was met (when
 * it was), and the feedback row beneath it.
 */
export function SearchFilterMatchCard({ product, filterId }: Props) {
    const match = product.userState?.searchFilter;
    // The evidence belongs to this filter's match; a listing state naming another filter has none.
    const valuation =
        match?.userSearchFilterId === undefined || match.userSearchFilterId === filterId
            ? match?.shippingMatchValuation
            : undefined;
    return (
        <div data-result-card-wrap className="flex min-w-0 flex-col">
            <SearchResultCard product={product} />
            {valuation && <ShippingMatchEvidence valuation={valuation} />}
            <MatchFeedbackButtons
                filterId={filterId}
                productListingId={product.productListingId}
                currentFeedback={product.userState?.searchFilter?.matchFeedback}
            />
        </div>
    );
}
