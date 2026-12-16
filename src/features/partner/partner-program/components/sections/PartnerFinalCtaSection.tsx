import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUp, Mail } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { LandingSection } from "@/components/common/LandingSection.tsx";
import { SectionHeading } from "@/components/common/SectionHeading.tsx";
import { PARTNER_PROGRAM_FRAGMENTS } from "@/features/partner/partner-program/config/partnerProgramFragments.ts";
import { cn } from "@/lib/utils.ts";
import { CONTACT_EMAIL } from "@/lib/contact.ts";

/**
 * The closing oxblood band: apply in the partner dashboard, or write to the partner team, with a
 * link back to the admission criteria.
 */
export default function PartnerFinalCtaSection() {
    const { t } = useTranslation();

    return (
        <LandingSection
            ground="oxblood"
            id={PARTNER_PROGRAM_FRAGMENTS.apply}
            labelledBy="partner-final-cta-title"
            className="py-16 sm:py-[clamp(72px,9vw,120px)]"
            containerClassName="grid grid-cols-1 items-end gap-8 lg:grid-cols-2 lg:gap-12"
        >
            <div className="flex flex-col items-start gap-3 sm:gap-4">
                <SectionHeading
                    id="partner-final-cta-title"
                    eyebrowClassName="text-brass-light"
                    title={<Trans i18nKey="partnerProgram.finalCta.title" />}
                    intro={
                        <span className="text-on-oxblood-muted">
                            {t("partnerProgram.finalCta.subtitle")}
                        </span>
                    }
                />
                <a
                    href={`#${PARTNER_PROGRAM_FRAGMENTS.standards}`}
                    className={cn(
                        "inline-flex min-h-11 items-center gap-2 text-body-sm text-on-oxblood underline underline-offset-4 transition-colors hover:text-brass-light",
                        "focus-ring",
                    )}
                >
                    {t("partnerProgram.finalCta.criteriaLink")}
                    <ArrowUp aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                </a>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3 lg:justify-end">
                <Link
                    to="/$lng/partners/applications"
                    params={true}
                    from="/$lng"
                    data-theme="light"
                    className={cn(
                        "inline-flex h-[52px] items-center justify-center gap-2.5 rounded-pill bg-surface px-7 text-body font-medium text-ink transition-opacity hover:opacity-90 sm:h-[54px]",
                        "focus-ring",
                    )}
                >
                    {t("partnerProgram.finalCta.primary")}
                    <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
                </Link>
                <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className={cn(
                        "inline-flex h-[52px] items-center justify-center gap-2.5 rounded-pill px-7 text-body text-on-oxblood shadow-[inset_0_0_0_1px_rgba(251,248,242,0.4)] transition-shadow hover:shadow-[inset_0_0_0_1px_var(--on-oxblood)] sm:h-[54px]",
                        "focus-ring",
                    )}
                >
                    <Mail aria-hidden="true" className="size-4" strokeWidth={1.8} />
                    {t("partnerProgram.finalCta.secondary")}
                </a>
            </div>
        </LandingSection>
    );
}
