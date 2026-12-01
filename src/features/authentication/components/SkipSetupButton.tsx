import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button.tsx";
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
            <Button
                variant="secondary"
                size="xs"
                onClick={skipSetup}
                // The 36px pill gets a 44px touch area from an invisible ring around it.
                className={cn(
                    "relative mx-1 gap-1.5 after:absolute after:-inset-1 after:content-['']",
                    className,
                )}
            >
                {t("auth.onboarding.skipSetup")}
                <ArrowRight aria-hidden="true" className="size-[13px]" strokeWidth={1.8} />
            </Button>
        );
    }

    return (
        <Button
            variant="ghost"
            onClick={skipSetup}
            className={cn("gap-1.5 px-2.5 text-ink-secondary hover:text-ink", className)}
        >
            {t("auth.onboarding.skipSetup")}
            <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        </Button>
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
