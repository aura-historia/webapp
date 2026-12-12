import { Link } from "@tanstack/react-router";
import { BriefcaseBusiness } from "lucide-react";
import { useRef } from "react";
import { Trans, useTranslation } from "react-i18next";

import { CopyTextButton } from "@/components/common/CopyTextButton.tsx";
import { LandingSection } from "@/components/common/LandingSection.tsx";
import { HEADLINE_COMPONENTS, SectionHeading } from "@/components/common/SectionHeading.tsx";
import { StatePanel } from "@/components/common/StatePanel.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { StatusMark } from "@/components/ui/status-mark.tsx";
import { CareerRoleRow } from "@/features/careers/components/CareerRoleRow.tsx";
import { listOpenCareerRoles } from "@/features/careers/content/careerRoles.ts";
import { CONTACT_EMAIL } from "@/lib/contact.ts";
import { cn } from "@/lib/utils.ts";

/** The heading beside its intro from 1080px, as on the press page. */
const SPLIT_CLASS =
    "grid gap-4 sm:gap-6 min-[1080px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] min-[1080px]:items-end min-[1080px]:gap-[clamp(40px,6vw,96px)]";

const TEXT_LINK_CLASS = cn(
    "inline-flex min-h-11 items-center text-body-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-current",
    "focus-ring",
);

const TEAM_FACTS = [
    {
        figure: "2026",
        label: "careersPage.team.founded.label",
        text: "careersPage.team.founded.text",
    },
    { figure: "4", label: "careersPage.team.people.label", text: "careersPage.team.people.text" },
    {
        figure: "5",
        label: "careersPage.team.languages.label",
        text: "careersPage.team.languages.text",
    },
] as const;

export const CAREERS_WRITE_SECTION_ID = "write";

interface CareersPageProps {
    readonly language: string;
}

