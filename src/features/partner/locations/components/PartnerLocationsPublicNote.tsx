import { Globe, Lock } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils.ts";

const PUBLIC_ITEMS = ["point", "region", "search"] as const;
const PRIVATE_ITEMS = ["address", "evidence", "managers"] as const;

/**
 * What becomes public while a location is active and what stays with authorized people, before
 * anything is added (board "Partner dashboard · Locations"). It names only fields the public
 * location endpoints return or leave out in every supported backend version.
 */
export function PartnerLocationsPublicNote() {
    const { t } = useTranslation();
    return (
        <div className="grid gap-x-7 gap-y-5 rounded-panel bg-surface-sunken p-[18px] md:grid-cols-2 md:px-6 md:py-[22px]">
            <NoteList
                icon={Globe}
                title={t("partnerLocations.public.title")}
                items={PUBLIC_ITEMS.map((item) => t(`partnerLocations.public.${item}`))}
                filled
            />
            <NoteList
                icon={Lock}
                title={t("partnerLocations.private.title")}
                items={PRIVATE_ITEMS.map((item) => t(`partnerLocations.private.${item}`))}
                filled={false}
            />
            <p className="border-t border-line pt-3.5 text-meta text-ink-secondary md:col-span-2">
                {t("partnerLocations.public.note")} {t("partyLocations.hints.roles")}
            </p>
        </div>
    );
}

function NoteList({
    icon: Icon,
    title,
    items,
    filled,
}: {
    readonly icon: LucideIcon;
    readonly title: string;
    readonly items: readonly string[];
    readonly filled: boolean;
}) {
    return (
        <div className="flex flex-col gap-2.5">
            <h3 className="inline-flex items-center gap-2 font-mono text-[10px] font-normal tracking-[0.16em] text-ink-secondary uppercase">
                <Icon aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                {title}
            </h3>
            <ul className="flex flex-col gap-1.5 text-sm leading-normal">
                {items.map((item) => (
                    <li key={item} className="flex gap-2.5">
                        <span
                            aria-hidden="true"
                            className={cn(
                                "mt-[7px] size-1.5 shrink-0 rounded-pill",
                                filled ? "bg-ink" : "shadow-[inset_0_0_0_1.5px_var(--ink-muted)]",
                            )}
                        />
                        {item}
                    </li>
                ))}
            </ul>
        </div>
    );
}
