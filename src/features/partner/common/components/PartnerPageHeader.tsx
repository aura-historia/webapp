import type { ReactNode } from "react";
import { Trans } from "react-i18next";
import { PageHeader } from "@/components/common/PageHeader.tsx";

/** A dashboard page's header: serif title with an italic close, a lead and the page's main action. */
export function PartnerPageHeader({
    titleKey,
    lead,
    action,
}: {
    readonly titleKey: string;
    readonly lead: string;
    readonly action?: ReactNode;
}) {
    return <PageHeader ruled title={<Trans i18nKey={titleKey} />} lead={lead} action={action} />;
}
