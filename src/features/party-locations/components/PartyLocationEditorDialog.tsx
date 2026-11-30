import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type {
    CreatePartyLocationInput,
    PartyLocation,
} from "@/data/internal/geography/PartyLocation.ts";
import type { AddressPick } from "@/features/account-management/components/addresses/AddressSearchField.tsx";
import { AdminRecordDialog } from "@/features/admin/common/components/AdminRecordDialog.tsx";
import { GeographyDisclosure } from "@/features/geography/components/GeographyDisclosure.tsx";
import { cn } from "@/lib/utils.ts";
import {
    type PartyLocationReconciliation,
    PartyLocationRequestError,
    type PartyLocationScope,
    useCorrectPartyLocation,
    useCreatePartyLocation,
} from "../api/usePartyLocations.ts";
import {
    buildCorrectPartyLocationInput,
    buildCreatePartyLocationInput,
    type PartyLocationFormValues,
    partyLocationFormSchema,
    toPartyLocationFormValues,
    toRelocationFormValues,
} from "../lib/partyLocationForm.ts";
import { formatPartyLocationPlace } from "../lib/partyLocationSummary.ts";
import { PartyLocationConsequence } from "./PartyLocationConsequence.tsx";
import { PartyLocationFields } from "./PartyLocationFields.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";

export type PartyLocationEditorIntent =
    | { readonly kind: "create" }
    | { readonly kind: "correct" | "relocate"; readonly location: PartyLocation };

const NOTE_CLASS = "rounded-md bg-surface-sunken px-3.5 py-3 text-meta leading-normal";
const ALERT_BOX_CLASS =
    "flex flex-col gap-3 rounded-md bg-surface p-4 shadow-[inset_0_0_0_1.5px_var(--oxblood)]";
const DISCLOSURE_ID = "party-location-public-disclosure";

/**
 * Create, same-location correction and relocation of one Party location. Pass a fresh `key` per
 * intent. `current` is the latest authoritative state of the edited location: when it moves past
 * the revision the draft is based on, submission waits for the user to keep or discard the draft
 * explicitly. A create or relocation with an unknown outcome keeps the draft and waits for the
 * refreshed locations before it can be submitted again; it is never resubmitted automatically.
 */
