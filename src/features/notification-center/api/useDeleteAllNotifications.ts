import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteNotifications } from "@/client";
import { toast } from "sonner";
import { useApiError } from "@/hooks/common/useApiError.ts";

import { getMutationViewer } from "@/features/authentication/lib/mutationViewer.ts";
import { commitNotificationMutation } from "./notificationCache.ts";
import { requestError } from "@/lib/api/requestError.ts";

export function useDeleteAllNotifications() {
    const queryClient = useQueryClient();
    const { getErrorMessage } = useApiError();

    return useMutation({
        onMutate: getMutationViewer,
        mutationFn: async () => {
            const result = await deleteNotifications();

            if (result.error) {
                throw requestError(getErrorMessage, result.error);
            }
        },
        onSuccess: (_, _variables, viewerId) =>
            commitNotificationMutation(queryClient, undefined, "delete", viewerId),
        onError: (error) => {
            toast.error(error.message);
        },
    });
}
