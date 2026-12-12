import { Trans, useTranslation } from "react-i18next";

import { EmailCopyField } from "@/components/common/EmailCopyField.tsx";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { PRESS_SECTION_IDS } from "@/features/press/config/pressPage.data.ts";
import { CHAPTER_INTRO_CLASS, CHAPTER_SPLIT_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn } from "@/lib/utils.ts";
import { CONTACT_EMAIL } from "@/lib/contact.ts";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";

const CONTACT_ROWS = ["person", "basedIn"] as const;

/** Ink closing band: one address for every press enquiry, with Copy, and who answers it. */
export function PressContactSection() {
    const { t } = useTranslation();

    return (
        <section
            aria-labelledby="press-contact-heading"
            data-theme="dark"
            className="bg-surface px-(--page-gutter) pt-16 pb-[72px] text-ink sm:py-[clamp(64px,8vw,112px)]"
        >
            <div
                id={PRESS_SECTION_IDS.contact}
                className={cn(CHAPTER_SPLIT_CLASS, "mx-auto w-full max-w-content gap-8")}
            >
                <div className="flex flex-col gap-4 sm:gap-5">
                    <p className="font-mono text-kicker text-brass-light uppercase sm:text-eyebrow">
                        {t("pressPage.contact.eyebrow")}
                    </p>
                    <h2
                        id="press-contact-heading"
                        className="font-serif text-display-section font-normal text-balance [&_em]:text-brass-light [&_em]:italic"
                    >
                        <Trans i18nKey="pressPage.contact.title" components={HEADLINE_COMPONENTS} />
                    </h2>
                    <p className={CHAPTER_INTRO_CLASS}>{t("pressPage.contact.description")}</p>
                </div>
                <div className="flex flex-col gap-4">
                    <EmailCopyField
                        email={CONTACT_EMAIL}
                        copyLabel={t("pressPage.contact.copyLabel")}
                        copiedLabel={t("pressPage.contact.copiedLabel")}
                    />
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-body-sm">
                        {CONTACT_ROWS.map((row) => (
                            <div key={row} className="contents">
                                <dt
                                    className={cn(
                                        monoLabelVariants({
                                            size: "label",
                                            className: "text-ink-muted",
                                        }),
                                        "pt-0.5",
                                    )}
                                >
                                    {t(`pressPage.contact.${row}.label`)}
                                </dt>
                                <dd>{t(`pressPage.contact.${row}.value`)}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>
        </section>
    );
}
