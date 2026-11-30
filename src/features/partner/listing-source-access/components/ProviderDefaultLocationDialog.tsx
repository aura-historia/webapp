import { Info, TriangleAlert } from "lucide-react";
import type { TFunction } from "i18next";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog.tsx";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer.tsx";
import type { PartyLocation } from "@/data/internal/geography/PartyLocation.ts";
import type { SourceLocationDefault } from "@/data/internal/geography/SourceLocationDefault.ts";
import {
    DIALOG_CONTENT_CLASS,
    DIALOG_DESCRIPTION_CLASS,
    DIALOG_TITLE_CLASS,
    INLINE_ALERT_CLASS,
} from "@/features/partner/common/lib/partnerDashboardStyles.ts";
import { formatPartyLocationPlace } from "@/features/party-locations/lib/partyLocationSummary.ts";
import {
    type ApplicabilityAssertionDraft,
    type ApplicabilityDraft,
    type ApplicabilityDraftErrors,
    diffApplicabilityDraft,
    EMPTY_APPLICABILITY_DRAFT,
    rebaseApplicabilityDraft,
    SOURCE_LOCATION_APPLICABILITIES,
    type SourceLocationApplicability,
    toApplicabilityDraft,
    toAssignedApplicability,
    validateApplicabilityDraft,
} from "@/features/party-locations/lib/sourceLocationDefaultForm.ts";
import { cn } from "@/lib/utils.ts";
import {
    type ProviderLocationDefaultScope,
    ProviderLocationDefaultRequestError,
    useAssignProviderLocationDefault,
    useChangeProviderLocationDefaultApplicability,
    useClearProviderLocationDefault,
    useProviderLocationDefault,
} from "../api/useProviderLocationDefault.ts";
import { useOperatorLocations } from "../api/useOperatorLocations.ts";
import { buttonVariants } from "@/components/ui/button.tsx";
import { FIELD_ERROR_CLASS, FIELD_LABEL_CLASS, inputVariants } from "@/components/ui/field.tsx";

export type ProviderDefaultLocationDialogMode =
    | { readonly kind: "assign"; readonly locationId: string }
    | { readonly kind: "applicability" }
    | { readonly kind: "clear" };

/** The dialog's title key and lead for its mode and the default it opened with. */
function dialogCopy(
    mode: ProviderDefaultLocationDialogMode,
    opened: SourceLocationDefault,
    providerName: string,
    t: TFunction,
): { readonly titleKey: string; readonly lead: string } {
    const prefix = "partnerListingSources.defaultLocation.dialog";
    if (mode.kind === "assign") {
        const replacing = Boolean(opened.assignment);
        return {
            titleKey: replacing ? "replaceTitle" : "assignTitle",
            lead: t(`${prefix}.${replacing ? "replaceLead" : "assignLead"}`, {
                name: providerName,
            }),
        };
    }
    if (mode.kind === "applicability") {
        return { titleKey: "applicabilityTitle", lead: t(`${prefix}.applicabilityLead`) };
    }
    const retired = opened.eligibility === "RETIRED";
    return {
        titleKey: retired ? "clearRetiredTitle" : "clearTitle",
        lead: t(`${prefix}.${retired ? "clearRetiredLead" : "clearLead"}`, { name: providerName }),
    };
}

/**
 * The statements, applicability and clear dialog for one provider's default location (board
 * "Partner dashboard · Provider default location"); a bottom sheet below 768px. Every command
 * sends the revision the dialog opened with; a newer revision waits for an explicit choice.
 */
