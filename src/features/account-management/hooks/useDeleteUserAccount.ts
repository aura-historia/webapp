import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { deleteUser } from "@/client";
import { useApiError } from "@/hooks/common/useApiError.ts";
import { requestError } from "@/lib/api/requestError.ts";

export function useDeleteUserAccount(): UseMutationResult<void, Error, void> {
    const queryClient = useQueryClient();
    const { getErrorMessage } = useApiError();

    return useMutation({
        mutationFn: async () => {
            const result = await deleteUser();

            if (result.error) {
                throw requestError(getErrorMessage, result.error);
            }
        },
        onSuccess: async () => {
            await queryClient.cancelQueries();
            queryClient.clear();
        },
    });
}
