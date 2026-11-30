import { Link } from "@tanstack/react-router";
import { ArrowRight, Copy, Info, Plus, Store } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import {
    type OwnListingSource,
    useOwnListingSources,
} from "@/features/partner/common/api/useOwnListingSources.ts";
import { OwnListingSourcesMore } from "@/features/partner/common/components/OwnListingSourcesMore.tsx";
import { PartnerPageHeader } from "@/features/partner/common/components/PartnerPageHeader.tsx";
import {
    PartnerListHeading,
    PartnerStatePanel,
} from "@/features/partner/common/components/PartnerStatePanel.tsx";
import { cn } from "@/lib/utils.ts";
import { ProviderDefaultLocationField } from "./ProviderDefaultLocationField.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";

/** At most two columns: each card carries its default-location field. */
const GRID_CLASS = "grid items-start gap-4 md:grid-cols-2";

export function PartnerListingSourcesSection() {
    const { t } = useTranslation();
    const { isAuthenticated, isResolved, user } = useResolvedAuth();
    const listingSources = useOwnListingSources(isAuthenticated);
    const { sources, isPending, isError, hasMore, retry } = listingSources;

    let content: ReactNode;
    if (!isResolved || (isAuthenticated && isPending)) {
        content = <ProviderCardsSkeleton />;
    } else if (isError && isAuthenticated) {
        content = (
            <PartnerStatePanel
                tone="error"
                titleKey="partnerListingSources.loadErrorHeading"
                description={t("partnerListingSources.loadError")}
            >
                <button
                    type="button"
                    className={buttonVariants({ variant: "secondary" })}
                    onClick={retry}
                >
                    {t("partnerDashboard.tryAgain")}
                </button>
            </PartnerStatePanel>
        );
    } else if (!isAuthenticated || (sources.length === 0 && !hasMore)) {
        content = (
            <PartnerStatePanel
                tone="empty"
                icon={Store}
                titleKey="partnerListingSources.emptyHeading"
                description={t("partnerListingSources.emptyDescription")}
            >
                <Link
                    to="/$lng/partners/applications"
                    params={true}
                    from="/$lng"
                    className={buttonVariants({ variant: "secondary" })}
                >
                    {t("partnerListingSources.viewApplications")}
                </Link>
            </PartnerStatePanel>
        );
    } else {
        content = (
            <>
                <section aria-labelledby="partner-providers-title" className="flex flex-col gap-5">
                    <PartnerListHeading
                        id="partner-providers-title"
                        title={t("partnerListingSources.withAccess")}
                        count={
                            hasMore
                                ? t("partnerListingSources.countIncomplete", {
                                      count: sources.length,
                                  })
                                : t("partnerListingSources.count", { count: sources.length })
                        }
                    />
                    <DefaultLocationNote />
                    <ul className={GRID_CLASS}>
                        {sources.map((source) => (
                            <ProviderCard
                                key={source.listingSourceId}
                                source={source}
                                viewerCacheKey={user?.userId}
                            />
                        ))}
                    </ul>
                    <OwnListingSourcesMore
                        listingSources={listingSources}
                        className="gap-3 border-t border-line pt-5"
                        textClassName="text-body-sm text-ink-secondary"
                        buttonClassName={buttonVariants({ variant: "secondary" })}
                    />
                </section>
                <p className="flex max-w-[680px] items-start gap-3 text-meta text-ink-muted">
                    <Info
                        aria-hidden="true"
                        className="mt-0.5 size-[15px] shrink-0"
                        strokeWidth={1.8}
                    />
                    {t("partnerListingSources.accessNote")}
                </p>
            </>
        );
    }

    return (
        <>
            <PartnerPageHeader
                titleKey="partnerListingSources.heading"
                lead={t("partnerListingSources.lead")}
                action={
                    <Link
                        to="/$lng/partners/applications"
                        params={true}
                        from="/$lng"
                        search={{ create: true }}
                        className={buttonVariants({ variant: "secondary" })}
                    >
                        <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
                        {t("partnerListingSources.applyForAnother")}
                    </Link>
                }
            />
            {content}
        </>
    );
}

