import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSkipSetup } from "@/features/authentication/hooks/useSkipSetup.ts";
import { cn } from "@/lib/utils.ts";

type SkipSetupButtonProps = {
    /**
     * `text` above the progress bar from 640px; `pill` in the phone app bar, in place of the
     * menu button (design boards "Onboarding — desktop" and "Onboarding — mobile 390").
     */
    readonly variant: "text" | "pill";
    readonly className?: string;
};

/** "Skip setup": leaves the remaining registration steps in one click. */
export function SkipSetupButton({ variant, className }: SkipSetupButtonProps) {
    const { t } = useTranslation();
    const skipSetup = useSkipSetup();

    if (variant === "pill") {
        return (
            <button
                type="button"
                onClick={skipSetup}
                className={cn(
                    "group inline-flex min-h-11 shrink-0 cursor-pointer items-center px-1 focus-visible:outline-none",
                    className,
                )}
            >
                <span className="inline-flex h-9 items-center gap-1.5 rounded-pill px-3.5 text-[13px] font-medium text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] transition-shadow group-hover:shadow-[inset_0_0_0_1px_var(--ink)] group-focus-visible:outline-2 group-focus-visible:outline-offset-3 group-focus-visible:outline-brass group-focus-visible:outline-solid">
                    {t("auth.onboarding.skipSetup")}
                    <ArrowRight aria-hidden="true" className="size-[13px]" strokeWidth={1.8} />
                </span>
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={skipSetup}
            className={cn(
                "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-pill px-2.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-sunken hover:text-ink",
                "focus-ring",
                className,
            )}
        >
            {t("auth.onboarding.skipSetup")}
            <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        </button>
    );
}

/** The step's own "Skip setup" row above the progress bar; phones show the app-bar pill. */
export function SkipSetupRow() {
    return (
        <div className="-mt-2.5 -mr-2.5 -mb-4.5 hidden justify-end sm:flex">
            <SkipSetupButton variant="text" />
        </div>
    );
}
