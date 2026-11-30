import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type {
    PartyLocation,
    PartyLocationLifecycle,
} from "@/data/internal/geography/PartyLocation.ts";
import {
    AdminMark,
    type AdminMarkTone,
} from "@/features/admin/common/components/AdminStatusMark.tsx";
import { ADMIN_TAG_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { AdminConfirmDialog } from "@/features/admin/party-management/components/AdminConfirmDialog.tsx";
import { cn, formatShortDate } from "@/lib/utils.ts";
import { type PartyLocationScope, useSetPartyLocationLifecycle } from "../api/usePartyLocations.ts";
import {
    formatPartyLocationPoint,
    formatPartyLocationRegion,
} from "../lib/partyLocationSummary.ts";
import { PartyLocationConsequence } from "./PartyLocationConsequence.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";

type CardRow = {
    readonly key: string;
    readonly label: string;
    readonly value: string;
    readonly mono?: boolean;
    readonly muted?: boolean;
};

const LIFECYCLE_TONE: Record<PartyLocation["lifecycle"], AdminMarkTone> = {
    ACTIVE: "ink",
    RETIRED: "hollow",
    UNKNOWN: "dashed",
};

/**
 * One location with all protected details and its distinct actions (board "Admin · Organization",
 * location cards): same-location correction, relocation to a new identity, retirement and
 * restoration. Lifecycle changes need confirmation and are sent with the revision that was shown
 * when confirmation began.
 */
export function PartyLocationCard({
    scope,
    location,
    onCorrect,
    onRelocate,
    showLocationId = false,
}: {
    readonly scope: PartyLocationScope;
    readonly location: PartyLocation;
    readonly onCorrect: (location: PartyLocation) => void;
    readonly onRelocate: (location: PartyLocation) => void;
    /** Administrators see the location ID; partners do not need it. */
    readonly showLocationId?: boolean;
}) {
    const { t, i18n } = useTranslation();
    const lifecycle = useSetPartyLocationLifecycle(scope);
    // The target outlives `confirmOpen` so the dialog keeps its copy while it animates out.
    const [confirming, setConfirming] = useState<{
        readonly lifecycle: PartyLocationLifecycle;
        readonly location: PartyLocation;
    }>();
    const [confirmOpen, setConfirmOpen] = useState(false);
    // Retire and restore replace each other, so focus returns to whichever one is shown now.
    const lifecycleButton = useRef<HTMLButtonElement>(null);
    const titleId = `party-location-${location.id}-title`;
    const position = location.position;
    const evidence = location.evidence;
    const notAsserted = t("partyLocations.fields.notAsserted");
    const retiring = confirming?.lifecycle === "RETIRED";

    const confirm = (target: PartyLocationLifecycle) => {
        lifecycle.reset();
        setConfirming({ lifecycle: target, location });
        setConfirmOpen(true);
    };

    const confirmLifecycle = () => {
        if (!confirming) return;
        lifecycle.mutate(confirming, {
            onSuccess: (updated) =>
                toast.success(
                    t(
                        updated.lifecycle === "RETIRED"
                            ? "partyLocations.success.retired"
                            : "partyLocations.success.restored",
                    ),
                ),
            onSettled: () => setConfirmOpen(false),
        });
    };

    const region = formatPartyLocationRegion(location, i18n.language);
    let locatedBy: string | undefined;
    if (position) {
        locatedBy = t("partyLocations.card.byCoordinates", {
            point: formatPartyLocationPoint(position, i18n.language, t),
        });
    } else if (location.geography?.addressText) {
        locatedBy = t("partyLocations.card.byAddress");
    }
    const evidenceText = evidence
        ? [
              evidence.reference,
              t(`partyLocations.evidenceScopes.${evidence.scope}`),
              evidence.observedAt
                  ? t("partyLocations.card.observed", {
                        date: formatShortDate(evidence.observedAt, i18n.language, "UTC"),
                    })
                  : undefined,
          ]
              .filter(Boolean)
              .join(" · ")
        : undefined;
    const rows: readonly CardRow[] = [
        {
            key: "locatedBy",
            label: t("partyLocations.card.locatedBy"),
            value: locatedBy ?? notAsserted,
            muted: !locatedBy,
        },
        ...(region
            ? [{ key: "region", label: t("partyLocations.card.countryRegion"), value: region }]
            : []),
        {
            key: "evidence",
            label: t("partyLocations.card.evidence"),
            value: evidenceText ?? notAsserted,
            muted: !evidenceText,
        },
        {
            key: "public",
            label: t("partyLocations.card.publicResults"),
            value: t(`partyLocations.card.public.${location.lifecycle}`),
        },
        ...(showLocationId
            ? [
                  {
                      key: "id",
                      label: t("partyLocations.fields.locationId"),
                      value: location.id,
                      mono: true,
                  },
              ]
            : []),
    ];

    return (
        <article
            aria-labelledby={titleId}
            className={cn(
                "flex h-full flex-col gap-4 rounded-panel p-5 shadow-ring sm:p-[22px]",
                location.lifecycle === "ACTIVE" ? "bg-surface-raised" : "bg-surface",
            )}
        >
            <div className="flex flex-col gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-ink-secondary uppercase">
                    <AdminMark tone={LIFECYCLE_TONE[location.lifecycle]} className="size-2" />
                    {t(`partyLocations.lifecycle.${location.lifecycle}`)}
                </span>
                <h3
                    id={titleId}
                    className="font-serif text-[22px] leading-[1.2] font-normal break-words"
                >
                    {location.label}
                </h3>
                {location.geography?.addressText && (
                    <p className="text-sm leading-normal whitespace-pre-line text-ink-secondary">
                        {location.geography.addressText}
                    </p>
                )}
                <ul aria-label={t("partyLocations.fields.roles")} className="flex flex-wrap gap-1">
                    {location.roles.length > 0 ? (
                        location.roles.map((role) => (
                            <li key={role} className={ADMIN_TAG_CLASS}>
                                {t(`partyLocations.roles.${role}`)}
                            </li>
                        ))
                    ) : (
                        <li className="text-xs text-ink-muted">
                            {t("partyLocations.fields.noRoles")}
                        </li>
                    )}
                </ul>
            </div>

            {location.hasUnsupportedValues && (
                <p className="rounded-md bg-surface-sunken px-3 py-2 text-meta text-ink-secondary">
                    {t("partyLocations.detail.unsupportedValues")}
                </p>
            )}

            <dl className="border-t border-line">
                {rows.map((row) => (
                    <div
                        key={row.key}
                        className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-baseline gap-3 border-b border-line-subtle py-2"
                    >
                        <dt className="text-xs text-ink-muted">{row.label}</dt>
                        <dd
                            className={cn(
                                "[overflow-wrap:anywhere]",
                                row.mono ? "font-mono text-[11px]" : "text-meta",
                                row.muted && "text-ink-muted",
                            )}
                        >
                            {row.value}
                        </dd>
                    </div>
                ))}
            </dl>

            {(location.lifecycle === "ACTIVE" || location.lifecycle === "RETIRED") && (
                <div className="mt-auto flex flex-wrap gap-2">
                    {location.lifecycle === "ACTIVE" ? (
                        <>
                            <button
                                type="button"
                                disabled={lifecycle.isPending}
                                onClick={() => onCorrect(location)}
                                className={buttonVariants({ variant: "secondary", size: "sm" })}
                            >
                                <span className="text-box-cap">
                                    {t("partyLocations.actions.correct")}
                                </span>
                            </button>
                            <button
                                type="button"
                                disabled={lifecycle.isPending}
                                onClick={() => onRelocate(location)}
                                className={buttonVariants({ variant: "secondary", size: "sm" })}
                            >
                                <span className="text-box-cap">
                                    {t("partyLocations.actions.relocate")}
                                </span>
                            </button>
                            <button
                                ref={lifecycleButton}
                                type="button"
                                disabled={lifecycle.isPending}
                                onClick={() => confirm("RETIRED")}
                                className={buttonVariants({ variant: "dangerOutline", size: "sm" })}
                            >
                                <span className="text-box-cap">
                                    {t("partyLocations.actions.retire")}
                                </span>
                            </button>
                        </>
                    ) : (
                        <button
                            ref={lifecycleButton}
                            type="button"
                            disabled={lifecycle.isPending}
                            onClick={() => confirm("ACTIVE")}
                            className={buttonVariants({ variant: "secondary", size: "sm" })}
                        >
                            <span className="text-box-cap">
                                {t("partyLocations.actions.restore")}
                            </span>
                        </button>
                    )}
                </div>
            )}

            {lifecycle.error && !confirmOpen && (
                <p role="alert" className="text-meta text-oxblood">
                    {lifecycle.error.message}
                </p>
            )}

            <AdminConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                tone={retiring ? "danger" : "primary"}
                title={t(
                    retiring
                        ? "partyLocations.confirm.retireTitle"
                        : "partyLocations.confirm.restoreTitle",
                    { label: location.label },
                )}
                description={<PartyLocationConsequence action={retiring ? "retire" : "restore"} />}
                confirmLabel={t(
                    retiring
                        ? "partyLocations.actions.confirmRetire"
                        : "partyLocations.actions.confirmRestore",
                )}
                pending={lifecycle.isPending}
                onConfirm={confirmLifecycle}
                onCloseAutoFocus={(event) => {
                    if (!lifecycleButton.current) return;
                    event.preventDefault();
                    lifecycleButton.current.focus();
                }}
            />
        </article>
    );
}
