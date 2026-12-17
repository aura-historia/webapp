import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { toast } from "sonner";
import type { ReferralConfigurationData } from "@/client";
import type {
    AdminListingSourceDetail,
    AdminListingSourceSummary,
} from "@/data/internal/listing-source/AdminListingSource.ts";
import { type AdminFact, AdminFacts } from "@/features/admin/common/components/AdminFacts.tsx";
import { AdminInlineConfirm } from "@/features/admin/common/components/AdminInlineConfirm.tsx";
import { AdminRecordDialog } from "@/features/admin/common/components/AdminRecordDialog.tsx";
import { useRetainedDialogValue } from "@/hooks/common/useRetainedDialogValue.ts";
import { cn } from "@/lib/utils.ts";
import {
    useAdminListingSource,
    useDeleteAdminListingSource,
} from "../api/useAdminListingSources.ts";
import { formatAdminDateTime } from "@/features/admin/common/lib/adminDates.ts";
import {
    AdminListingSourceLifecycleAction,
    AdminListingSourceLifecycleSection,
} from "./AdminListingSourceLifecycle.tsx";
import { AdminSourceLocationDefaultSection } from "./AdminSourceLocationDefaultSection.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";

const LINK_CLASS = cn(
    "font-medium text-ink underline decoration-line-strong underline-offset-3 hover:decoration-current",
    "focus-ring",
);

/**
 * A listing source's record dialog (boards "Admin · Listing source" and "Admin · Listing sources &
 * product listings — removals"): type, name and operator, the facts, its withdrawal, delete,
 * withdraw or reinstate and edit, then its default location.
 */
export function AdminListingSourceDetailDialog({
    listingSourceId: requestedListingSourceId,
    summary: requestedSummary,
    open,
    onOpenChange,
    onEdit,
}: {
    readonly listingSourceId?: string;
    readonly summary?: AdminListingSourceSummary;
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly onEdit: (
        source: AdminListingSourceDetail,
        referralConfiguration?: ReferralConfigurationData | null,
    ) => void;
}) {
    const { t, i18n } = useTranslation();
    const [listingSourceId, releaseListingSourceId] = useRetainedDialogValue(
        requestedListingSourceId,
        open,
    );
    const [summary, releaseSummary] = useRetainedDialogValue(requestedSummary, open);
    const detailQuery = useAdminListingSource(listingSourceId, open);
    const deleteSource = useDeleteAdminListingSource();
    const [confirmDelete, setConfirmDelete] = useState(false);
    const deleteTriggerRef = useRef<HTMLButtonElement>(null);
    const source = detailQuery.data;
    // A summary older than the detail predates a mutation, so its referral data is unknown.
    const referralConfiguration =
        source && summary && summary.updated.getTime() >= source.updated.getTime()
            ? (summary.referralConfiguration ?? null)
            : undefined;

    const close = (nextOpen: boolean) => {
        if (!nextOpen) {
            setConfirmDelete(false);
            deleteSource.reset();
        }
        onOpenChange(nextOpen);
    };

    let body: ReactNode;
    if (detailQuery.error) {
        body = (
            <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3.5 rounded-md bg-surface p-4 shadow-ring"
            >
                <span className="flex gap-2.5 text-body-sm text-oxblood">
                    <TriangleAlert
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0"
                        strokeWidth={2}
                    />
                    {detailQuery.error.message}
                </span>
                <Button onClick={() => void detailQuery.refetch()} variant="secondary" size="sm">
                    <span className="text-box-cap">{t("adminCommon.retry")}</span>
                </Button>
            </div>
        );
    } else if (!source) {
        body = (
            <div aria-busy="true" className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                    {[0, 1, 2, 3].map((index) => (
                        <Skeleton key={index} className="h-10 rounded-sm" />
                    ))}
                </div>
                <output className="block text-meta text-ink-secondary">
                    {t("adminListingSources.loadingDetail")}
                </output>
            </div>
        );
    } else {
        body = (
            <>
                <AdminFacts
                    facts={listingSourceFacts(source, referralConfiguration, t, i18n.language)}
                />
                <AdminListingSourceLifecycleSection source={source} />
                {confirmDelete ? (
                    <AdminInlineConfirm
                        message={t("adminListingSources.detail.confirmDelete")}
                        confirmLabel={t("adminListingSources.actions.delete")}
                        pending={deleteSource.isPending}
                        error={deleteSource.error?.message}
                        onCancel={() => {
                            setConfirmDelete(false);
                            deleteSource.reset();
                            requestAnimationFrame(() => deleteTriggerRef.current?.focus());
                        }}
                        onConfirm={() =>
                            deleteSource.mutate(source.listingSourceId, {
                                onSuccess: () => {
                                    toast.success(t("adminListingSources.success.deleted"));
                                    close(false);
                                },
                            })
                        }
                    />
                ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <Button
                            ref={deleteTriggerRef}
                            onClick={() => {
                                deleteSource.reset();
                                setConfirmDelete(true);
                            }}
                            variant="dangerOutline"
                        >
                            {t("adminListingSources.actions.delete")}
                        </Button>
                        <div className="flex flex-wrap gap-2.5">
                            <AdminListingSourceLifecycleAction source={source} />
                            <Button
                                onClick={() => onEdit(source, referralConfiguration)}
                                variant="primary"
                            >
                                {t("adminListingSources.actions.edit")}
                            </Button>
                        </div>
                    </div>
                )}
                <AdminSourceLocationDefaultSection source={source} />
            </>
        );
    }

    return (
        <AdminRecordDialog
            open={open}
            onOpenChange={close}
            width="lg"
            eyebrow={
                source
                    ? t("adminListingSources.detail.eyebrow", {
                          type: t(`listingSourceTypes.${source.listingSourceType}`),
                      })
                    : t("adminListingSources.detail.eyebrowBare")
            }
            title={
                source ? (
                    source.name
                ) : (
                    <>
                        <span className="sr-only">{t("adminListingSources.loadingDetail")}</span>
                        <Skeleton className="h-8 w-3/5 rounded-sm" />
                    </>
                )
            }
            subtitle={
                source ? (
                    <Trans
                        i18nKey="adminListingSources.detail.operatedBy"
                        values={{ name: source.operator.name }}
                        components={{
                            party: (
                                <Link
                                    to="/$lng/admin/parties/$partyId"
                                    from="/$lng"
                                    params={(previous) => ({
                                        ...previous,
                                        partyId: source.operator.partyId,
                                    })}
                                    className={LINK_CLASS}
                                />
                            ),
                        }}
                    />
                ) : undefined
            }
            onCloseAutoFocus={() => {
                releaseListingSourceId();
                releaseSummary();
            }}
        >
            {body}
        </AdminRecordDialog>
    );
}

