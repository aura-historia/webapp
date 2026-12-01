import type { LucideIcon } from "lucide-react";
import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Trans } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { StatePanel } from "@/components/common/StatePanel.tsx";

/** An empty or error state in a hairline panel (board "Partner dashboard · States"). */
export function PartnerStatePanel({
    tone,
    icon: Icon = TriangleAlert,
    titleKey,
    description,
    children,
}: {
    readonly tone: "empty" | "error";
    readonly icon?: LucideIcon;
    readonly titleKey: string;
    readonly description: string;
    readonly children?: ReactNode;
}) {
    return (
        <div className="rounded-panel shadow-ring">
            <StatePanel
                tone={tone}
                icon={Icon}
                title={<Trans i18nKey={titleKey} components={HEADLINE_COMPONENTS} />}
                description={description}
            >
                {children}
            </StatePanel>
        </div>
    );
}

/** A mono-labelled list section heading with its count on the right. */
export function PartnerListHeading({
    id,
    title,
    count,
}: {
    readonly id: string;
    readonly title: string;
    readonly count: string;
}) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <h2 id={id} className="font-serif text-2xl leading-[1.12] font-normal sm:text-[30px]">
                {title}
            </h2>
            <span className="font-mono text-label text-ink-muted uppercase">{count}</span>
        </div>
    );
}
