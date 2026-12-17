import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import type { AdminListingSourceDetail } from "@/data/internal/listing-source/AdminListingSource.ts";
import { AdminConfirmDialog } from "@/features/admin/common/components/AdminConfirmDialog.tsx";
import { AdminListingJobProgress } from "@/features/admin/common/components/AdminListingJobProgress.tsx";
import {
    AdminRemovalPanel,
    AdminRemovalRow,
} from "@/features/admin/common/components/AdminRemovalPanel.tsx";
import {
    type AdminListingSourceLifecycleCommand,
    useAdminListingSourceLifecycle,
} from "../api/useAdminListingSources.ts";

/**
 * A withdrawn source's withdrawal, or the restore job of its latest reinstatement (board "Admin ·
 * Listing sources & product listings — removals"). Renders nothing for a source never withdrawn.
 */
export function AdminListingSourceLifecycleSection({
    source,
}: {
    readonly source: AdminListingSourceDetail;
}) {
    const { t } = useTranslation();
    const job = source.listingJob && (
        <AdminRemovalRow label={t("adminListingSources.lifecycle.listings")}>
            <AdminListingJobProgress job={source.listingJob} />
        </AdminRemovalRow>
    );
    if (source.withdrawal) {
        return (
            <AdminRemovalPanel
                tone="sunken"
                status={t("adminListingSources.lifecycle.withdrawnStatus")}
                reason={source.withdrawal.reason}
                contentNoticeId={source.withdrawal.contentNoticeId}
                at={source.withdrawal.withdrawnAt}
                by={source.withdrawal.withdrawnBy}
            >
                {job}
            </AdminRemovalPanel>
        );
    }
    if (source.listingJob?.action !== "RESTORE_LISTINGS") return null;
    return (
        <div className="flex flex-col gap-1.5 rounded-md bg-surface-sunken px-4 py-3.5">
            <p className="text-meta text-ink-secondary">
                {t("adminListingSources.lifecycle.reinstatedStatus")}
            </p>
            <AdminListingJobProgress job={source.listingJob} />
        </div>
    );
}

type PendingConfirmation = {
    readonly action: AdminListingSourceLifecycleCommand;
    /** Captured when the confirmation opened; a newer version needs a new confirmation. */
    readonly expectedVersion: number;
};

/** Withdraw (oxblood outline) on an active source, Reinstate (outline) on a withdrawn one. */
export function AdminListingSourceLifecycleAction({
    source,
}: {
    readonly source: AdminListingSourceDetail;
}) {
    const { t } = useTranslation();
    const command = useAdminListingSourceLifecycle(source.listingSourceId);
    const [confirmation, setConfirmation] = useState<PendingConfirmation>();
    const trigger = useRef<HTMLButtonElement>(null);
    const action: AdminListingSourceLifecycleCommand =
        source.lifecycle === "WITHDRAWN" ? "reinstate" : "withdraw";

    const confirm = async () => {
        if (!confirmation) return;
        try {
            const result = await command.mutateAsync(confirmation);
            toast.success(
                t(
                    result.outcome === "UNCHANGED"
                        ? `adminListingSources.lifecycle.${confirmation.action}UnchangedToast`
                        : `adminListingSources.lifecycle.${confirmation.action}DoneToast`,
                ),
            );
        } catch (error) {
            // The source has been reloaded; it must be reviewed before another attempt.
            toast.error(
                error instanceof Error
                    ? error.message
                    : t("adminListingSources.errors.requestFailed"),
            );
        }
        setConfirmation(undefined);
    };

    const shown = confirmation?.action;
    return (
        <>
            <Button
                ref={trigger}
                disabled={command.isPending}
                onClick={() => {
                    command.reset();
                    setConfirmation({ action, expectedVersion: source.version });
                }}
                variant={action === "withdraw" ? "dangerOutline" : "secondary"}
            >
                {t(`adminListingSources.lifecycle.${action}Action`)}
            </Button>
            <AdminConfirmDialog
                open={confirmation !== undefined}
                onOpenChange={(next) => {
                    if (!next) setConfirmation(undefined);
                }}
                title={
                    shown && t(`adminListingSources.lifecycle.${shown}Title`, { name: source.name })
                }
                version={confirmation?.expectedVersion}
                confirmLabel={shown && t(`adminListingSources.lifecycle.${shown}Confirm`)}
                tone={shown === "withdraw" ? "danger" : "primary"}
                pending={command.isPending}
                onConfirm={() => void confirm()}
                returnFocusRef={trigger}
            >
                {shown && (
                    <>
                        <p>{t(`adminListingSources.lifecycle.${shown}Consequence`)}</p>
                        <p>{t(`adminListingSources.lifecycle.${shown}Note`)}</p>
                    </>
                )}
            </AdminConfirmDialog>
        </>
    );
}
