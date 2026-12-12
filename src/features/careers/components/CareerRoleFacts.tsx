import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Mail } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { CopyTextButton } from "@/components/common/CopyTextButton.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { StatusMark } from "@/components/ui/status-mark.tsx";
import {
    CAREER_ROLE_FACTS,
    type CareerRole,
    formatRoleDay,
    plainRoleTitle,
} from "@/features/careers/lib/careerRole.ts";
import { cn } from "@/lib/utils.ts";

const FACT_LABEL_KEYS = {
    location: "careersPage.role.facts.location",
    hours: "careersPage.role.facts.hours",
    start: "careersPage.role.facts.start",
    compensation: "careersPage.role.facts.compensation",
    languages: "careersPage.role.facts.languages",
} as const satisfies Record<(typeof CAREER_ROLE_FACTS)[number], string>;

/** The mailto link of a role: the address with a subject naming the role, in the page language. */
export function careerApplyHref(role: CareerRole, subject: string): string {
    return `mailto:${role.applyEmail}?subject=${encodeURIComponent(subject)}`;
}

interface CareerRoleFactsProps {
    readonly role: CareerRole;
    readonly language: string;
}

/**
 * "At a glance": the role's facts, Apply by email with the address and Copy, and the job boards
 * that also carry it. A closed role keeps its facts and offers the open roles instead.
 */
export function CareerRoleFacts({ role, language }: CareerRoleFactsProps) {
    const { t } = useTranslation();
    const emailRef = useRef<HTMLSpanElement>(null);
    const open = role.status === "open";
    const deadline = formatRoleDay(role.validThrough, language, "long");

    const rows = [
        ...CAREER_ROLE_FACTS.flatMap((field) => {
            const value = role[field];
            return value ? [{ label: t(FACT_LABEL_KEYS[field]), value }] : [];
        }),
        { label: t("careersPage.role.facts.applyBy"), value: deadline },
        ...(role.contact
            ? [{ label: t("careersPage.role.facts.contact"), value: role.contact }]
            : []),
    ];

    return (
        <aside
            aria-labelledby="career-role-facts"
            className="flex flex-col gap-5 rounded-card bg-surface-raised p-5 shadow-ring sm:p-7"
        >
            <div className="flex items-center justify-between gap-3">
                <MonoLabel as="h2" id="career-role-facts" size="kicker" className="text-ink-muted">
                    {t("careersPage.role.facts.heading")}
                </MonoLabel>
                <StatusMark
                    tone={open ? "ink" : "hollow"}
                    size="sm"
                    label={open ? t("careersPage.role.open") : t("careersPage.role.closed")}
                    className={cn(
                        "rounded-sm bg-surface-sunken px-2 py-0.5 font-mono text-legend uppercase",
                        open ? "text-ink" : "text-ink-muted",
                    )}
                />
            </div>

            <dl className="border-b border-line-subtle">
                {rows.map((row) => (
                    <div
                        key={row.label}
                        className="grid grid-cols-[96px_minmax(0,1fr)] items-baseline gap-3 border-t border-line-subtle py-3"
                    >
                        <dt>
                            <MonoLabel size="label" className="text-ink-muted">
                                {row.label}
                            </MonoLabel>
                        </dt>
                        <dd className="text-body-sm text-ink">{row.value}</dd>
                    </div>
                ))}
            </dl>

            {open ? (
                <div className="flex flex-col gap-3">
                    <a
                        href={careerApplyHref(
                            role,
                            t("careersPage.role.applySubject", {
                                title: plainRoleTitle(role.title),
                            }),
                        )}
                        className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}
                    >
                        <Mail aria-hidden="true" className="size-4" strokeWidth={1.8} />
                        {t("careersPage.role.apply")}
                    </a>
                    <div className="flex items-center justify-between gap-2 pl-1">
                        <span
                            ref={emailRef}
                            className="min-w-0 text-meta [overflow-wrap:anywhere] text-ink-secondary"
                        >
                            {role.applyEmail}
                        </span>
                        <CopyTextButton
                            text={role.applyEmail}
                            targetRef={emailRef}
                            label={t("careersPage.copyLabel")}
                            copiedLabel={t("careersPage.copiedLabel")}
                            className="flex-none"
                        />
                    </div>
                    <p className="pl-1 text-meta text-ink-muted">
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
            ) : (
                <div className="flex flex-col gap-3">
                    <p className="text-body-sm text-ink-secondary">
                        {t("careersPage.role.closedText", { date: deadline })}
                    </p>
                    <Link
                        to="/$lng/careers"
                        params={{ lng: language }}
                        className={cn(buttonVariants({ variant: "secondary" }), "w-full")}
                    >
                        {t("careersPage.role.allRoles")}
                    </Link>
                </div>
            )}

            {role.postedOn.length > 0 && (
                <div className="flex flex-col gap-1 border-t border-line-subtle pt-4">
                    <MonoLabel as="p" size="label" className="text-ink-muted">
                        {t("careersPage.role.postedOn")}
                    </MonoLabel>
                    <ul className="flex flex-wrap gap-x-4">
                        {role.postedOn.map((board) => (
                            <li key={board.url}>
                                <a
                                    href={board.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={cn(
                                        "inline-flex min-h-11 items-center gap-1.5 text-body-sm text-ink-secondary underline-offset-4 hover:underline",
                                        "focus-ring",
                                    )}
                                >
                                    {board.label}
                                    <ArrowUpRight
                                        aria-hidden="true"
                                        className="size-3"
                                        strokeWidth={1.8}
                                    />
                                    <span className="sr-only">
                                        {t("careersPage.role.opensInNewTab")}
                                    </span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </aside>
    );
}