/** The referral fact: unavailable while the summary is older than the detail, else the setting. */
function referralFact(
    referralConfiguration: ReferralConfigurationData | null | undefined,
    t: ReturnType<typeof useTranslation>["t"],
    none: string,
): Pick<AdminFact, "value" | "muted" | "mono"> {
    if (referralConfiguration === undefined) {
        return { value: t("adminListingSources.fields.referralUnavailable"), muted: true };
    }
    if (referralConfiguration?.type === "PARTNERIZE") {
        return {
            value: t("adminListingSources.referral.partnerizeValue", {
                camref: referralConfiguration.camref,
            }),
            mono: true,
        };
    }
    return { value: none, muted: true };
}

function listingSourceFacts(
    source: AdminListingSourceDetail,
    referralConfiguration: ReferralConfigurationData | null | undefined,
    t: ReturnType<typeof useTranslation>["t"],
    locale: string,
): AdminFact[] {
    const none = t("adminCommon.none");
    const link = (href?: string): Pick<AdminFact, "value" | "muted"> =>
        href
            ? {
                  value: (
                      <a href={href} target="_blank" rel="noreferrer" className={LINK_CLASS}>
                          {href}
                      </a>
                  ),
              }
            : { value: none, muted: true };
    const referral: Pick<AdminFact, "value" | "muted" | "mono"> = referralFact(
        referralConfiguration,
        t,
        none,
    );
    return [
        {
            key: "id",
            label: t("adminListingSources.facts.id"),
            value: source.listingSourceId,
            mono: true,
        },
        {
            key: "slug",
            label: t("adminListingSources.facts.slug"),
            value: source.listingSourceSlugId,
            mono: true,
        },
        {
            key: "ingestion",
            label: t("adminListingSources.facts.ingestion"),
            ...(source.ingestionMethods.length > 0
                ? {
                      value: source.ingestionMethods
                          .map((method) => t(`adminListingSources.methods.${method}`))
                          .join(", "),
                  }
                : { value: t("adminListingSources.list.none"), muted: true }),
        },
        {
            key: "platform",
            label: t("adminListingSources.facts.platform"),
            ...(source.platformTechnology
                ? { value: source.platformTechnology, mono: true }
                : { value: none, muted: true }),
        },
        {
            key: "website",
            label: t("adminListingSources.facts.website"),
            ...link(source.presentation.url),
        },
        {
            key: "image",
            label: t("adminListingSources.facts.image"),
            ...link(source.presentation.image),
        },
        { key: "referral", label: t("adminListingSources.facts.referral"), ...referral },
        {
            key: "operator",
            label: t("adminListingSources.facts.operatorId"),
            value: source.operator.partyId,
            mono: true,
        },
        {
            key: "created",
            label: t("adminListingSources.facts.created"),
            value: (
                <time dateTime={source.created.toISOString()}>
                    {formatAdminDateTime(source.created, locale)}
                </time>
            ),
        },
        {
            key: "updated",
            label: t("adminListingSources.facts.updated"),
            value: (
                <time dateTime={source.updated.toISOString()}>
                    {formatAdminDateTime(source.updated, locale)}
                </time>
            ),
        },
    ];
}