export function ProviderDefaultLocationDialog({
    scope,
    providerName,
    mode,
    desktop,
    onClose,
}: {
    readonly scope: ProviderLocationDefaultScope;
    readonly providerName: string;
    readonly mode: ProviderDefaultLocationDialogMode;
    readonly desktop: boolean;
    readonly onClose: () => void;
}) {
    const { t } = useTranslation();
    const query = useProviderLocationDefault(scope);
    // The state the dialog was opened with; commands carry its revision until rebased explicitly.
    const [opened] = useState(query.data);
    const latest = query.data ?? opened;
    if (!opened || !latest) return null;

    const { titleKey, lead } = dialogCopy(mode, opened, providerName, t);

    let body: ReactNode;
    if (mode.kind === "assign") {
        body = (
            <AssignForm
                scope={scope}
                initialBase={opened}
                latest={latest}
                locationId={mode.locationId}
                onDone={onClose}
            />
        );
    } else if (mode.kind === "applicability") {
        body = (
            <ApplicabilityForm
                scope={scope}
                initialBase={opened}
                latest={latest}
                onDone={onClose}
            />
        );
    } else {
        body = (
            <ClearConfirmation
                scope={scope}
                initialBase={opened}
                latest={latest}
                onDone={onClose}
            />
        );
    }

    const eyebrow = (
        <p className="font-mono text-[10px] tracking-[0.16em] break-words text-brass-ink uppercase">
            {t(`partnerListingSources.defaultLocation.dialog.eyebrow`, { name: providerName })}
        </p>
    );
    const onOpenChange = (next: boolean) => {
        if (!next) onClose();
    };

    if (desktop) {
        return (
            <Dialog open onOpenChange={onOpenChange}>
                <DialogContent
                    className={cn(
                        DIALOG_CONTENT_CLASS,
                        "max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-7 sm:max-w-[640px] sm:p-8",
                    )}
                    closeLabel={t("partnerDashboard.close")}
                >
                    <div className="flex flex-col gap-2 pr-10">
                        {eyebrow}
                        <DialogTitle className={DIALOG_TITLE_CLASS}>
                            {t(`partnerListingSources.defaultLocation.dialog.${titleKey}`)}
                        </DialogTitle>
                        <DialogDescription className={DIALOG_DESCRIPTION_CLASS}>
                            {lead}
                        </DialogDescription>
                    </div>
                    {body}
                </DialogContent>
            </Dialog>
        );
    }

    return (
        <Drawer open onOpenChange={onOpenChange}>
            <DrawerContent className="max-h-[92dvh] rounded-t-[20px] border-0 bg-surface-raised shadow-menu">
                <div className="flex flex-col gap-6 overflow-y-auto px-5 pt-3 pb-6">
                    <div className="flex flex-col gap-2">
                        {eyebrow}
                        <DrawerTitle className={cn(DIALOG_TITLE_CLASS, "text-left")}>
                            {t(`partnerListingSources.defaultLocation.dialog.${titleKey}`)}
                        </DrawerTitle>
                        <DrawerDescription className={cn(DIALOG_DESCRIPTION_CLASS, "text-left")}>
                            {lead}
                        </DrawerDescription>
                    </div>
                    {body}
                </div>
            </DrawerContent>
        </Drawer>
    );
}

function LocationSummary({
    kind,
    location,
    locationId,
    retired,
}: {
    readonly kind: "chosen" | "current";
    readonly location?: PartyLocation;
    readonly locationId: string;
    readonly retired: boolean;
}) {
    const { t, i18n } = useTranslation();
    const status = retired ? "retired" : "active";
    return (
        <div className="flex flex-col gap-1 rounded-md bg-surface-sunken px-4 py-3.5">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-ink-secondary uppercase">
                <span
                    aria-hidden="true"
                    className={cn(
                        "size-2 rounded-pill",
                        retired ? "shadow-[inset_0_0_0_1.5px_var(--ink-muted)]" : "bg-ink",
                    )}
                />
                {t(`partnerListingSources.defaultLocation.dialog.${kind}`)} ·{" "}
                {t(`partnerListingSources.defaultLocation.dialog.status.${status}`)}
            </span>
            {location ? (
                <>
                    <p className="font-serif text-[19px] leading-[1.25] break-words">
                        {location.label}
                    </p>
                    <p className="text-meta break-words text-ink-secondary">
                        {formatPartyLocationPlace(location, i18n.language, t)}
                    </p>
                </>
            ) : (
                <>
                    <p className="text-sm text-ink-secondary">
                        {t(`partnerListingSources.defaultLocation.locationUnavailable`)}
                    </p>
                    <code className="font-mono text-xs break-all text-ink-muted">{locationId}</code>
                </>
            )}
        </div>
    );
}

function AccessEnded({ onDone }: { readonly onDone: () => void }) {
    const { t } = useTranslation();
    return (
        <div role="alert" className="flex flex-col items-start gap-3">
            <h3 className="font-serif text-2xl leading-[1.15] font-normal [&_em]:italic">
                <Trans
                    i18nKey={`partnerListingSources.defaultLocation.accessEndedHeading`}
                    components={{ em: <em /> }}
                />
            </h3>
            <p className="text-body-sm text-ink-secondary">
                {t(`partnerListingSources.defaultLocation.accessEndedDescription`)}
            </p>
            <button
                type="button"
                onClick={onDone}
                className={buttonVariants({ variant: "secondary" })}
            >
                {t("partnerDashboard.close")}
            </button>
        </div>
    );
}

