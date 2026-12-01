import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type { UserAddress } from "@/data/internal/geography/UserAddress.ts";
import {
    UserAddressRequestError,
    useDeleteUserAddress,
} from "@/features/account-management/hooks/useUserAddresses.ts";
import { ConfirmDialog } from "@/components/common/ConfirmDialog.tsx";

interface DeleteAddressDialogProps {
    readonly viewerCacheKey: string;
    /** The current loaded version; after a conflict the refreshed list passes the new one. */
    readonly address: UserAddress;
    readonly onClose: () => void;
}

/** Confirms deleting one saved address; locks while the request runs. */
export function DeleteAddressDialog({
    viewerCacheKey,
    address,
    onClose,
}: DeleteAddressDialogProps) {
    const { t } = useTranslation();
    const { mutate, isPending } = useDeleteUserAddress(viewerCacheKey);
    const [conflicted, setConflicted] = useState(false);

    const confirm = () => {
        mutate(address, {
            onSuccess: () => {
                toast.success(t("account.addresses.toasts.deleted"));
                onClose();
            },
            onError: (error) => {
                if (!(error instanceof UserAddressRequestError)) return;
                if (error.isConflict) {
                    setConflicted(true);
                } else if (error.isNotFound) {
                    toast.info(t("account.addresses.toasts.missing"));
                    onClose();
                } else if (error.isAccessLoss) {
                    onClose();
                } else {
                    toast.error(t("account.addresses.toasts.deleteFailed"));
                }
            },
        });
    };

    return (
        <ConfirmDialog
            open
            onOpenChange={(open) => !open && onClose()}
            title={t("account.addresses.delete.title", { label: address.label })}
            description={
                <div className="flex flex-col gap-2">
                    <p>{t("account.addresses.delete.body")}</p>
                    {address.preferred && (
                        <p className="text-ink">{t("account.addresses.delete.preferred")}</p>
                    )}
                </div>
            }
            confirmLabel={t("account.addresses.delete.confirm")}
            cancelLabel={t("account.addresses.delete.cancel")}
            pending={isPending}
            error={conflicted ? t("account.addresses.delete.conflict") : undefined}
            onConfirm={confirm}
        />
    );
}
