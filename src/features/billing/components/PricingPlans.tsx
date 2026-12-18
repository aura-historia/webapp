import { Link } from "@tanstack/react-router";
import { Check, Sparkles } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import type { BillingCycle } from "@/data/internal/billing/BillingCycle.ts";
import type { SubscriptionType } from "@/data/internal/account/SubscriptionType.ts";
import type { BillingPlan } from "@/data/internal/billing/BillingPlan.ts";
import { CURRENCY_MINOR_UNIT_EXPONENTS, parseCurrency } from "@/data/internal/common/Currency.ts";
import { useUserAccount } from "@/features/account-management/hooks/useUserAccount.ts";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import {
    type BillingInterval,
    PRICING_TIERS,
    type PricingTier,
} from "@/features/billing/components/PricingPlans.data.ts";
import { useStripeBilling } from "@/features/billing/hooks/useStripeBilling.ts";
import { type PricingCta, pricingCtaFor } from "@/features/billing/lib/pricingCta.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";

/**
 * Where the plans are shown:
 * - `page`: the public pricing page; Pro on the ink ground with "Most popular".
 * - `account`: the account's Subscription section; parchment cards, the current plan outlined
 *   in ink, upgrades filled, three across only where the column is wide enough.
 */
export type PricingPlansVariant = "page" | "account";

const CTA_BASE = cn(
    "mt-auto flex w-full cursor-pointer items-center justify-center gap-2 rounded-pill text-body transition-opacity disabled:cursor-default disabled:opacity-35",
    "focus-ring",
);
const CTA_HEIGHT: Record<PricingPlansVariant, string> = {
    page: "h-13 sm:h-12",
    account: "h-11",
};
/** The upgrade on the ink card, on its parchment pill. */
const CTA_PRIMARY_ON_INK = "bg-surface font-medium text-ink hover:opacity-90";
const CTA_SECONDARY = "text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] hover:text-brass-ink";
/** The visitor's own plan: a status in the CTA's place, not an action. */
const CTA_CURRENT = "cursor-default text-ink-secondary shadow-[inset_0_0_0_1px_var(--line)]";
/** From this many characters (e.g. "1 399 TWD") the prices step down a size to fit the cards. */
const LONG_PRICE_LENGTH = 9;

/**
 * The plan sent to the billing entrypoint. Paid visitors always get the Stripe customer portal,
 * where plan changes happen, so the Free card sends their current plan to open it.
 */
function billingPlanFor(tier: SubscriptionType, currentPlan?: SubscriptionType): BillingPlan {
    switch (tier) {
        case "pro":
            return "PRO";
        case "ultimate":
            return "ULTIMATE";
        case "free":
            return currentPlan === "ultimate" ? "ULTIMATE" : "PRO";
    }
}

const CTA_LABEL_KEYS: Record<PricingCta, string> = {
    "get-started": "pricing.getStartedFree",
    subscribe: "pricing.subscribe",
    current: "pricing.currentPlan",
    upgrade: "pricing.upgrade",
    switch: "pricing.switchPlan",
};

interface PricingCtaControlProps {
    readonly cta: PricingCta;
    readonly variant: PricingPlansVariant;
    /** The highlighted card on the ink ground. */
    readonly isInk: boolean;
    /** Auth has resolved to a signed-out visitor, who can sign up for Free. */
    readonly canSignUp: boolean;
    /** A billing session is being created, from any button. */
    readonly isBusy: boolean;
    /** This button started the billing session that is being created. */
    readonly isPending: boolean;
    /** Signed in, but the current plan is still loading. */
    readonly isPlanPending: boolean;
    readonly onSelect: () => void;
}