function ErrorAlert({ message }: { readonly message: string }) {
    return (
        <p role="alert" className={INLINE_ALERT_CLASS}>
            <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-oxblood"
                strokeWidth={2}
            />
            {message}
        </p>
    );
}

/** A newer revision loaded while the dialog was open: the partner chooses. */
function StaleBlock({
    message,
    onDiscard,
    discardLabel,
    onKeep,
    keepLabel,
}: {
    readonly message: string;
    readonly onDiscard: () => void;
    readonly discardLabel: string;
    readonly onKeep?: () => void;
    readonly keepLabel?: string;
}) {
    return (
        <div
            role="alert"
            className="flex flex-col gap-3 rounded-md bg-surface p-4 shadow-[inset_0_0_0_1.5px_var(--brass)]"
        >
            <p className="flex gap-2.5 text-sm leading-normal">
                <span
                    aria-hidden="true"
                    className="mt-1.5 size-[9px] shrink-0 rounded-pill shadow-[inset_0_0_0_1.5px_var(--brass)]"
                />
                {message}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
                <button
                    type="button"
                    onClick={onDiscard}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                    {discardLabel}
                </button>
                {onKeep && (
                    <button
                        type="button"
                        onClick={onKeep}
                        className={cn(
                            buttonVariants({ variant: "secondary", size: "sm" }),
                            "bg-ink text-surface shadow-none hover:enabled:bg-ink",
                        )}
                    >
                        {keepLabel}
                    </button>
                )}
            </div>
        </div>
    );
}

function Footer({
    revision,
    submitLabel,
    pending,
    disabled,
    danger,
    onCancel,
    onConfirm,
}: {
    readonly revision: number;
    readonly submitLabel: string;
    readonly pending: boolean;
    readonly disabled: boolean;
    readonly danger?: boolean;
    readonly onCancel: () => void;
    /** Set for a confirmation without a form; otherwise the button submits the form. */
    readonly onConfirm?: () => void;
}) {
    const { t } = useTranslation();
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <span className="font-mono text-[10px] tracking-[0.14em] text-ink-muted uppercase">
                {t(`partnerListingSources.defaultLocation.dialog.revision`, { revision })}
            </span>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={pending}
                    className={buttonVariants({ variant: "secondary" })}
                >
                    {t(`partnerListingSources.defaultLocation.actions.cancel`)}
                </button>
                <button
                    type={onConfirm ? "button" : "submit"}
                    onClick={onConfirm}
                    disabled={disabled}
                    aria-busy={pending}
                    className={
                        danger
                            ? buttonVariants({ variant: "danger" })
                            : buttonVariants({ variant: "primary" })
                    }
                >
                    {pending
                        ? t(`partnerListingSources.defaultLocation.actions.saving`)
                        : submitLabel}
                </button>
            </div>
        </div>
    );
}

