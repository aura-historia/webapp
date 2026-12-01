import type { ComponentProps, ReactNode } from "react";
import { useTranslation } from "react-i18next";

import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";

type ConfirmDialogProps = {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    /** A serif question; put a closing phrase in `<em>` if the board does. */
    readonly title: ReactNode;
    /** One or two lines on the consequence. */
    readonly description: ReactNode;
    /** The named action ("Delete address"), never "OK". */
    readonly confirmLabel: ReactNode;
    /** While pending, in the present progressive ("Deleting…"); the confirm label otherwise. */
    readonly pendingLabel?: ReactNode;
    readonly onConfirm: () => void;
    /** The request runs: the dialog cannot be closed (Cancel, Escape) and confirm is pending. */
    readonly pending?: boolean;
    /** `danger` for destructive actions (oxblood), `primary` for consequential ones. */
    readonly tone?: "danger" | "primary";
    /** A failure, shown inside the dialog; the dialog stays open. Fixed, localized copy. */
    readonly error?: ReactNode;
    /** Cancel's label; "Cancel" by default. */
    readonly cancelLabel?: ReactNode;
    /** Extra content between the copy and the actions (a reason field, a note). */
    readonly children?: ReactNode;
    readonly onCloseAutoFocus?: ComponentProps<typeof AlertDialogContent>["onCloseAutoFocus"];
};

/**
 * Confirms a consequential action (design board "Admin · Partnership", dissolve): serif question,
 * the consequence, Cancel and the named action. It stays open and locked while the request runs,
 * and shows its error inside; the caller closes it on success.
 */
export function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel,
    pendingLabel,
    onConfirm,
    pending = false,
    tone = "danger",
    error,
    cancelLabel,
    children,
    onCloseAutoFocus,
}: ConfirmDialogProps) {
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
                onCloseAutoFocus={onCloseAutoFocus}
                aria-busy={pending || undefined}
                className="flex flex-col gap-5 p-6 sm:max-w-[480px] sm:p-7"
            >
                <div className="flex flex-col gap-2">
                    <AlertDialogTitle className="font-serif text-[26px] leading-[1.15] font-normal wrap-anywhere [&_em]:italic">
                        {title}
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                        <div className="text-body-sm leading-[1.6] text-ink-secondary">
                            {description}
                        </div>
                    </AlertDialogDescription>
                </div>
                {children}
                {error && <InlineAlert>{error}</InlineAlert>}
                <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                    <Button
                        variant="secondary"
                        disabled={pending}
                        onClick={() => onOpenChange(false)}
                    >
                        {cancelLabel ?? t("common.cancel")}
                    </Button>
                    <Button
                        variant={tone === "danger" ? "danger" : "primary"}
                        pending={pending}
                        pendingLabel={pendingLabel}
                        onClick={onConfirm}
                    >
                        {confirmLabel}
                    </Button>
                </div>
            </AlertDialogContent>
        </AlertDialog>
    );
}
