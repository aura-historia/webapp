import { getUserSearchFilters } from "@/client";
import {
    mapToInternalUserSearchFilterCollection,
    type UserSearchFilterCollection,
} from "@/data/internal/search-filter/UserSearchFilterCollection.ts";
import { useApiError } from "@/hooks/common/useApiError.ts";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { requestError } from "@/lib/api/requestError.ts";

export function useUserSearchFilters(enabled = true): UseQueryResult<UserSearchFilterCollection> {
    const { getErrorMessage } = useApiError();

    return useQuery({
        queryKey: ["userSearchFilters"],
        enabled,
        queryFn: async () => {
            const result = await getUserSearchFilters();

            if (result.error) {
                throw requestError(getErrorMessage, result.error);
            }

            return mapToInternalUserSearchFilterCollection(result.data);
        },
    });
}
