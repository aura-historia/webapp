import { ArrowRight } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { LandingSection } from "@/components/common/LandingSection.tsx";
import { SectionHeading } from "@/components/common/SectionHeading.tsx";
import { PARTNER_PROGRAM_FRAGMENTS } from "@/features/partner/partner-program/config/partnerProgramFragments.ts";
import { cn } from "@/lib/utils.ts";
import { buttonVariants } from "@/components/ui/button.tsx";

/**
 * The partner admission criteria, in the order the page lists them. They are based on the Scope
 * and Partner admission sections of the backend's `docs/provider-eligibility.md`; the page drops
 * its "careful descriptions" standard and lets a business that misses a criterion apply all the
 * same. Keep the two in step when either changes.
 */
const STANDARDS = ["business", "catalogue", "oldStock", "contemporary", "conduct"] as const;

const STEPS = [
    { numeral: "I", key: "submit" },
    { numeral: "II", key: "review" },
    { numeral: "III", key: "connect" },
] as const;

/**
 * III — Admission: the five published criteria as a ruled list beside their intro, then the path
 * (apply, review, connect) as Roman-numeral steps on the raised band.
 */
export default function PartnerHowEasySection() {
    const { t } = useTranslation();

    return (
        <LandingSection
            ground="raised"
            id={PARTNER_PROGRAM_FRAGMENTS.howEasy}
            labelledBy="partner-how-easy-heading"
            containerClassName="flex flex-col gap-9 sm:gap-16"
        >
            <SectionHeading
                id="partner-how-easy-heading"
                align="center"
                title={<Trans i18nKey="partnerProgram.howEasy.title" />}
            />

            <div
                id={PARTNER_PROGRAM_FRAGMENTS.standards}
                className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[clamp(40px,6vw,96px)]"
            >
                <div className="flex flex-col gap-4 sm:gap-5">
                    <p className="font-mono text-kicker text-ink-muted uppercase">
                        {t("partnerProgram.howEasy.standards.kicker")}
                    </p>
                    <h3
                        id="partner-standards-heading"
                        className="font-serif text-title-md font-normal text-balance lg:text-title-lg"
                    >
                        {t("partnerProgram.howEasy.standards.title")}
                    </h3>
                    <p className="max-w-[440px] text-body text-ink-secondary">
                        {t("partnerProgram.howEasy.standards.intro")}
                    </p>
                </div>
                <ol aria-labelledby="partner-standards-heading" className="border-t border-ink">
                    {STANDARDS.map((standard, index) => (
                        <li
                            key={standard}
                            className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-4 border-b border-line py-5 sm:grid-cols-[36px_minmax(0,1fr)] sm:py-6"
                        >
                            <span
                                aria-hidden="true"
                                className="pt-1.5 font-mono text-eyebrow text-brass-ink"
                            >
                                {String(index + 1).padStart(2, "0")}
                            </span>
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <h4 className="font-serif text-question font-normal sm:text-title-sm">
                                    {t(`partnerProgram.howEasy.standards.items.${standard}.title`)}
                                </h4>
                                <p className="text-body text-ink-secondary">
                                    {t(
                                        `partnerProgram.howEasy.standards.items.${standard}.description`,
                                    )}
                                </p>
                            </div>
                        </li>
                    ))}
                </ol>
            </div>

            <div className="flex flex-col gap-3 sm:gap-5">
                <p
                    id="partner-path-label"
                    className="font-mono text-kicker text-ink-muted uppercase"
                >
                    {t("partnerProgram.howEasy.pathLabel")}
                </p>
                <ol
                    aria-labelledby="partner-path-label"
                    className="grid grid-cols-1 sm:gap-y-10 md:grid-cols-3"
                >
                    {STEPS.map((step) => (
                        <li
                            key={step.key}
                            className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-ink py-[22px] last:border-b md:flex md:flex-col md:gap-4 md:pt-7 md:pr-7 md:pb-0 md:last:border-b-0"
                        >
                            <span
                                aria-hidden="true"
                                className="row-span-2 font-serif text-stat text-oxblood md:text-display-rail"
                            >
                                {step.numeral}
                            </span>
                            <h3 className="font-serif text-question font-medium md:text-title-sm">
                                {t(`partnerProgram.howEasy.steps.${step.key}.title`)}
                            </h3>
                            <p className="text-body text-ink-secondary">
                                {t(`partnerProgram.howEasy.steps.${step.key}.description`)}
                            </p>
                        </li>
                    ))}
                </ol>
            </div>

            <div className="flex sm:justify-center">
                <a
                    href={`#${PARTNER_PROGRAM_FRAGMENTS.apply}`}
                    className={cn(
                        buttonVariants({ variant: "primary", size: "xl" }),
                        "w-full sm:w-auto",
                    )}
                >
                    {t("partnerProgram.howEasy.cta")}
                    <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
                </a>
            </div>
        </LandingSection>
    );
}
