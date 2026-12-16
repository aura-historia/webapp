import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import type {
    AdminProductListingDetail,
    AdminProductListingMutationResult,
} from "@/data/internal/product/AdminProductListing.ts";
import { AdminConfirmDialog } from "@/features/admin/common/components/AdminConfirmDialog.tsx";
import {
    useLiftAdminProductListingTakedown,
    useRestoreAdminProductListing,
    useTakeDownAdminProductListing,
    useWithdrawAdminProductListing,
} from "../api/useAdminProductListings.ts";

type LifecycleAction = "withdraw" | "restore" | "takeDown" | "liftTakedown";

type PendingConfirmation = {
    readonly action: LifecycleAction;
    /** Captured when the confirmation opened; a newer version requires a new confirmation. */
    readonly expectedVersion: number;
};

/**
 * The header's actions: a taken-down listing offers only Lift takedown (a restore would be
 * refused); otherwise Withdraw or Restore, and Take down. Unrecognized lifecycles offer none.
 */
export function availableLifecycleActions(
    listing: AdminProductListingDetail,
): readonly LifecycleAction[] {
    if (listing.takedown) return ["liftTakedown"];
    if (listing.lifecycle === "ACTIVE") return ["withdraw", "takeDown"];
    if (listing.lifecycle === "WITHDRAWN") return ["restore", "takeDown"];
    return [];
}

/** Removals open from an oxblood outline and confirm in oxblood; undos are ink. */
const DANGER_ACTIONS = new Set<LifecycleAction>(["withdraw", "takeDown"]);

/** The toast for a settled command; `UNCHANGED` means the listing already was in that state. */
function successKey(action: LifecycleAction, result?: AdminProductListingMutationResult): string {
    if (result?.outcome === "UNCHANGED") {
        return `adminProductListings.lifecycle.${action}UnchangedToast`;
    }
    return `adminProductListings.lifecycle.${action}DoneToast`;
}

/**
 * The header's lifecycle actions and their confirmation (board "Admin · Listing sources & product
 * listings — removals"), which shows the version captured when it opened.
 */
export function AdminProductListingLifecycleAction({
    listing,
}: {
    readonly listing: AdminProductListingDetail;
}) {
    const { t } = useTranslation();
    const id = listing.productListingId;
    const commands = {
        withdraw: useWithdrawAdminProductListing(id),
        restore: useRestoreAdminProductListing(id),
        takeDown: useTakeDownAdminProductListing(id),
        liftTakedown: useLiftAdminProductListingTakedown(id),
    };
    const [confirmation, setConfirmation] = useState<PendingConfirmation>();
    const triggers = useRef<Partial<Record<LifecycleAction, HTMLButtonElement | null>>>({});
    const returnFocus = useRef<HTMLButtonElement | null>(null);
    const actions = availableLifecycleActions(listing);
    const pending = Object.values(commands).some((command) => command.isPending);

    if (actions.length === 0) return null;

    const open = (action: LifecycleAction) => {
        for (const command of Object.values(commands)) command.reset();
        returnFocus.current = triggers.current[action] ?? null;
        setConfirmation({ action, expectedVersion: listing.expectedVersion });
    };

    const confirm = async () => {
        if (!confirmation) return;
        const { action, expectedVersion } = confirmation;
        try {
            const result = await commands[action].mutateAsync({ expectedVersion });
            toast.success(t(successKey(action, result ?? undefined)));
        } catch (error) {
            // The listing is refetched; it must be reviewed before another attempt.
            toast.error(
                error instanceof Error
                    ? error.message
                    : t("adminProductListings.errors.requestFailed"),
            );
        }
        setConfirmation(undefined);
    };

    const action = confirmation?.action;
    return (
        <>
            {actions.map((item) => (
                <Button
                    key={item}
                    ref={(element) => {
                        triggers.current[item] = element;
                    }}
                    disabled={pending}
                    onClick={() => open(item)}
                    variant={DANGER_ACTIONS.has(item) ? "dangerOutline" : "primary"}
                >
                    {t(`adminProductListings.lifecycle.${item}Action`)}
                </Button>
            ))}
            <AdminConfirmDialog
                open={confirmation !== undefined}
                onOpenChange={(next) => {
                    if (!next) setConfirmation(undefined);
                }}
                title={action && t(`adminProductListings.lifecycle.${action}Title`)}
                version={confirmation?.expectedVersion}
                confirmLabel={action && t(`adminProductListings.lifecycle.${action}Confirm`)}
                tone={action && DANGER_ACTIONS.has(action) ? "danger" : "primary"}
                pending={pending}
                onConfirm={() => void confirm()}
                returnFocusRef={returnFocus}
                fallbackFocus={() =>
                    Object.values(triggers.current).find((element) => element?.isConnected)
                }
            >
                {action && (
                    <>
                        <p>{t(`adminProductListings.lifecycle.${action}Consequence`)}</p>
                        <p>
                            {t(
                                action === "takeDown" || action === "liftTakedown"
                                    ? "adminProductListings.takedown.convergence"
                                    : "adminProductListings.lifecycle.convergence",
                            )}
                        </p>
                    </>
                )}
            </AdminConfirmDialog>
        </>
    );
}