/** `/{lang}/careers`: the open roles, the team they would join and a way to write without one. */
export function CareersPage({ language }: CareersPageProps) {
    const { t } = useTranslation();
    const roles = listOpenCareerRoles(language);
    const emailRef = useRef<HTMLAnchorElement>(null);

    return (
        <div className="bg-surface">
            <section
                aria-labelledby="careers-title"
                data-theme="dark"
                className="bg-surface px-(--page-gutter) pt-14 pb-10 text-ink sm:pt-[clamp(72px,9vw,128px)] sm:pb-[clamp(40px,4vw,56px)]"
            >
                <div className="mx-auto flex w-full max-w-content flex-col gap-5 sm:gap-7">
                    <MonoLabel as="p" size="eyebrow" className="text-brass-light">
                        {t("careersPage.hero.eyebrow")}
                    </MonoLabel>
                    <h1
                        id="careers-title"
                        className="max-w-[980px] font-serif text-display-hero font-normal text-balance [&_em]:text-brass-light [&_em]:italic"
                    >
                        <Trans i18nKey="careersPage.hero.title" components={HEADLINE_COMPONENTS} />
                    </h1>
                    <p className="max-w-[720px] text-body text-pretty text-ink-secondary sm:text-lead">
                        {t("careersPage.hero.subtitle")}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-4 sm:mt-[clamp(8px,1.4vw,20px)]">
                        <StatusMark
                            tone={roles.length > 0 ? "brassFill" : "hollow"}
                            size="sm"
                            label={
                                roles.length > 0
                                    ? t("careersPage.hero.openRoles", { count: roles.length })
                                    : t("careersPage.hero.noOpenRoles")
                            }
                            className="font-mono text-label whitespace-normal text-ink uppercase"
                        />
                        <MonoLabel size="label" className="text-ink-muted">
                            {t("careersPage.hero.location")}
                        </MonoLabel>
                        <MonoLabel size="label" className="text-ink-muted">
                            {t("careersPage.hero.languages")}
                        </MonoLabel>
                    </div>
                </div>
            </section>

            <LandingSection ground="surface" id="roles" labelledBy="careers-roles-heading">
                <div className="flex flex-col gap-9 sm:gap-14">
                    <div className={SPLIT_CLASS}>
                        <SectionHeading
                            id="careers-roles-heading"
                            eyebrow={t("careersPage.roles.eyebrow")}
                            title={
                                <Trans
                                    i18nKey="careersPage.roles.title"
                                    components={HEADLINE_COMPONENTS}
                                />
                            }
                        />
                        <p className="max-w-[540px] text-body text-pretty text-ink-secondary sm:text-body-lg">
                            {t("careersPage.roles.description")}
                        </p>
                    </div>
                    {roles.length > 0 ? (
                        <ul>
                            {roles.map((role) => (
                                <CareerRoleRow key={role.slug} role={role} language={language} />
                            ))}
                        </ul>
                    ) : (
                        <StatePanel
                            icon={BriefcaseBusiness}
                            headingLevel={3}
                            title={
                                <Trans
                                    i18nKey="careersPage.roles.empty.title"
                                    components={HEADLINE_COMPONENTS}
                                />
                            }
                            description={t("careersPage.roles.empty.description")}
                            className="rounded-card bg-surface-raised shadow-ring"
                        >
                            <a
                                href={`#${CAREERS_WRITE_SECTION_ID}`}
                                className={buttonVariants({ variant: "secondary" })}
                            >
                                {t("careersPage.roles.empty.action")}
                            </a>
                        </StatePanel>
                    )}
                </div>
            </LandingSection>

            <LandingSection ground="raised" id="team" labelledBy="careers-team-heading">
                <div className="flex flex-col gap-9 sm:gap-14">
                    <div className={SPLIT_CLASS}>
                        <SectionHeading
                            id="careers-team-heading"
                            eyebrow={t("careersPage.team.eyebrow")}
                            title={
                                <Trans
                                    i18nKey="careersPage.team.title"
                                    components={HEADLINE_COMPONENTS}
                                />
                            }
                        />
                        <div className="flex flex-col items-start gap-4">
                            <p className="max-w-[540px] text-body text-pretty text-ink-secondary sm:text-body-lg">
                                {t("careersPage.team.description")}
                            </p>
                            <Link
                                to="/$lng/about-us"
                                params={{ lng: language }}
                                className={TEXT_LINK_CLASS}
                            >
                                {t("careersPage.team.aboutLink")}
                            </Link>
                        </div>
                    </div>
                    <dl className="grid gap-x-9 sm:grid-cols-3">
                        {TEAM_FACTS.map((fact) => (
                            <div
                                key={fact.label}
                                className="flex flex-col gap-3 border-t border-ink pt-5 pb-7"
                            >
                                <dt className="order-1">
                                    <MonoLabel size="label" className="text-ink-muted">
                                        {t(fact.label)}
                                    </MonoLabel>
                                </dt>
                                <dd className="order-0 font-serif text-stat sm:text-display-figure">
                                    {fact.figure}
                                </dd>
                                <dd className="order-2 max-w-[360px] text-body text-ink-secondary">
                                    {t(fact.text)}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </LandingSection>

            <section
                aria-labelledby="careers-write-heading"
                data-theme="dark"
                className="bg-surface px-(--page-gutter) pt-16 pb-[72px] text-ink sm:py-[clamp(64px,8vw,112px)]"
            >
                <div
                    id={CAREERS_WRITE_SECTION_ID}
                    className={cn(SPLIT_CLASS, "mx-auto w-full max-w-content gap-8")}
                >
                    <SectionHeading
                        id="careers-write-heading"
                        onInk
                        eyebrowClassName="text-brass-light"
                        eyebrow={t("careersPage.write.eyebrow")}
                        title={
                            <Trans
                                i18nKey="careersPage.write.title"
                                components={HEADLINE_COMPONENTS}
                            />
                        }
                        intro={t("careersPage.write.description")}
                    />
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-3 rounded-panel bg-surface-raised py-2.5 pr-2.5 pl-5 shadow-ring">
                            <a
                                ref={emailRef}
                                href={`mailto:${CONTACT_EMAIL}`}
                                className={cn(
                                    "inline-flex min-h-11 min-w-0 flex-1 items-center font-serif text-object-title [overflow-wrap:anywhere] underline-offset-4 hover:underline sm:text-title-md",
                                    "focus-ring",
                                )}
                            >
                                {CONTACT_EMAIL}
                            </a>
                            <CopyTextButton
                                text={CONTACT_EMAIL}
                                targetRef={emailRef}
                                label={t("careersPage.copyLabel")}
                                copiedLabel={t("careersPage.copiedLabel")}
                            />
                        </div>
                        <p className="text-body-sm text-ink-muted">
                            {t("careersPage.privacyLead")}{" "}
                            <Link
                                to="/$lng/privacy"
                                params={{ lng: language }}
                                hash="section-9"
                                className={cn(
                                    "text-ink-secondary underline decoration-line-strong underline-offset-3 hover:decoration-current",
                                    "focus-ring",
                                )}
                            >
                                {t("careersPage.privacyLink")}
                            </Link>
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}
