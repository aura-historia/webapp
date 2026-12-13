import { useRef } from "react";

import { CopyTextButton } from "@/components/common/CopyTextButton.tsx";
import { cn } from "@/lib/utils.ts";

interface EmailCopyFieldProps {
    readonly email: string;
    /** The Copy button's name, naming what it copies ("Copy email address"). */
    readonly copyLabel: string;
    /** Announced after copying ("Email address copied"). */
    readonly copiedLabel: string;
    readonly className?: string;
}

/**
 * An email address in serif on a raised field, as a mailto link, with Copy beside it: the contact
 * bands of the press and careers pages, on parchment or ink.
 */
export function EmailCopyField({ email, copyLabel, copiedLabel, className }: EmailCopyFieldProps) {
    const emailRef = useRef<HTMLAnchorElement>(null);

    return (
        <div
            className={cn(
                "flex flex-wrap items-center gap-3 rounded-panel bg-surface-raised py-2.5 pr-2.5 pl-5 shadow-ring",
                className,
            )}
        >
            <a
                ref={emailRef}
                href={`mailto:${email}`}
                className={cn(
                    "inline-flex min-h-11 min-w-0 flex-1 items-center font-serif text-object-title [overflow-wrap:anywhere] underline-offset-4 hover:underline sm:text-title-md",
                    "focus-ring",
                )}
            >
                {email}
            </a>
            <CopyTextButton
                text={email}
                targetRef={emailRef}
                label={copyLabel}
                copiedLabel={copiedLabel}
            />
        </div>
    );
}
