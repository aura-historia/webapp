import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { SUBSCRIPTION_TYPE_TRANSLATION_KEYS } from "@/data/internal/account/SubscriptionType.ts";
import { useUserAccount } from "@/features/account-management/hooks/useUserAccount.ts";
import { CARD_CLASS } from "@/features/account-management/lib/accountStyles.ts";
import { PricingPlans } from "@/features/billing/components/PricingPlans.tsx";
import { useStripeBilling } from "@/features/billing/hooks/useStripeBilling.ts";
import { cn } from "@/lib/utils.ts";

const MANAGE_SOURCE = "manage";

/**
 * The account's Subscription section (board "Account · Subscription section"): the current plan,
 * with the payment provider's portal for a paid plan, then the plans to upgrade or switch to.
 */
export function SubscriptionPlanSection() {
    const { t } = useTranslation();
    const { data: userAccount, isPending } = useUserAccount();
    // One billing session for the Manage button and the plans, so neither starts a second one.
    const billing = useStripeBilling();
    const { handleSubscribe, isLoading, pendingSource } = billing;

    const subscriptionType = userAccount?.subscriptionType;
    // The plan could not be loaded: keep the way to the portal, as the backend knows the plan.
    const isUnknown = !isPending && subscriptionType === undefined;
    const isPaid = subscriptionType === "pro" || subscriptionType === "ultimate";

    return (
        <div className="flex flex-col gap-9">
            <div
                className={cn(
                    CARD_CLASS,
                    "flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between",
                )}
                aria-busy={isPending || undefined}
            >
                <div className="flex min-w-0 flex-col gap-1.5">
                    <span
                        className={monoLabelVariants({
                            size: "kicker",
                            className: "text-ink-muted",
                        })}
                    >
                        {t("account.subscription.currentPlanCaption")}
                    </span>
                    {isPending && <Skeleton className="my-1 h-8 w-32" />}
                    {subscriptionType && (
                        <span className="font-serif text-title-lg font-normal">
                            {t(SUBSCRIPTION_TYPE_TRANSLATION_KEYS[subscriptionType])}
                        </span>
                    )}
                    {isUnknown && (
                        <span className="text-body-sm text-ink-secondary">
                            {t("account.subscription.planUnavailable")}
                        </span>
                    )}
                    {isPaid && (
                        <span className="text-body-sm text-ink-secondary">
                            {t("account.subscription.paidNote")}
                        </span>
                    )}
                </div>
                {(isPaid || isUnknown) && (
                    // A paid member's billing session is always the payment provider's portal.
                    <Button
                        variant="secondary"
                        size="lg"
                        className="w-full sm:w-auto"
                        disabled={isLoading}
                        pending={isLoading && pendingSource === MANAGE_SOURCE}
                        onClick={() =>
                            void handleSubscribe(
                                subscriptionType === "ultimate" ? "ULTIMATE" : "PRO",
                                "YEARLY",
                                MANAGE_SOURCE,
                            )
                        }
                    >
                        {t("account.subscription.manageCta")}
                        <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
                    </Button>
                )}
            </div>

            <PricingPlans
                variant="account"
                billing={billing}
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