function AssignForm({
    scope,
    initialBase,
    latest,
    locationId,
    onDone,
}: {
    readonly scope: ProviderLocationDefaultScope;
    readonly initialBase: SourceLocationDefault;
    readonly latest: SourceLocationDefault;
    readonly locationId: string;
    readonly onDone: () => void;
}) {
    const { t } = useTranslation();
    const assign = useAssignProviderLocationDefault(scope);
    const locations = useOperatorLocations(scope);
    const [base, setBase] = useState(initialBase);
    // Re-stating the current active location starts from its statements; another starts empty.
    const [draft, setDraft] = useState<ApplicabilityDraft>(() =>
        initialBase.assignment?.partyLocationId === locationId &&
        initialBase.eligibility === "ACTIVE"
            ? toApplicabilityDraft(initialBase)
            : EMPTY_APPLICABILITY_DRAFT,
    );
    const [submitted, setSubmitted] = useState(false);
    const stale = latest.revision !== base.revision;
    // Labels follow the default the dialog opened with, also after keeping a draft.
    const replacing = Boolean(initialBase.assignment);
    const errors = submitted ? validateApplicabilityDraft(draft) : {};
    const location = locations.all.find((item) => item.id === locationId);
    // A refetch can retire or remove the chosen site; the choice is never moved to another one.
    const inactive = !locations.query.isPending && location?.lifecycle !== "ACTIVE";

    if (assign.error instanceof ProviderLocationDefaultRequestError && assign.error.isAccessLoss) {
        return <AccessEnded onDone={onDone} />;
    }

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSubmitted(true);
        if (stale || assign.isPending || inactive) return;
        if (Object.keys(validateApplicabilityDraft(draft)).length > 0) return;
        assign.mutate(
            {
                expectedRevision: base.revision,
                partyLocationId: locationId,
                ...toAssignedApplicability(draft),
            },
            {
                onSuccess: () => {
                    toast.success(
                        t(
                            `partnerListingSources.defaultLocation.success.${replacing ? "replaced" : "assigned"}`,
                        ),
                    );
                    onDone();
                },
            },
        );
    };

    return (
        <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
            {stale && (
                <StaleBlock
                    message={t(`partnerListingSources.defaultLocation.stale.changed`, {
                        revision: latest.revision,
                    })}
                    discardLabel={t(`partnerListingSources.defaultLocation.actions.discardDraft`)}
                    onDiscard={onDone}
                    keepLabel={t(`partnerListingSources.defaultLocation.actions.keepDraft`)}
                    onKeep={() => {
                        assign.reset();
                        setBase(latest);
                    }}
                />
            )}
            <LocationSummary
                kind="chosen"
                location={location}
                locationId={locationId}
                retired={false}
            />
            {inactive && (
                <ErrorAlert
                    message={t(`partnerListingSources.defaultLocation.validation.locationInactive`)}
                />
            )}
            {base.assignment && base.hasUnsupportedValues && (
                <p className="text-meta text-ink-secondary">
                    {t(`partnerListingSources.defaultLocation.assignUnsupported`)}
                </p>
            )}
            <StatementFields
                draft={draft}
                errors={errors}
                disabled={assign.isPending}
                onChange={(key, assertion) =>
                    setDraft((previous) => ({ ...previous, [key]: assertion }))
                }
            />
            {assign.error && <ErrorAlert message={assign.error.message} />}
            <Footer
                revision={base.revision}
                submitLabel={t(
                    `partnerListingSources.defaultLocation.actions.${replacing ? "replace" : "assign"}`,
                )}
                pending={assign.isPending}
                disabled={stale || assign.isPending || inactive}
                onCancel={onDone}
            />
        </form>
    );
}

function ApplicabilityForm({
    scope,
    initialBase,
    latest,
    onDone,
}: {
    readonly scope: ProviderLocationDefaultScope;
    readonly initialBase: SourceLocationDefault;
    readonly latest: SourceLocationDefault;
    readonly onDone: () => void;
}) {
    const { t } = useTranslation();
    const change = useChangeProviderLocationDefaultApplicability(scope);
    const locations = useOperatorLocations(scope);
    const [base, setBase] = useState(initialBase);
    const [draft, setDraft] = useState(() => toApplicabilityDraft(initialBase));
    const [submitted, setSubmitted] = useState(false);
    const [noChanges, setNoChanges] = useState(false);
    const stale = latest.revision !== base.revision;
    // Statements apply to the same active reference; another location needs a new choice.
    const latestCompatible =
        latest.eligibility === "ACTIVE" &&
        latest.assignment?.partyLocationId === base.assignment?.partyLocationId;
    const errors = submitted ? validateApplicabilityDraft(draft) : {};
    const locationId = base.assignment?.partyLocationId ?? "";

    if (change.error instanceof ProviderLocationDefaultRequestError && change.error.isAccessLoss) {
        return <AccessEnded onDone={onDone} />;
    }

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSubmitted(true);
        if (stale || change.isPending) return;
        if (Object.keys(validateApplicabilityDraft(draft)).length > 0) return;
        const changes = diffApplicabilityDraft(draft, toApplicabilityDraft(base));
        if (Object.keys(changes).length === 0) {
            setNoChanges(true);
            return;
        }
        change.mutate(
            { expectedRevision: base.revision, ...changes },
            {
                onSuccess: () => {
                    toast.success(t(`partnerListingSources.defaultLocation.success.applicability`));
                    onDone();
                },
            },
        );
    };

    return (
        <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
            {stale &&
                (latestCompatible ? (
                    <StaleBlock
                        message={t(`partnerListingSources.defaultLocation.stale.changed`, {
                            revision: latest.revision,
                        })}
                        discardLabel={t(
                            `partnerListingSources.defaultLocation.actions.discardDraft`,
                        )}
                        onDiscard={onDone}
                        keepLabel={t(`partnerListingSources.defaultLocation.actions.keepDraft`)}
                        onKeep={() => {
                            change.reset();
                            setDraft(
                                rebaseApplicabilityDraft(
                                    draft,
                                    toApplicabilityDraft(base),
                                    toApplicabilityDraft(latest),
                                ),
                            );
                            setBase(latest);
                        }}
                    />
                ) : (
                    <StaleBlock
                        message={t(
                            `partnerListingSources.defaultLocation.stale.applicabilityUnavailable`,
                        )}
                        discardLabel={t(
                            `partnerListingSources.defaultLocation.actions.discardDraft`,
                        )}
                        onDiscard={onDone}
                    />
                ))}
            <LocationSummary
                kind="current"
                location={locations.all.find((item) => item.id === locationId)}
                locationId={locationId}
                retired={false}
            />
            {base.hasUnsupportedValues && (
                <p className="text-meta text-ink-secondary">
                    {t(`partnerListingSources.defaultLocation.applicabilityUnsupported`)}
                </p>
            )}
            <StatementFields
                draft={draft}
                errors={errors}
                disabled={change.isPending}
                onChange={(key, assertion) => {
                    setNoChanges(false);
                    setDraft((previous) => ({ ...previous, [key]: assertion }));
                }}
            />
            {noChanges && (
                <output className="block text-meta text-ink-secondary">
                    {t(`partnerListingSources.defaultLocation.noChanges`)}
                </output>
            )}
            {change.error && <ErrorAlert message={change.error.message} />}
            <Footer
                revision={base.revision}
                submitLabel={t(`partnerListingSources.defaultLocation.actions.saveApplicability`)}
                pending={change.isPending}
                disabled={stale || change.isPending}
                onCancel={onDone}
            />
        </form>
    );
}

