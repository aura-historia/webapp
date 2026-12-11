import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateSearchFilterMatchFeedback } from "@/client";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useApiError } from "@/hooks/common/useApiError.ts";
import { mapToInternalSearchFilterProductMatch } from "@/data/internal/search-filter/SearchFilterProductMatch.ts";
import { productListingQueryKeys } from "@/data/internal/product/ProductListingQueryKeys.ts";
import {
    patchListingUserState,
    withSearchFilterMatchFeedback,
} from "@/features/product/catalog/lib/listingUserStateCache.ts";
import { requestError } from "@/lib/api/requestError.ts";

export function useSearchFilterMatchFeedback(filterId: string, productListingId: string) {
    const queryClient = useQueryClient();
    const { getErrorMessage } = useApiError();
    const { t } = useTranslation();

    return useMutation({
        mutationFn: async (feedback: boolean | null) => {
            const result = await updateSearchFilterMatchFeedback({
                path: { userSearchFilterId: filterId, productListingId },
                body: { feedback },
            });

            if (result.error) {
                throw requestError(getErrorMessage, result.error);
            }

            return mapToInternalSearchFilterProductMatch(result.data);
        },
        onError: (e) => {
            console.error("Error submitting match feedback:", e);
            toast.error(e.message ?? t("searchFilters.feedbackError"));
        },
        onSuccess: (match) => {
            patchListingUserState(
                queryClient,
                { productListingId },
                withSearchFilterMatchFeedback(
                    filterId,
                    match.feedback,
                    match.shippingMatchValuation,
                ),
            );
            queryClient.invalidateQueries({
                queryKey: productListingQueryKeys.savedSearchMatches(filterId),
            });
        },
    });
}
