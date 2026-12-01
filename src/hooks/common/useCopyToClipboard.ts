import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

/** Selects the element's text so the reader can copy it themselves when the clipboard is refused. */
function selectText(element: HTMLElement | null | undefined) {
    if (!element) return;
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
}

type CopyOptions = {
    /** The element showing the text; selected when the clipboard is refused. */
    readonly selectOnFailure?: HTMLElement | null;
    /**
     * The failure toast, in place of the generic "Couldn't copy" with its description; for a
     * message that says what was not copied and what to do instead.
     */
    readonly failureMessage?: string;
};

/**
 * Copies text to the clipboard. `copied` is true for `resetAfterMs` after a copy (or until
 * unmount with `null`), for a "Copied" state. When the browser refuses (an insecure context, a denied permission), the text is selected
 * where given and an error toast says so; the promise resolves to whether the copy worked and never
 * rejects.
 */
export function useCopyToClipboard({
    resetAfterMs = 2000,
}: {
    /** How long "Copied" shows; `null` keeps it until the component unmounts. */
    readonly resetAfterMs?: number | null;
} = {}) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied || resetAfterMs === null) return;
        const timeout = setTimeout(() => setCopied(false), resetAfterMs);
        return () => clearTimeout(timeout);
    }, [copied, resetAfterMs]);

    const copy = useCallback(
        async (text: string, options: CopyOptions = {}): Promise<boolean> => {
            try {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                return true;
            } catch {
                setCopied(false);
                selectText(options.selectOnFailure);
                if (options.failureMessage) {
                    toast.error(options.failureMessage);
                } else {
                    toast.error(t("common.clipboard.failedTitle"), {
                        description: t("common.clipboard.failedDescription"),
                    });
                }
                return false;
            }
        },
        [t],
    );

    /** Drops the "Copied" state, e.g. when the text to copy changes. */
    const reset = useCallback(() => setCopied(false), []);

    return { copied, copy, reset };
}