function ClearConfirmation({
    scope,
    initialBase,
    latest,
    onDone,
}: {
    readonly scope: ProviderLocationDefaultScope;
    readonly initialBase: SourceLocationDefault;
    readonly latest: SourceLocationDefault;
    readonly onDone: () => void;
}) {
    const { t } = useTranslation();
    const clear = useClearProviderLocationDefault(scope);
    const locations = useOperatorLocations(scope);
    const [base, setBase] = useState(initialBase);
    const stale = latest.revision !== base.revision;
    const retired = base.eligibility === "RETIRED";
    const locationId = base.assignment?.partyLocationId ?? "";

    if (clear.error instanceof ProviderLocationDefaultRequestError && clear.error.isAccessLoss) {
        return <AccessEnded onDone={onDone} />;
    }

    return (
        <div className="flex flex-col gap-5">
            {stale &&
                (latest.assignment ? (
                    <StaleBlock
                        message={t(`partnerListingSources.defaultLocation.stale.clearChanged`, {
                            revision: latest.revision,
                        })}
                        discardLabel={t(`partnerListingSources.defaultLocation.actions.cancel`)}
                        onDiscard={onDone}
                        keepLabel={t(`partnerListingSources.defaultLocation.actions.reviewLatest`)}
                        onKeep={() => {
                            clear.reset();
                            setBase(latest);
                        }}
                    />
                ) : (
                    <StaleBlock
                        message={t(`partnerListingSources.defaultLocation.stale.alreadyCleared`)}
                        discardLabel={t("partnerDashboard.close")}
                        onDiscard={onDone}
                    />
                ))}
            {base.assignment && (
                <LocationSummary
                    kind="current"
                    location={locations.all.find((item) => item.id === locationId)}
                    locationId={locationId}
                    retired={retired}
                />
            )}
            <p className="rounded-md px-3.5 py-3 text-sm leading-normal shadow-[inset_0_0_0_1.5px_var(--oxblood)]">
                {t(
                    `partnerListingSources.defaultLocation.dialog.${retired ? "clearRetiredBody" : "clearBody"}`,
                )}
            </p>
            {clear.error && <ErrorAlert message={clear.error.message} />}
            <Footer
                revision={base.revision}
                submitLabel={t(`partnerListingSources.defaultLocation.actions.clear`)}
                pending={clear.isPending}
                disabled={stale || clear.isPending}
                danger
                onCancel={onDone}
                onConfirm={() =>
                    clear.mutate(base.revision, {
                        onSuccess: () => {
                            toast.success(
                                t(`partnerListingSources.defaultLocation.success.cleared`),
                            );
                            onDone();
                        },
                    })
                }
            />
        </div>
    );
}

