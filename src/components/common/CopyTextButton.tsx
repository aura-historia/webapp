import { Check, Copy } from "lucide-react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";

import { useCopyToClipboard } from "@/hooks/common/useCopyToClipboard.ts";
import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";

interface CopyTextButtonProps {
    readonly text: string;
    /** The element showing `text`; selected when copying fails. */
    readonly targetRef: RefObject<HTMLElement | null>;
    /** The button's accessible name, naming what it copies ("Copy address"). */
    readonly label: string;
    /** Announced, and the button's name, for two seconds after copying ("Address copied"). */
    readonly copiedLabel: string;
    /** Visible text before copying; "Copy" when left out. */
    readonly idleText?: string;
    readonly className?: string;
}

/**
 * Copies `text`: "Copied" for two seconds, announced once through a status region. When the browser
 * refuses the clipboard, the text is selected and an error toast says so.
 */
export function CopyTextButton({
    text,
    targetRef,
    label,
    copiedLabel,
    idleText,
    className,
}: CopyTextButtonProps) {
    const { t } = useTranslation();
    const { copied, copy: copyText } = useCopyToClipboard();
    const copy = () => copyText(text, { selectOnFailure: targetRef.current });

    const Icon = copied ? Check : Copy;

    return (
        <>
            <button
                type="button"
                onClick={copy}
                aria-label={copied ? copiedLabel : label}
                className={cn(buttonVariants({ variant: "secondary" }), className)}
            >
                <Icon aria-hidden="true" className="size-[15px]" strokeWidth={1.8} />
                <span aria-hidden="true">
                    {copied
                        ? t("common.clipboard.copied")
                        : (idleText ?? t("common.clipboard.copy"))}
                </span>
            </button>
            {/* Announced once, outside the button whose name it would otherwise repeat. */}
            <span role="status" className="sr-only">
                {copied ? copiedLabel : ""}
            </span>
        </>
    );
}