function PricingCtaControl({
    cta,
    variant,
    isInk,
    canSignUp,
    isBusy,
    isPending,
    isPlanPending,
    onSelect,
}: PricingCtaControlProps) {
    const { t } = useTranslation();
    const label = t(CTA_LABEL_KEYS[cta]);
    const base = cn(CTA_BASE, CTA_HEIGHT[variant]);

    if (cta === "current") {
        return (
            <p className={cn(base, CTA_CURRENT)}>
                <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                {label}
            </p>
        );
    }

    if (cta === "get-started") {
        // Auth still restoring, or signed in with the plan unknown: nothing to start yet.
        if (!canSignUp) {
            return (
                <button type="button" disabled className={cn(base, CTA_SECONDARY)}>
                    {label}
                </button>
            );
        }

        return (
            <Link
                to="/$lng/login"
                search={{ mode: "sign-up" }}
                params={true}
                from="/$lng"
                className={cn(base, CTA_SECONDARY)}
            >
                {label}
            </Link>
        );
    }

    if (variant === "account") {
        // In the account the plans use the design system's Button: upgrades filled, switches down
        // in outline, like the account's other actions.
        return (
            <Button
                variant={cta === "upgrade" ? "primary" : "secondary"}
                size="md"
                className="mt-auto w-full"
                disabled={isBusy || isPlanPending}
                pending={isPending}
                onClick={onSelect}
            >
                {label}
            </Button>
        );
    }

    // On the page the upgrade is filled on the ink card only. A switch down, and a subscription
    // to a card off the ink ground, stay secondary.
    const isPrimary = isInk && cta !== "switch";

    return (
        <button
            type="button"
            data-theme={isPrimary ? "light" : undefined}
            disabled={isBusy || isPlanPending}
            aria-busy={isPending || undefined}
            onClick={onSelect}
            className={cn(base, isPrimary ? CTA_PRIMARY_ON_INK : CTA_SECONDARY)}
        >
            {isPending && <Spinner />}
            {label}
        </button>
    );
}

interface IntervalToggleProps {
    readonly value: BillingInterval;
    readonly variant: PricingPlansVariant;
    readonly onChange: (value: BillingInterval) => void;
}

function IntervalToggle({ value, variant, onChange }: IntervalToggleProps) {
    const { t } = useTranslation();
    const optionClass = cn(
        "inline-flex flex-1 cursor-pointer items-center justify-center rounded-pill text-body-sm transition-colors sm:flex-none",
        variant === "page" ? "h-10 gap-2.5 px-[18px]" : "h-9 gap-2 px-4",
        "focus-ring",
    );

    return (
        <fieldset className="m-0 flex w-full items-center gap-1 rounded-pill border-0 bg-surface-sunken p-1 sm:inline-flex sm:w-auto">
            <legend className="sr-only">{t("pricing.billingInterval")}</legend>
            <button
                type="button"
                aria-pressed={value === "monthly"}
                onClick={() => onChange("monthly")}
                className={cn(
                    optionClass,
                    value === "monthly"
                        ? "bg-ink font-medium text-surface"
                        : "text-ink-secondary hover:text-ink",
                )}
            >
                {t("pricing.monthly")}
            </button>
            <button
                type="button"
                aria-pressed={value === "yearly"}
                onClick={() => onChange("yearly")}
                className={cn(
                    optionClass,
                    variant === "page" ? "pr-2" : "pr-1.5",
                    value === "yearly"
                        ? "bg-ink font-medium text-surface"
                        : "text-ink-secondary hover:text-ink",
                )}
            >
                {t("pricing.yearly")}
                <span
                    className={monoLabelVariants({
                        size: "tag",
                        className:
                            "rounded-pill bg-oxblood px-2 py-[3px] font-normal text-on-oxblood",
                    })}
                >
                    {t("pricing.yearlySavings")}
                </span>
            </button>
        </fieldset>
    );
}

/** A billing session shared with other controls in the same view (the account's Manage button). */
export type PricingPlansBilling = ReturnType<typeof useStripeBilling>;

interface PricingPlansProps {
    readonly variant: PricingPlansVariant;
    /**
     * The billing session to use, when other controls beside the plans open one too, so none of
     * them starts a second session while one is being created. Defaults to the plans' own.
     */
    readonly billing?: PricingPlansBilling;
    /** Beside the billing interval switch: the page's title and lead, or the account's heading. */
    readonly heading: ReactNode;
    /** The heading level of each plan's name: below the page's h1, or the account section's h3. */
    readonly planHeadingLevel: "h2" | "h4";
}

