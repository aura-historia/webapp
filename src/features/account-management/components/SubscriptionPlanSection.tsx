import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { SUBSCRIPTION_TYPE_TRANSLATION_KEYS } from "@/data/internal/account/SubscriptionType.ts";
import { useUserAccount } from "@/features/account-management/hooks/useUserAccount.ts";
import { CARD_CLASS } from "@/features/account-management/lib/accountStyles.ts";
import { PricingPlans } from "@/features/billing/components/PricingPlans.tsx";
import { useStripeBilling } from "@/features/billing/hooks/useStripeBilling.ts";
import { cn } from "@/lib/utils.ts";

/**
 * The account's Subscription section (board "Account · Subscription section"): the current plan,
 * with the payment provider's portal for a paid plan, then the plans to upgrade or switch to.
 */
export function SubscriptionPlanSection() {
    const { t } = useTranslation();
    const { data: userAccount } = useUserAccount();
    const { handleSubscribe, isLoading } = useStripeBilling();

    const subscriptionType = userAccount?.subscriptionType ?? "free";
    const planName = t(SUBSCRIPTION_TYPE_TRANSLATION_KEYS[subscriptionType]);
    const isPaid = subscriptionType !== "free";

    return (
        <div className="flex flex-col gap-9">
            <div
                className={cn(
                    CARD_CLASS,
                    "flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between",
                )}
            >
                <div className="flex min-w-0 flex-col gap-1.5">
                    <span
                        className={monoLabelVariants({
                            size: "kicker",
                            className: "text-ink-muted",
                        })}
                    >
                        {t("account.subscription.currentPlanLabel")}
                    </span>
                    <span className="font-serif text-title-lg font-normal">{planName}</span>
                    {isPaid && (
                        <span className="text-body-sm text-ink-secondary">
                            {t("account.subscription.paidNote")}
                        </span>
                    )}
                </div>
                {isPaid && (
                    // A paid member's billing session is always the payment provider's portal.
                    <Button
                        variant="secondary"
                        size="lg"
                        className="w-full sm:w-auto"
                        pending={isLoading}
                        onClick={() =>
                            void handleSubscribe(
                                subscriptionType === "ultimate" ? "ULTIMATE" : "PRO",
                                "YEARLY",
                            )
                        }
                    >
                        {t("account.subscription.manageButton")}
                        {!isLoading && (
                            <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
                        )}
                    </Button>
                )}
            </div>

            <PricingPlans
                variant="account"
                planHeadingLevel="h4"
                heading={
                    <h3 className="font-serif text-title-sm font-normal">
                        {t("account.subscription.plansHeading")}
                    </h3>
                }
            />
        </div>
    );
}
