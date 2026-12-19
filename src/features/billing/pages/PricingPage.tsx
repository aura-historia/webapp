import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { PAGE_TITLE_CLASS } from "@/components/common/PageHeader.tsx";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import { PricingPlans } from "@/features/billing/components/PricingPlans.tsx";
import { PAGE_COLUMN_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn } from "@/lib/utils.ts";

/**
 * The public pricing page (board "Pricing · /pricing"): the title and lead beside the billing
 * interval switch, the three plans and the alert note. Signed-in visitors also get a way to
 * their account's Subscription section.
 */
export function PricingPage() {
    const { t } = useTranslation();
    const { isAuthenticated, isResolved } = useResolvedAuth();

    return (
        <div className={cn(PAGE_COLUMN_CLASS, "flex flex-col gap-9 pt-8 pb-24 sm:pt-14 sm:pb-36")}>
            <PricingPlans
                variant="page"
                planHeadingLevel="h2"
                heading={
                    <div className="flex max-w-[720px] flex-col gap-4">
                        <h1 className={cn(PAGE_TITLE_CLASS, "text-balance")}>
                            {t("pricing.title")}
                        </h1>
                        <p className="max-w-[560px] text-body-sm text-ink-secondary sm:text-body">
                            {t("pricing.subtitle")}
                        </p>
                    </div>
                }
            />

            {isResolved && isAuthenticated && (
                <p className="text-center text-body-sm text-balance text-ink-secondary">
                    <Trans
                        i18nKey="pricing.accountLink"
                        components={{
                            account: (
                                <Link
                                    to="/$lng/me/account"
                                    hash="subscription"
                                    params={true}
                                    from="/$lng"
                                    className={cn(
                                        "rounded-xs text-ink underline decoration-line-strong underline-offset-3 hover:text-brass-ink",
                                        "focus-ring",
                                    )}
                                />
                            ),
                        }}
                    />
                </p>
            )}
        </div>
    );
}
