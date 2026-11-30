import type { ReactNode } from "react";
import { Trans } from "react-i18next";
import { PageHeader } from "@/components/common/PageHeader.tsx";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";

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
    return (
        <PageHeader
            ruled
            title={<Trans i18nKey={titleKey} components={HEADLINE_COMPONENTS} />}
            lead={lead}
            action={action}
        />
    );
}