export function PartyLocationEditorDialog({
    scope,
    intent,
    current,
    open,
    onOpenChange,
    onSaved,
    organizationName,
}: {
    readonly scope: PartyLocationScope;
    readonly intent: PartyLocationEditorIntent;
    readonly current?: PartyLocation;
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly onSaved?: (location: PartyLocation) => void;
    /** Shown as the eyebrow, so the dialog names whose location it edits. */
    readonly organizationName?: string;
}) {
    const { t } = useTranslation();
    const existing = intent.kind === "create" ? undefined : intent.location;
    // The location as it was when this draft began; corrections send only changes relative to it.
    const [original, setOriginal] = useState(existing);
    const [baseRevision, setBaseRevision] = useState(existing?.revision);
    const [pendingRelocation, setPendingRelocation] = useState<CreatePartyLocationInput>();
    const [notice, setNotice] = useState<string>();
    // A stored address is shown on one line and searched only once the user types.
    const [addressTyped, setAddressTyped] = useState(intent.kind !== "correct");
    const [pick, setPick] = useState<AddressPick>();
    const create = useCreatePartyLocation(scope);
    const correct = useCorrectPartyLocation(scope);
    const form = useForm<PartyLocationFormValues>({
        resolver: zodResolver(partyLocationFormSchema),
        defaultValues:
            intent.kind === "relocate"
                ? toRelocationFormValues(intent.location)
                : toPartyLocationFormValues(existing),
    });

    // A successful save also advances the revision; the dialog is closing by then.
    const saved = create.isSuccess || correct.isSuccess;
    const latest = existing && !saved && current?.id === existing.id ? current : undefined;
    const stale = latest !== undefined && latest.revision !== baseRevision;
    const inactive = latest !== undefined && latest.lifecycle !== "ACTIVE";
    const pending = create.isPending || correct.isPending;
    const requestError = intent.kind === "correct" ? correct.error : create.error;
    const indefinite =
        intent.kind !== "correct" &&
        create.error instanceof PartyLocationRequestError &&
        create.error.isIndefinite;
    // Another create is offered only after the authoritative locations were reloaded.
    const unreconciled = indefinite && create.reconciliation.status !== "refreshed";

    const resetFeedback = () => {
        setNotice(undefined);
        setPendingRelocation(undefined);
        create.reset();
        correct.reset();
    };

    const close = () => {
        resetFeedback();
        onOpenChange(false);
    };

    const saveCreated = (input: CreatePartyLocationInput) =>
        create.mutate(input, {
            onSuccess: (location) => {
                toast.success(
                    t(
                        input.relocates
                            ? "partyLocations.success.relocated"
                            : "partyLocations.success.created",
                    ),
                );
                onSaved?.(location);
                onOpenChange(false);
            },
            onError: () => setPendingRelocation(undefined),
        });

    const submit = (values: PartyLocationFormValues) => {
        resetFeedback();
        // A pick counts only while the text is still the picked label.
        const placeId =
            values.locateBy === "address" && pick?.label === values.addressText
                ? pick.placeId
                : undefined;
        if (intent.kind === "create") {
            saveCreated(buildCreatePartyLocationInput(values, undefined, placeId));
            return;
        }
        if (!original || baseRevision === undefined) return;
        if (intent.kind === "relocate") {
            setPendingRelocation(
                buildCreatePartyLocationInput(
                    values,
                    { id: original.id, revision: baseRevision },
                    placeId,
                ),
            );
            return;
        }
        const input = buildCorrectPartyLocationInput(values, original, baseRevision, placeId);
        if (!input) {
            setNotice(t("partyLocations.editor.noChanges"));
            return;
        }
        correct.mutate(
            { locationId: original.id, input },
            {
                onSuccess: ({ location, unchanged }) => {
                    if (unchanged) toast.info(t("partyLocations.success.unchanged"));
                    else toast.success(t("partyLocations.success.corrected"));
                    onSaved?.(location);
                    onOpenChange(false);
                },
            },
        );
    };

    const keepDraft = () => {
        if (!latest) return;
        resetFeedback();
        setBaseRevision(latest.revision);
    };

    const discardDraft = () => {
        if (!latest) return;
        resetFeedback();
        setOriginal(latest);
        setBaseRevision(latest.revision);
        setAddressTyped(intent.kind !== "correct");
        setPick(undefined);
        form.reset(
            intent.kind === "relocate"
                ? toRelocationFormValues(latest)
                : toPartyLocationFormValues(latest),
        );
    };

    return (
        <AdminRecordDialog
            open={open}
            onOpenChange={(next) => (next ? onOpenChange(true) : close())}
            eyebrow={organizationName}
            title={t(`partyLocations.editor.${intent.kind}.title`)}
        >
            <form
                noValidate
                onSubmit={form.handleSubmit(submit)}
                className="flex flex-col gap-6"
                aria-describedby={DISCLOSURE_ID}
            >
                <GeographyDisclosure
                    kind="publicPartyLocation"
                    id={DISCLOSURE_ID}
                    className={NOTE_CLASS}
                />
                {intent.kind !== "create" && <PartyLocationConsequence action={intent.kind} />}
                {intent.kind === "correct" && original?.hasUnsupportedValues && (
                    <p className={NOTE_CLASS}>{t("partyLocations.editor.unsupportedValues")}</p>
                )}
                <PartyLocationFields
                    form={form}
                    disabled={pending}
                    address={{
                        typed: addressTyped,
                        pick,
                        onType: (value) => {
                            setAddressTyped(true);
                            form.setValue("addressText", value, { shouldDirty: true });
                            if (form.formState.errors.addressText) form.clearErrors("addressText");
                        },
                        onPick: (suggestion) => {
                            setAddressTyped(true);
                            form.setValue("addressText", suggestion.label, { shouldDirty: true });
                            setPick(suggestion);
                        },
                        onSearchAgain: () => {
                            setAddressTyped(true);
                            setPick(undefined);
                        },
                    }}
                />
                {stale && (
                    <div role="alert" className={ALERT_BOX_CLASS}>
                        <p className="text-sm">
                            {t(
                                inactive
                                    ? "partyLocations.editor.staleInactive"
                                    : `partyLocations.editor.stale.${intent.kind}`,
                            )}
                        </p>
                        {!inactive && (
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={keepDraft}
                                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                                >
                                    <span className="text-box-cap">
                                        {t("partyLocations.editor.keepDraft")}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={discardDraft}
                                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                                >
                                    <span className="text-box-cap">
                                        {t("partyLocations.editor.discardDraft")}
                                    </span>
                                </button>
                            </div>
                        )}
                    </div>
                )}
                {requestError && !stale && (
                    <p role="alert" className="text-meta text-oxblood">
                        {requestError.message}
                    </p>
                )}
                {indefinite && (
                    <ReconciliationStatus
                        reconciliation={create.reconciliation}
                        onRefresh={() => void create.refresh()}
                    />
                )}
                {notice && <output className="text-meta text-ink-secondary">{notice}</output>}
                {pendingRelocation ? (
                    <div className={ALERT_BOX_CLASS}>
                        <p className="text-sm">{t("partyLocations.editor.confirmRelocation")}</p>
                        <div className="flex flex-wrap justify-end gap-2">
                            <button
                                type="button"
                                disabled={pending}
                                onClick={() => setPendingRelocation(undefined)}
                                className={buttonVariants({ variant: "secondary", size: "sm" })}
                            >
                                <span className="text-box-cap">
                                    {t("partyLocations.actions.back")}
                                </span>
                            </button>
                            <button
                                type="button"
                                disabled={pending || stale || inactive || unreconciled}
                                onClick={() => saveCreated(pendingRelocation)}
                                className={buttonVariants({ variant: "danger", size: "sm" })}
                            >
                                <span className="text-box-cap">
                                    {pending
                                        ? t("partyLocations.actions.saving")
                                        : t("partyLocations.actions.confirmRelocate")}
                                </span>
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col-reverse gap-2.5 border-t border-line-subtle pt-5 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            onClick={close}
                            className={buttonVariants({ variant: "secondary" })}
                        >
                            {t("partyLocations.actions.cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={pending || stale || inactive || unreconciled}
                            className={buttonVariants({ variant: "primary" })}
                        >
                            {pending
                                ? t("partyLocations.actions.saving")
                                : t(`partyLocations.editor.${intent.kind}.submit`)}
                        </button>
                    </div>
                )}
            </form>
        </AdminRecordDialog>
    );
}

/**
 * Progress of the refresh after an unknown create outcome. The refreshed active locations are
 * listed for review without matching them to the draft: equal content cannot prove the original
 * request succeeded.
 */
function ReconciliationStatus({
    reconciliation,
    onRefresh,
}: {
    readonly reconciliation: PartyLocationReconciliation;
    readonly onRefresh: () => void;
}) {
    const { t, i18n } = useTranslation();
    if (reconciliation.status === "refreshing") {
        return (
            <output className="text-meta text-ink-secondary">
                {t("partyLocations.editor.reconciliation.refreshing")}
            </output>
        );
    }
    if (reconciliation.status === "refreshed") {
        const active = reconciliation.locations.filter(
            (location) => location.lifecycle === "ACTIVE",
        );
        return (
            <div className={cn(NOTE_CLASS, "flex flex-col gap-2")}>
                <output>{t("partyLocations.editor.reconciliation.refreshed")}</output>
                {active.length > 0 ? (
                    <ul
                        className="grid gap-1"
                        aria-label={t("partyLocations.editor.reconciliation.activeLocations")}
                    >
                        {active.map((location) => (
                            <li key={location.id}>
                                <span className="font-medium">{location.label}</span>{" "}
                                <span className="text-ink-secondary">
                                    · {formatPartyLocationPlace(location, i18n.language, t)}
                                </span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-ink-secondary">
                        {t("partyLocations.editor.reconciliation.noActiveLocations")}
                    </p>
                )}
            </div>
        );
    }
    if (reconciliation.status === "failed") {
        return (
            <div role="alert" className={ALERT_BOX_CLASS}>
                <p className="text-meta">{t("partyLocations.editor.reconciliation.failed")}</p>
                <button
                    type="button"
                    onClick={onRefresh}
                    className={cn(
                        buttonVariants({ variant: "secondary", size: "sm" }),
                        "self-start",
                    )}
                >
                    <span className="text-box-cap">{t("partyLocations.actions.refresh")}</span>
                </button>
            </div>
        );
    }
    return null;
}
