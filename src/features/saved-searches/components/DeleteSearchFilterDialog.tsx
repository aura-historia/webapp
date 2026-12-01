import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useDeleteUserSearchFilter } from "@/features/saved-searches/api/useDeleteUserSearchFilter.ts";
import { ConfirmDialog } from "@/components/common/ConfirmDialog.tsx";

type Props = {
    readonly filterId: string;
    readonly filterName: string;
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly onDeleted?: () => void;
};

/** Confirms deleting a search filter; it stays open and locked until the request finishes. */
export function DeleteSearchFilterDialog({
    filterId,
    filterName,
    open,
    onOpenChange,
    onDeleted,
}: Props) {
    const { t } = useTranslation();
    const { mutate: deleteFilter, isPending } = useDeleteUserSearchFilter();

    const handleDelete = () =>
        deleteFilter(filterId, {
            onSuccess: () => {
                toast.success(t("searchFilters.deleteSuccess"));
                onOpenChange(false);
                onDeleted?.();
            },
            onError: (err) => toast.error(err.message),
        });

    return (
        <ConfirmDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t("searchFilters.deleteConfirm.title", { name: filterName })}
            description={t("searchFilters.deleteConfirm.description")}
            confirmLabel={t("searchFilters.deleteConfirm.confirm")}
            cancelLabel={t("searchFilters.deleteConfirm.cancel")}
            pending={isPending}
            onConfirm={handleDelete}
        />
    );
}
