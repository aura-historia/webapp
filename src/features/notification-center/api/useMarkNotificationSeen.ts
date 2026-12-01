import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateNotificationSeen } from "@/client";
import { toast } from "sonner";
import { useApiError } from "@/hooks/common/useApiError.ts";

import { getMutationViewer } from "@/features/authentication/lib/mutationViewer.ts";
import { commitNotificationMutation } from "./notificationCache.ts";
import { requestError } from "@/lib/api/requestError.ts";

export function useMarkNotificationSeen() {
    const queryClient = useQueryClient();
    const { getErrorMessage } = useApiError();

    return useMutation({
        onMutate: getMutationViewer,
        mutationFn: async (notificationId: string) => {
            const result = await updateNotificationSeen({
                path: { notificationId },
                body: { seen: true },
            });

            if (result.error) {
                throw requestError(getErrorMessage, result.error);
            }
        },
        onSuccess: (_, notificationId, viewerId) =>
            commitNotificationMutation(queryClient, [notificationId], "seen", viewerId),
        onError: (error) => {
            toast.error(error.message);
        },
    });
}
