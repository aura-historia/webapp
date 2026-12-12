import { Link } from "@tanstack/react-router";
import { ArrowLeft, CircleAlert, Mail } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Markdown from "react-markdown";

import { PROSE_MARKDOWN_COMPONENTS } from "@/components/common/ProseMarkdown.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { StatusMark } from "@/components/ui/status-mark.tsx";
import {
    CareerRoleFacts,
    careerApplyHref,
} from "@/features/careers/components/CareerRoleFacts.tsx";
import {
    type CareerRole,
    formatRoleDay,
    plainRoleTitle,
} from "@/features/careers/lib/careerRole.ts";
import { PAGE_COLUMN_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn } from "@/lib/utils.ts";

/** Only the italic close of a role title is Markdown; everything else is plain text. */
const TITLE_COMPONENTS = {
    p: ({ children }: { readonly children?: ReactNode }) => <>{children}</>,
};

interface CareerRolePageProps {
    readonly role: CareerRole;
    readonly language: string;
}

/**
 * `/{lang}/careers/{slug}`: one role, its Markdown description in the legal prose measure and the
 * facts card, sticky beside it from 1024px and above it on smaller screens.
 */
export function CareerRolePage({ role, language }: CareerRolePageProps) {
    const { t } = useTranslation();
    const open = role.status === "open";
    const deadline = formatRoleDay(role.validThrough, language, "medium");

    return (
        <div className={cn(PAGE_COLUMN_CLASS, "pt-5 pb-24 sm:pt-10 sm:pb-36")}>
            <Link
                to="/$lng/careers"
                params={{ lng: language }}
                className={cn(
                    "mb-2 inline-flex min-h-11 items-center gap-2 rounded-xs font-mono text-label text-ink-muted uppercase transition-colors hover:text-ink",
                    "focus-ring",
                )}
            >
                <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                {t("careersPage.role.back")}
            </Link>

            <header className="mb-6 flex flex-col gap-4 border-b border-line-subtle pb-6 sm:pb-9 lg:mb-14">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <MonoLabel as="p" size="eyebrow" className="text-brass-ink">
                        {t("careersPage.role.eyebrow", { kicker: role.kicker })}
                    </MonoLabel>
                    {!open && (
                        <StatusMark
                            tone="hollow"
                            size="sm"
                            label={t("careersPage.role.closed")}
                            className="rounded-sm bg-surface-sunken px-2 py-0.5 font-mono text-legend text-ink-muted uppercase"
                        />
                    )}
                </div>
                <h1 className="font-serif text-display-section font-normal text-balance text-ink [&_em]:italic">
                    <Markdown
                        allowedElements={["p", "em"]}
                        unwrapDisallowed
                        components={TITLE_COMPONENTS}
                    >
                        {role.title}
                    </Markdown>
                </h1>
                <p className="max-w-[760px] text-lead text-pretty text-ink-secondary">
                    {role.summary}
                </p>
                <MonoLabel as="p" size="label" className="text-ink-muted">
                    {t("careersPage.role.dates", {
                        posted: formatRoleDay(role.datePosted, language, "medium"),
                        deadline,
                    })}
                </MonoLabel>
            </header>

            <div className="flex flex-col gap-9 lg:grid lg:grid-cols-[minmax(0,720px)_360px] lg:items-start lg:justify-between lg:gap-16">
                <div className="lg:sticky lg:top-[88px] lg:order-1">
                    <CareerRoleFacts role={role} language={language} />
                </div>

                <div className="flex min-w-0 flex-col gap-7">
                    {!open && (
                        <InlineAlert
                            tone="neutral"
                            ground="raised"
                            icon={CircleAlert}
                            title={t("careersPage.role.closedNote.title")}
                            description={t("careersPage.role.closedNote.description")}
                        >
                            <Link
                                to="/$lng/careers"
                                params={{ lng: language }}
                                className={cn(
                                    "self-start text-ink underline decoration-line-strong underline-offset-3 hover:decoration-current",
                                    "focus-ring",
                                )}
                            >
                                {t("careersPage.role.allRoles")}
                            </Link>
                        </InlineAlert>
                    )}

                    <article className="flex max-w-[720px] min-w-0 flex-col gap-4 font-sans text-body text-ink-secondary [&>hr]:my-4 sm:[&>hr]:my-5">
                        <Markdown components={PROSE_MARKDOWN_COMPONENTS}>{role.body}</Markdown>
                    </article>

                    {open && (
                        <div className="flex max-w-[720px] flex-wrap items-center justify-between gap-4 border-t border-ink pt-6">
                            <MonoLabel as="p" size="label" className="text-ink-muted">
                                {t("careersPage.roles.applyBy", { date: deadline })}
                            </MonoLabel>
                            <a
                                href={careerApplyHref(
                                    role,
                                    t("careersPage.role.applySubject", {
                                        title: plainRoleTitle(role.title),
                                    }),
                                )}
                                className={buttonVariants({ variant: "primary", size: "lg" })}
                            >
                                <Mail aria-hidden="true" className="size-4" strokeWidth={1.8} />
                                {t("careersPage.role.apply")}
                            </a>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
