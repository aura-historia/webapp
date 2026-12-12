import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { MonoLabel } from "@/components/ui/mono-label.tsx";
import {
    type CareerRole,
    formatRoleDay,
    plainRoleTitle,
} from "@/features/careers/lib/careerRole.ts";
import { cn } from "@/lib/utils.ts";

interface CareerRoleRowProps {
    readonly role: CareerRole;
    readonly language: string;
}

/**
 * One open role on the careers index: a ruled row that is a single link to the role page. Hover
 * underlines the title and fills the arrow.
 */
export function CareerRoleRow({ role, language }: CareerRoleRowProps) {
    const { t } = useTranslation();
    const titleId = `career-role-${role.slug}`;

    return (
        <li className="border-t border-ink last:border-b last:border-b-line">
            <Link
                to="/$lng/careers/$roleSlug"
                params={{ lng: language, roleSlug: role.slug }}
                aria-labelledby={titleId}
                className={cn(
                    "group grid gap-5 rounded-xs pt-6 pb-7 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-12 sm:pt-7 sm:pb-8",
                    "focus-ring",
                )}
            >
                <div className="flex min-w-0 flex-col gap-3">
                    <MonoLabel size="label" className="text-brass-ink">
                        {role.kicker}
                    </MonoLabel>
                    <h3
                        id={titleId}
                        className="font-serif text-title-md font-normal text-balance decoration-1 underline-offset-[5px] group-hover:underline sm:text-title-lg"
                    >
                        {plainRoleTitle(role.title)}
                    </h3>
                    <p className="max-w-[620px] text-body text-pretty text-ink-secondary">
                        {role.summary}
                    </p>
                    {role.tags.length > 0 && (
                        <ul
                            aria-label={t("careersPage.roles.tagsLabel")}
                            className="flex flex-wrap gap-2 pt-1"
                        >
                            {role.tags.map((tag) => (
                                <li
                                    key={tag}
                                    className="rounded-sm bg-surface-sunken px-2.5 py-1 text-meta text-ink"
                                >
                                    {tag}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <MonoLabel size="label" className="whitespace-nowrap text-ink-muted">
                        {t("careersPage.roles.applyBy", {
                            date: formatRoleDay(role.validThrough, language, "medium"),
                        })}
                    </MonoLabel>
                    <span
                        aria-hidden="true"
                        className="inline-flex size-12 flex-none items-center justify-center rounded-pill text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] transition-colors group-hover:bg-ink group-hover:text-surface group-hover:shadow-none motion-reduce:transition-none"
                    >
                        <ArrowRight className="size-[18px]" strokeWidth={1.8} />
                    </span>
                </div>
            </Link>
        </li>
    );
}
