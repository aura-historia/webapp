import { useIsFetching } from "@tanstack/react-query";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import { useBrowsingDestination } from "@/features/account-management/hooks/useBrowsingDestination.ts";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";

/**
 * Whose delivery assessment the listing page can show:
 * - `checking`: sign-in, the search location or the browser's refetch is still resolving (the
 *   server never renders a private assessment, so the first paint is always this or signed-out);
 * - `signedOut`, `noLocation`: what the viewer can do to get one;
 * - `assessed`: `userState.shipping` is there;
 * - `unavailable`: signed in with a search location, but the read returned no assessment.
 */
export type ShippingViewer = "checking" | "signedOut" | "noLocation" | "assessed" | "unavailable";

export function useShippingViewer(hasAssessment: boolean): ShippingViewer {
    const { user, isResolved } = useResolvedAuth();
    const destination = useBrowsingDestination(user?.userId ?? "", !!user);
    const fetchingDetail = useIsFetching({
        queryKey: [...productListingQueryKeys.all, "detail"],
    });

    if (hasAssessment) return "assessed";
    if (!isResolved) return "checking";
    if (!user) return "signedOut";
    if (destination.isPending) return "checking";
    if (destination.isError) return "unavailable";
    const kind = destination.data?.destination.kind;
    if (!kind || kind === "NONE") return "noLocation";
    if (fetchingDetail > 0) return "checking";
    return "unavailable";
}
