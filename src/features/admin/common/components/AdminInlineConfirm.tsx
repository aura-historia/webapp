import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/components/ui/button.tsx";

/**
 * An inline confirmation that replaces its trigger (board "Admin · States"): a one-line question on
 * an oxblood ring (ink for a non-destructive confirm), Cancel and the confirm button that names the
 * action. Focus moves to Cancel when it opens; the caller returns focus to the trigger on cancel.
 */
export function AdminInlineConfirm({
    message,
    confirmLabel,
    onConfirm,
    onCancel,
    pending = false,
    tone = "danger",
    error,
    className,
}: {
    readonly message: string;
    readonly confirmLabel: string;
    readonly onConfirm: () => void;
    readonly onCancel: () => void;
    readonly pending?: boolean;
    readonly tone?: "danger" | "primary";
    readonly error?: string;
    readonly className?: string;
}) {
    const { t } = useTranslation();
    const cancelRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        cancelRef.current?.focus();
    }, []);

    return (
        <fieldset
            aria-label={message}
            className={cn(
                "m-0 min-w-0 border-0 p-0",
                "flex flex-col gap-3 rounded-md bg-surface p-4",
                tone === "danger"
                    ? "shadow-[inset_0_0_0_1.5px_var(--oxblood)]"
                    : "shadow-[inset_0_0_0_1.5px_var(--ink)]",
                className,
            )}
        >
            <p className="text-sm leading-normal">{message}</p>
            {error && (
                <p role="alert" className="text-meta text-oxblood">
                    {error}
                </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
                <Button
                    ref={cancelRef}
                    onClick={onCancel}
                    disabled={pending}
                    variant="secondary"
                    size="sm"
                >
                    <span className="text-box-cap">{t("adminCommon.cancel")}</span>
                </Button>
                <Button
                    onClick={onConfirm}
                    pending={pending}
                    variant={tone === "danger" ? "danger" : "primary"}
                    size="sm"
                >
                    {confirmLabel}
                </Button>
            </div>
        </fieldset>
    );
}
