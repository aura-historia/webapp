import { useIsFetching } from "@tanstack/react-query";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { useBrowsingDestination } from "@/features/account-management/hooks/useBrowsingDestination.ts";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";

/**
 * Whose delivery assessment the listing page can show:
 * - `checking`: sign-in, the search location or the browser's refetch is still resolving (the
 *   server never renders a private assessment, so the first paint is always this);
 * - `signedOut`, `noLocation`: what the viewer can do to get one;
 * - `assessed`: signed in, with a search location, and `userState.shipping` is there;
 * - `noTerms`: signed in with a search location, but the provider published no delivery terms,
 *   so the backend has nothing to assess (it then omits `userState.shipping`);
 * - `unavailable`: signed in with a search location and published terms, but the read returned no
 *   assessment.
 * Only `assessed` may show a private assessment: a cached one for a signed-out viewer or a cleared
 * search location is never shown.
 */
export type ShippingViewer =
    | "checking"
    | "signedOut"
    | "noLocation"
    | "assessed"
    | "noTerms"
    | "unavailable";

export function useShippingViewer({
    hasAssessment,
    hasPublicShipping,
    enabled = true,
}: {
    readonly hasAssessment: boolean;
    /** Whether the listing carries public shipping facts or terms. */
    readonly hasPublicShipping: boolean;
    /** Off for listings that show no shipping (withdrawn): reads no search location. */
    readonly enabled?: boolean;
}): ShippingViewer {
    const { user, isResolved } = useResolvedAuth();
    const destination = useBrowsingDestination(user?.userId ?? "", enabled && !!user);
    const fetchingDetail = useIsFetching({
        queryKey: [...productListingQueryKeys.all, "detail"],
    });

    if (!isResolved) return "checking";
    if (!user) return "signedOut";
    if (destination.isError) return "unavailable";
    const kind = destination.data?.destination.kind;
    if (kind === "NONE") return "noLocation";
    if (hasAssessment) return "assessed";
    if (destination.isPending || fetchingDetail > 0) return "checking";
    if (!kind) return "noLocation";
    return hasPublicShipping ? "unavailable" : "noTerms";
}