/** How a default location works (board "Partner dashboard · Providers"). */
function DefaultLocationNote() {
    const { t } = useTranslation();
    return (
        <div className="grid gap-x-7 gap-y-4 rounded-panel bg-surface-sunken p-[18px] sm:grid-cols-2 sm:px-[22px] sm:py-5">
            {(["default", "business"] as const).map((key) => (
                <div key={key} className="flex flex-col gap-1.5">
                    <span className="font-mono text-[10px] tracking-[0.16em] text-ink-secondary uppercase">
                        {t(`partnerListingSources.defaultLocation.note.${key}Title`)}
                    </span>
                    <p className="text-meta leading-normal text-ink">
                        {t(`partnerListingSources.defaultLocation.note.${key}`)}
                    </p>
                </div>
            ))}
        </div>
    );
}

function ProviderCard({
    source,
    viewerCacheKey,
}: {
    readonly source: OwnListingSource;
    /** Absent until the signed-in viewer is known; the default-location field waits for it. */
    readonly viewerCacheKey?: string;
}) {
    const { t } = useTranslation();
    const copyId = async () => {
        try {
            await navigator.clipboard.writeText(source.listingSourceId);
        } catch {
            // No clipboard API (insecure context) or the write was refused.
            toast.error(t("partnerListingSources.idCopyError"));
            return;
        }
        toast.success(t("partnerListingSources.idCopied"));
    };

    return (
        <li className="flex min-w-0 flex-col gap-4 rounded-panel bg-surface-raised p-5 shadow-ring">
            <div className="flex min-w-0 items-center gap-3.5">
                <span
                    aria-hidden="true"
                    className="inline-flex size-12 shrink-0 items-center justify-center rounded-thumb bg-image-ground font-serif text-[22px] text-ink-secondary shadow-ring"
                >
                    {source.name.trim().charAt(0).toUpperCase()}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                    <h3 className="truncate font-serif text-[21px] leading-[1.2] font-normal">
                        {source.name}
                    </h3>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-ink-secondary uppercase">
                        <span aria-hidden="true" className="size-2 rounded-pill bg-ink" />
                        {t("partnerListingSources.access")}
                    </span>
                </div>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-sm bg-surface-sunken py-2.5 pr-1.5 pl-3">
                <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-mono text-[9px] tracking-[0.14em] text-ink-muted uppercase">
                        {t("partnerListingSources.providerId")}
                    </span>
                    <code className="truncate font-mono text-xs">{source.listingSourceId}</code>
                </span>
                <button
                    type="button"
                    className={buttonVariants({ variant: "icon", size: "sm" })}
                    aria-label={t("partnerListingSources.copyId", { name: source.name })}
                    onClick={() => void copyId()}
                >
                    <Copy aria-hidden="true" className="size-[15px]" strokeWidth={1.8} />
                </button>
            </div>
            {viewerCacheKey && (
                <ProviderDefaultLocationField source={source} viewerCacheKey={viewerCacheKey} />
            )}
            <Link
                to="/$lng/shops/$shopSlugId"
                params={(previous) => ({ ...previous, shopSlugId: source.listingSourceSlugId })}
                from="/$lng"
                className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "self-start")}
            >
                <span className="text-box-cap">{t("partnerListingSources.publicPage")}</span>
                <ArrowRight aria-hidden="true" className="size-[13px]" strokeWidth={1.8} />
            </Link>
        </li>
    );
}

function ProviderCardsSkeleton() {
    const { t } = useTranslation();
    return (
        <output aria-busy="true" className="block">
            <span className="sr-only">{t("partnerListingSources.loading")}</span>
            <ul className={GRID_CLASS}>
                {["provider-skeleton-1", "provider-skeleton-2"].map((id) => (
                    <li
                        key={id}
                        className="flex flex-col gap-4 rounded-panel bg-surface-raised p-5 shadow-ring"
                    >
                        <span className="flex items-center gap-3.5">
                            <span className="size-12 animate-pulse rounded-thumb bg-image-ground motion-reduce:animate-none" />
                            <span className="h-[18px] w-[55%] animate-pulse rounded-xs bg-surface-sunken motion-reduce:animate-none" />
                        </span>
                        <span className="h-13 animate-pulse rounded-sm bg-surface-sunken motion-reduce:animate-none" />
                        <span className="h-10 w-30 animate-pulse rounded-pill bg-surface-sunken motion-reduce:animate-none" />
                    </li>
                ))}
            </ul>
        </output>
    );
}
