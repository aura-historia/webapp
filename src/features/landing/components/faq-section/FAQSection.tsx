import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { LandingSection } from "@/components/common/LandingSection.tsx";
import { SectionHeading } from "@/components/common/SectionHeading.tsx";
import { FAQ_DATA } from "@/features/landing/components/faq-section/FAQSection.data.ts";
import { LANDING_PAGE_FRAGMENTS } from "@/features/landing/config/landingPageFragments.ts";
import { useHiddenUntilFound } from "@/hooks/common/useHiddenUntilFound.ts";
import { buttonVariants } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";
import { CONTACT_EMAIL } from "@/lib/contact.ts";

export function FaqItem({
    question,
    answer,
    link,
    isOpen,
    onToggle,
}: {
    readonly question: string;
    readonly answer: string;
    /** A link under the answer, to the page that tells more. */
    readonly link?: ReactNode;
    readonly isOpen: boolean;
    readonly onToggle: () => void;
}) {
    const answerId = useId();
    // A collapsed answer stays reachable by find-in-page, which opens it.
    const answerRef = useHiddenUntilFound<HTMLParagraphElement>({
        collapsed: !isOpen,
        onFound: () => {
            if (!isOpen) onToggle();
        },
    });

    return (
        <div
            className={cn(
                "border-b border-line",
                isOpen ? "pt-3.5 pb-5 sm:py-6" : "py-2 sm:py-[22px]",
            )}
        >
            <h3 className="font-normal">
                <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={answerId}
                    onClick={onToggle}
                    className={cn(
                        "flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 text-left font-serif text-object-title text-ink sm:min-h-11 sm:text-question",
                        "focus-ring",
                    )}
                >
                    {question}
                    <span
                        aria-hidden="true"
                        className="shrink-0 font-sans text-question font-light"
                    >
                        {isOpen ? "−" : "+"}
                    </span>
                </button>
            </h3>
            <p
                ref={answerRef}
                id={answerId}
                hidden={!isOpen}
                className={cn(
                    "max-w-[620px] text-body text-ink-secondary",
                    isOpen && "mt-2.5 sm:mt-3.5",
                )}
            >
                {answer}
                {link && <span className="mt-3 block">{link}</span>}
            </p>
        </div>
    );
}

/** The link under the answers for dealers and auction houses. */
function PartnerProgramLink() {
    const { t } = useTranslation();

    return (
        <Link
            to="/$lng/partner-program"
            params={true}
            from="/$lng"
            className={buttonVariants({ variant: "link", size: "md" })}
        >
            {t("landingPage.faq.partnerProgramLink")}
            <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        </Link>
    );
}

/** VIII — Questions: serif questions between hairlines, one answer open at a time. */
export default function FAQSection() {
    const { t } = useTranslation();
    const [openIndex, setOpenIndex] = useState(0);

    return (
        <LandingSection
            ground="surface"
            id={LANDING_PAGE_FRAGMENTS.faq}
            labelledBy="faq-heading"
            containerClassName="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-[clamp(40px,6vw,96px)]"
        >
            <SectionHeading
                id="faq-heading"
                title={<Trans i18nKey="landingPage.faq.title" />}
                intro={
                    <Trans
                        i18nKey="landingPage.faq.contact"
                        values={{ email: CONTACT_EMAIL }}
                        components={{
                            mail: (
                                // biome-ignore lint/a11y/useAnchorContent: Trans fills in the address.
                                <a
                                    href={`mailto:${CONTACT_EMAIL}`}
                                    className="text-oxblood underline underline-offset-3"
                                />
                            ),
                        }}
                    />
                }
            />
            <div className="border-t border-line">
                {FAQ_DATA.map((item, index) => (
                    <FaqItem
                        key={item.questionKey}
                        question={t(item.questionKey)}
                        answer={t(item.answerKey)}
                        link={item.linksPartnerProgram && <PartnerProgramLink />}
                        isOpen={openIndex === index}
                        onToggle={() => setOpenIndex((current) => (current === index ? -1 : index))}
                    />
                ))}
            </div>
        </LandingSection>
    );
}