function StatementFields({
    draft,
    errors,
    disabled,
    onChange,
}: {
    readonly draft: ApplicabilityDraft;
    readonly errors: ApplicabilityDraftErrors;
    readonly disabled: boolean;
    readonly onChange: (
        key: SourceLocationApplicability,
        assertion: ApplicabilityAssertionDraft,
    ) => void;
}) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const inventory = draft.advertisedInventory.asserted;
    const business = draft.businessAssociation.asserted;

    return (
        <fieldset
            className="flex min-w-0 flex-col gap-3 border-t border-line pt-5"
            disabled={disabled}
        >
            <legend className="float-left mb-1 font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
                {t(`partnerListingSources.defaultLocation.dialog.statementsLegend`)}
            </legend>
            <p className="clear-left text-meta text-ink-secondary">
                {t(`partnerListingSources.defaultLocation.dialog.statementsHelp`)}
            </p>
            {SOURCE_LOCATION_APPLICABILITIES.map((key) => {
                const id = `${idPrefix}-${key}`;
                const assertion = draft[key];
                const error = errors[key];
                const helpId = `${id}-evidence-help`;
                const errorId = `${id}-evidence-error`;
                return (
                    <div
                        key={key}
                        className={cn(
                            "flex flex-col gap-3 rounded-md px-4 py-3.5",
                            assertion.asserted
                                ? "bg-surface shadow-[inset_0_0_0_1.5px_var(--ink)]"
                                : "bg-surface-raised shadow-[inset_0_0_0_1px_var(--line)]",
                        )}
                    >
                        <div className="flex items-start gap-3">
                            <input
                                id={id}
                                type="checkbox"
                                checked={assertion.asserted}
                                aria-describedby={`${id}-description`}
                                onChange={(event) =>
                                    onChange(key, { ...assertion, asserted: event.target.checked })
                                }
                                className="mt-0.5 size-[17px] shrink-0 cursor-pointer accent-oxblood"
                            />
                            <div className="flex flex-col gap-1">
                                <label htmlFor={id} className="cursor-pointer text-sm font-medium">
                                    {t(`partnerListingSources.defaultLocation.dialog.${key}Label`)}
                                </label>
                                <span
                                    id={`${id}-description`}
                                    className="text-meta text-ink-secondary"
                                >
                                    {t(
                                        `partnerListingSources.defaultLocation.dialog.${key}Description`,
                                    )}
                                </span>
                            </div>
                        </div>
                        {assertion.asserted && (
                            <div className="flex flex-col gap-1.5 sm:ml-[29px]">
                                <label
                                    htmlFor={`${id}-evidence`}
                                    className={FIELD_LABEL_CLASS}
                                    data-error={error ? "true" : undefined}
                                >
                                    {t(
                                        `partnerListingSources.defaultLocation.dialog.evidenceLabel`,
                                    )}
                                </label>
                                <input
                                    id={`${id}-evidence`}
                                    value={assertion.reference}
                                    aria-invalid={error ? true : undefined}
                                    aria-describedby={error ? `${helpId} ${errorId}` : helpId}
                                    onChange={(event) =>
                                        onChange(key, {
                                            ...assertion,
                                            reference: event.target.value,
                                        })
                                    }
                                    className={inputVariants()}
                                />
                                {error && (
                                    <p id={errorId} className={FIELD_ERROR_CLASS}>
                                        {t(
                                            `partnerListingSources.defaultLocation.validation.${error}`,
                                        )}
                                    </p>
                                )}
                                <p id={helpId} className="text-xs text-ink-muted">
                                    {t(`partnerListingSources.defaultLocation.dialog.${key}Help`)}
                                </p>
                            </div>
                        )}
                    </div>
                );
            })}
            {business && !inventory && (
                <output className="flex gap-2.5 rounded-md px-3.5 py-3 text-meta leading-normal shadow-[inset_0_0_0_1px_var(--line-strong)]">
                    <Info
                        aria-hidden="true"
                        className="mt-0.5 size-[15px] shrink-0 text-brass-ink"
                        strokeWidth={1.8}
                    />
                    {t(`partnerListingSources.defaultLocation.dialog.businessOnly`)}
                </output>
            )}
            {!business && !inventory && (
                <output className="rounded-md bg-surface-sunken px-3.5 py-3 text-meta leading-normal text-ink-secondary block">
                    {t(`partnerListingSources.defaultLocation.dialog.neither`)}
                </output>
            )}
        </fieldset>
    );
}
