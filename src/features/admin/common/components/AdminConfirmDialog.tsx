import type { ReactNode, RefObject } from "react";
import { useTranslation } from "react-i18next";
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import {
    ADMIN_DIALOG_CONTENT_CLASS,
    ADMIN_SECTION_TITLE_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";

/**
 * A confirmation for a command that changes a record (boards "Admin · States", "Admin · Content
 * notices — decide" and "Admin · Listing sources & product listings — removals"): the question,
 * what happens, the version it applies to, Cancel and the confirm button that names the action.
 * The confirm button keeps the dialog open until the request settles; focus returns to the
 * trigger. `danger` (oxblood fill) for a removal, `primary` (ink) for an undo.
 */
export function AdminConfirmDialog({
    open,
    onOpenChange,
    title,
    children,
    version,
    confirmLabel,
    onConfirm,
    pending = false,
    tone = "danger",
    error,
    returnFocusRef,
}: {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly title: ReactNode;
    /** The consequences, one paragraph each. */
    readonly children: ReactNode;
    /** The version captured when the dialog opened; a newer one needs a new confirmation. */
    readonly version?: number;
    readonly confirmLabel: ReactNode;
    readonly onConfirm: () => void;
    readonly pending?: boolean;
    readonly tone?: "danger" | "primary";
    /** A failure that leaves the dialog open, so the admin can try again or cancel. */
    readonly error?: string;
    readonly returnFocusRef?: RefObject<HTMLElement | null>;
}) {
    const { t } = useTranslation();
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                if (!next && pending) return;
                onOpenChange(next);
            }}
        >
            <AlertDialogContent
                className={cn(ADMIN_DIALOG_CONTENT_CLASS, "gap-5 p-6 sm:max-w-[480px] sm:p-7")}
                onCloseAutoFocus={(event) => {
                    if (!returnFocusRef?.current) return;
                    event.preventDefault();
                    returnFocusRef.current.focus();
                }}
            >
                <AlertDialogHeader className="gap-3 text-left">
                    <AlertDialogTitle className={ADMIN_SECTION_TITLE_CLASS}>
                        {title}
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                        <div className="flex flex-col gap-2 text-body-sm text-ink-secondary">
                            {children}
                            {version !== undefined && (
                                <p className="font-mono text-meta text-ink-muted">
                                    {t("adminCommon.confirm.version", { version })}
                                </p>
                            )}
                        </div>
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {error && (
                    <p role="alert" className="text-meta text-oxblood">
                        {error}
                    </p>
                )}
                <AlertDialogFooter className="gap-2.5">
                    <AlertDialogCancel
                        disabled={pending}
                        className={buttonVariants({ variant: "secondary" })}
                    >
                        {t("adminCommon.cancel")}
                    </AlertDialogCancel>
                    {/* A plain button keeps the dialog open until the request settles. */}
                    <Button
                        pending={pending}
                        onClick={onConfirm}
                        variant={tone === "danger" ? "danger" : "primary"}
                    >
                        {confirmLabel}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