/** The three plans, billed monthly or yearly, in the visitor's currency (board "Pricing · Plans"). */
export function PricingPlans({ variant, billing, heading, planHeadingLevel }: PricingPlansProps) {
    const { t, i18n } = useTranslation();
    const { preferences } = useUserPreferences();
    // Stored preferences are not validated on load; fall back to EUR for unsupported codes.
    const currency = parseCurrency(preferences.currency);
    const [billingInterval, setBillingInterval] = useState<BillingInterval>("yearly");
    const { isAuthenticated, isResolved: isAuthResolved } = useResolvedAuth();
    const { data: userAccount, isPending: isAccountPending } = useUserAccount();
    // Signed out, or the account has not loaded: every card keeps its default call to action.
    const currentPlan =
        isAuthResolved && isAuthenticated ? userAccount?.subscriptionType : undefined;
    const isPlanPending = isAuthResolved && isAuthenticated && isAccountPending;
    const ownBilling = useStripeBilling();
    const { handleSubscribe, isLoading, pendingSource } = billing ?? ownBilling;
    const isYearly = billingInterval === "yearly";
    const billingCycle: BillingCycle = isYearly ? "YEARLY" : "MONTHLY";
    const isAccount = variant === "account";
    const PlanHeading = planHeadingLevel;

    // Charge precision follows the currency's minor unit (none for JPY and KRW), so a yearly
    // per-month equivalent never shows fractions the currency cannot be charged in.
    const minorUnitDigits = CURRENCY_MINOR_UNIT_EXPONENTS[currency];
    const formatAmount = (amount: number) =>
        new Intl.NumberFormat(i18n.language, {
            style: "currency",
            currency,
            minimumFractionDigits: Number.isInteger(amount) ? 0 : minorUnitDigits,
            maximumFractionDigits: minorUnitDigits,
        }).format(amount);

    const priceFor = (tier: PricingTier): { current: string; regular?: string } => {
        if (tier.id === "free") {
            return { current: formatAmount(0) };
        }

        const monthly = tier.prices[currency];

        if (isYearly) {
            // The yearly charge is ten monthly charges; show it spread over twelve months.
            return {
                current: formatAmount(tier.yearlyPrices[currency] / 12),
                regular: formatAmount(monthly),
            };
        }

        return { current: formatAmount(monthly) };
    };

    const prices = PRICING_TIERS.map(priceFor);
    // One size for the whole row, so a short free price never outsizes the paid ones.
    const hasLongPrice = prices.some((price) => price.current.length >= LONG_PRICE_LENGTH);
    const priceSizeClass = isAccount
        ? hasLongPrice
            ? "text-title-md"
            : "text-title-lg"
        : hasLongPrice
          ? "text-title-lg"
          : "text-display-section";

    const noteFor = (tier: PricingTier) => {
        if (tier.id === "free") return t("pricing.alwaysFree");
        return isYearly ? t("pricing.billingNoteYearly") : t("pricing.billingNoteMonthly");
    };

    return (
        <div className={cn("flex flex-col", isAccount ? "@container gap-5" : "gap-8 sm:gap-14")}>
            <div
                className={cn(
                    "flex flex-wrap justify-between",
                    isAccount ? "items-center gap-x-6 gap-y-3" : "items-end gap-8",
                )}
            >
                {heading}
                <IntervalToggle
                    value={billingInterval}
                    variant={variant}
                    onChange={setBillingInterval}
                />
            </div>

            <div className={cn("flex flex-col", isAccount ? "gap-5" : "gap-5 sm:gap-6")}>
                <div
                    className={cn(
                        "grid grid-cols-1 items-stretch",
                        isAccount ? "gap-3 @[44rem]:grid-cols-3" : "gap-3 sm:gap-4 lg:grid-cols-3",
                    )}
                >
                    {PRICING_TIERS.map((tier, index) => {
                        const price = prices[index];
                        const isInk = !isAccount && tier.isHighlighted === true;
                        const cta = pricingCtaFor(tier.id, currentPlan);
                        const headingId = isAccount
                            ? `account-plan-${tier.id}`
                            : `pricing-${tier.id}`;

                        return (
                            <article
                                key={tier.id}
                                aria-labelledby={headingId}
                                aria-current={cta === "current" ? "true" : undefined}
                                data-theme={isInk ? "dark" : undefined}
                                className={cn(
                                    "flex flex-col text-ink",
                                    isAccount
                                        ? "gap-5 rounded-panel p-5"
                                        : "gap-7 rounded-card p-[22px] sm:p-[clamp(24px,3vw,36px)]",
                                    isInk
                                        ? "bg-surface shadow-[0_0_0_1px_rgba(184,147,90,0.45)]"
                                        : isAccount && cta === "current"
                                          ? "bg-surface shadow-[0_0_0_1.5px_var(--ink)]"
                                          : isAccount
                                            ? "bg-surface shadow-ring"
                                            : "bg-surface-raised shadow-ring",
                                )}
                            >
                                <div className="flex flex-col gap-2.5">
                                    <div className="flex items-center justify-between gap-3">
                                        <PlanHeading
                                            id={headingId}
                                            className={monoLabelVariants({
                                                // Phones step the page's kicker down to a legend.
                                                size: isAccount ? "kicker" : "legend",
                                                className: cn(
                                                    "font-normal",
                                                    !isAccount && "sm:text-kicker",
                                                    isInk ? "text-brass" : "text-brass-ink",
                                                ),
                                            })}
                                        >
                                            {t(tier.nameKey)}
                                        </PlanHeading>
                                        {isInk && (
                                            <span
                                                className={monoLabelVariants({
                                                    size: "tag",
                                                    className:
                                                        "rounded-sm bg-oxblood px-2 py-[3px] text-on-oxblood",
                                                })}
                                            >
                                                {t("pricing.mostPopular")}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-body-sm text-ink-secondary">
                                        {t(tier.descKey)}
                                    </p>
                                </div>

                                <div
                                    className={cn(
                                        "flex flex-col gap-2 border-t border-line",
                                        isAccount ? "pt-4" : "pt-[22px]",
                                    )}
                                >
                                    <div className="flex flex-wrap items-baseline gap-3">
                                        <span className={cn("font-serif", priceSizeClass)}>
                                            {price.current}
                                        </span>
                                        {price.regular && (
                                            <s className="font-serif text-question text-ink-muted">
                                                <span className="sr-only">
                                                    {t("pricing.regularPrice")}{" "}
                                                </span>
                                                {price.regular}
                                            </s>
                                        )}
                                    </div>
                                    <span
                                        className={monoLabelVariants({
                                            size: isAccount ? "label" : "legend",
                                            className: cn(
                                                "text-ink-muted",
                                                !isAccount && "sm:text-label",
                                            ),
                                        })}
                                    >
                                        {noteFor(tier)}
                                    </span>
                                </div>

                                <ul className="flex flex-col gap-3 text-body-sm text-ink-secondary">
                                    {tier.features.map((feature) => (
                                        <li
                                            key={feature.key}
                                            className={cn(
                                                "flex gap-2.5",
                                                feature.isAccent && "font-semibold text-ink",
                                            )}
                                        >
                                            {feature.isAccent ? (
                                                <Sparkles
                                                    aria-hidden="true"
                                                    className="mt-0.5 size-4 shrink-0 text-brass-ink"
                                                    strokeWidth={1.8}
                                                />
                                            ) : (
                                                <Check
                                                    aria-hidden="true"
                                                    className={cn(
                                                        "mt-0.5 size-4 shrink-0",
                                                        isInk ? "text-brass" : "text-oxblood",
                                                    )}
                                                    strokeWidth={2}
                                                />
                                            )}
                                            {t(feature.key)}
                                        </li>
                                    ))}
                                </ul>

                                <PricingCtaControl
                                    cta={cta}
                                    variant={variant}
                                    isInk={isInk}
                                    canSignUp={isAuthResolved && !isAuthenticated}
                                    isBusy={isLoading}
                                    isPending={isLoading && pendingSource === `plan:${tier.id}`}
                                    isPlanPending={isPlanPending}
                                    onSelect={() =>
                                        handleSubscribe(
                                            billingPlanFor(tier.id, currentPlan),
                                            billingCycle,
                                            `plan:${tier.id}`,
                                        )
                                    }
                                />
                            </article>
                        );
                    })}
                </div>
                <p
                    className={cn(
                        "text-body-sm text-pretty text-ink-muted",
                        !isAccount && "text-center",
                    )}
                >
                    {t("pricing.alertTiming")}
                </p>
            </div>
        </div>
    );
}
