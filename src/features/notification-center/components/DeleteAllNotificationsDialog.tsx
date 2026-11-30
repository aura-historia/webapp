import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { useDeleteAllNotifications } from "@/features/notification-center/api/useDeleteAllNotifications.ts";
import { ConfirmDialog } from "@/components/common/ConfirmDialog.tsx";

type Props = {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
};

/** Confirms deleting every notification; it stays open and locked until the request finishes. */
export function DeleteAllNotificationsDialog({ open, onOpenChange }: Props) {
    const { t } = useTranslation();
    const { mutate: deleteAll, isPending } = useDeleteAllNotifications();

    const handleDelete = () => deleteAll(undefined, { onSuccess: () => onOpenChange(false) });

    return (
        <ConfirmDialog
            open={open}
            onOpenChange={onOpenChange}
            title={
                <Trans
                    i18nKey="notifications.deleteAllConfirm.title"
                    components={HEADLINE_COMPONENTS}
                />
            }
            description={t("notifications.deleteAllConfirm.description")}
            confirmLabel={t("notifications.deleteAll")}
            pendingLabel={t("notifications.deleteAllConfirm.deleting")}
            cancelLabel={t("notifications.deleteAllConfirm.cancel")}
            pending={isPending}
            onConfirm={handleDelete}
        />
    );
}
