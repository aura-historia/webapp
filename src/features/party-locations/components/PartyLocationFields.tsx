import { Check, Crosshair, Search } from "lucide-react";
import type { ReactNode } from "react";
import { type UseFormReturn, useController, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { AddressSuggestion } from "@/data/internal/geography/AddressSuggestion.ts";
import { GEOGRAPHIC_PRECISIONS } from "@/data/internal/geography/GeographicPosition.ts";
import {
    PARTY_LOCATION_EVIDENCE_SCOPES,
    PARTY_LOCATION_ROLES,
} from "@/data/internal/geography/PartyLocation.ts";
import {
    type AddressPick,
    AddressSearchField,
} from "@/features/account-management/components/addresses/AddressSearchField.tsx";
import { AdminSelect } from "@/features/admin/common/components/AdminDirectory.tsx";
import {
    ADMIN_LEGEND_CLASS,
    FIELD_CLASS,
    FIELD_ERROR_CLASS,
    FIELD_LABEL_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { cn, handleCheckedChange } from "@/lib/utils.ts";
import {
    PARTY_LOCATION_LOCATE_BY,
    type PartyLocationFormValues,
} from "../lib/partyLocationForm.ts";

const HINT_CLASS = "text-xs leading-normal text-ink-muted";
const FOCUS_WITHIN_CLASS =
    "has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-3 has-focus-visible:outline-brass";

/** The address search's state, owned by the dialog so a kept draft keeps its pick. */
export type PartyLocationAddressSearch = {
    /** A stored address is searched only once the user types. */
    readonly typed: boolean;
    readonly pick?: AddressPick;
    readonly onType: (value: string) => void;
    readonly onPick: (suggestion: AddressSuggestion) => void;
    readonly onSearchAgain: () => void;
};

/** One line for an address stored over several; sent unchanged unless the user edits it. */
function oneLine(text: string): string {
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .join(", ");
}

/**
 * The editor's fields (board "Partner dashboard · Locations — add, correct and relocate dialog"):
 * label, business roles, then where the location is, by address search or by coordinates (one or
 * the other), then evidence.
 */
export function PartyLocationFields({
    form,
    disabled,
    address,
}: {
    readonly form: UseFormReturn<PartyLocationFormValues>;
    readonly disabled: boolean;
    readonly address: PartyLocationAddressSearch;
}) {
    const { t } = useTranslation();
    const errors = form.formState.errors;
    const errorText = (name: keyof PartyLocationFormValues) => {
        const message = errors[name]?.message;
        return message ? t(message) : undefined;
    };
    const fieldProps = (name: keyof PartyLocationFormValues, id: string) => ({
        id,
        disabled,
        "aria-invalid": Boolean(errors[name]),
        "aria-describedby": errors[name] ? `${id}-error` : undefined,
    });

    const { field: roles } = useController({ control: form.control, name: "roles" });
    const { field: locateBy } = useController({ control: form.control, name: "locateBy" });
    const { field: precision } = useController({ control: form.control, name: "precision" });
    const { field: evidenceScope } = useController({
        control: form.control,
        name: "evidenceScope",
    });
    const addressText = useWatch({ control: form.control, name: "addressText" });

    return (
        <>
            <FormField id="party-location-label" label={t("partyLocations.fields.label")}>
                <input
                    className={FIELD_CLASS}
                    {...fieldProps("label", "party-location-label")}
                    placeholder={t("partyLocations.fields.labelPlaceholder")}
                    {...form.register("label")}
                />
                <FieldError id="party-location-label" text={errorText("label")} />
            </FormField>

            <fieldset
                className="flex flex-col gap-2"
                disabled={disabled}
                aria-describedby="party-location-roles-hint"
            >
                <legend className={FIELD_LABEL_CLASS}>{t("partyLocations.fields.roles")}</legend>
                <ul className="mt-2 flex flex-wrap gap-2">
                    {PARTY_LOCATION_ROLES.map((role) => {
                        const checked = roles.value.includes(role);
                        return (
                            <li key={role}>
                                <label
                                    className={cn(
                                        "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-pill py-2 pr-3.5 pl-2.5 text-meta leading-none font-medium",
                                        checked
                                            ? "bg-ink text-surface"
                                            : "text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-surface-sunken",
                                        "has-disabled:cursor-not-allowed has-disabled:opacity-60",
                                        FOCUS_WITHIN_CLASS,
                                    )}
                                >
                                    <input
                                        type="checkbox"
                                        className="sr-only"
                                        checked={checked}
                                        onChange={(event) =>
                                            handleCheckedChange(roles, role, event.target.checked)
                                        }
                                    />
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            "inline-flex size-4 items-center justify-center rounded-xs",
                                            checked
                                                ? "bg-surface text-ink"
                                                : "shadow-[inset_0_0_0_1.5px_var(--ink-muted)]",
                                        )}
                                    >
                                        {checked && (
                                            <Check className="size-[11px]" strokeWidth={3} />
                                        )}
                                    </span>
                                    {/* Trimmed to the cap height, so the label centres on the box in any font. */}
                                    <span className="[text-box:trim-both_cap_alphabetic]">
                                        {t(`partyLocations.roles.${role}`)}
                                    </span>
                                </label>
                            </li>
                        );
                    })}
                </ul>
                <p id="party-location-roles-hint" className={HINT_CLASS}>
                    {t("partyLocations.hints.roles")}
                </p>
            </fieldset>

            <fieldset
                className="flex flex-col gap-4 border-t border-line pt-5"
                disabled={disabled}
                aria-describedby="party-location-where-hint"
            >
                <legend className={cn(ADMIN_LEGEND_CLASS, "float-left mb-3")}>
                    01 · {t("partyLocations.sections.where")}
                </legend>
                <p
                    id="party-location-where-hint"
                    className="clear-left text-meta text-ink-secondary"
                >
                    {t("partyLocations.hints.where")}
                </p>
                <div
                    role="radiogroup"
                    aria-label={t("partyLocations.fields.locateBy")}
                    className="grid grid-cols-2 gap-0.5 rounded-pill bg-surface-sunken p-[3px]"
                >
                    {PARTY_LOCATION_LOCATE_BY.map((value) => {
                        const checked = locateBy.value === value;
                        const Icon = value === "address" ? Search : Crosshair;
                        return (
                            <label
                                key={value}
                                className={cn(
                                    "inline-flex h-10 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-pill px-3 text-sm",
                                    checked
                                        ? "bg-surface-raised font-medium text-ink shadow-ring"
                                        : "text-ink-secondary hover:text-ink",
                                    "has-disabled:cursor-not-allowed",
                                    FOCUS_WITHIN_CLASS,
                                )}
                            >
                                <input
                                    type="radio"
                                    name="party-location-locate-by"
                                    value={value}
                                    className="sr-only"
                                    checked={checked}
                                    onChange={() => locateBy.onChange(value)}
                                />
                                <Icon
                                    aria-hidden="true"
                                    className="size-[15px] shrink-0"
                                    strokeWidth={1.8}
                                />
                                <span className="truncate">
                                    {t(`partyLocations.locateBy.${value}`)}
                                </span>
                            </label>
                        );
                    })}
                </div>

                {locateBy.value === "address" ? (
                    <div className="flex flex-col gap-2">
                        <AddressSearchField
                            id="party-location-address"
                            label={t("partyLocations.fields.addressText")}
                            value={address.typed ? addressText : oneLine(addressText)}
                            searchable={address.typed}
                            pick={address.pick}
                            disabled={disabled}
                            error={errorText("addressText")}
                            onType={address.onType}
                            onPick={address.onPick}
                            onSearchAgain={address.onSearchAgain}
                        />
                        <p className={HINT_CLASS}>{t("partyLocations.hints.addressSearch")}</p>
                    </div>
                ) : (
                    <div className="flex flex-col gap-3.5">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <FormField
                                id="party-location-latitude"
                                label={t("partyLocations.fields.latitude")}
                            >
                                <input
                                    className={cn(FIELD_CLASS, "font-mono")}
                                    {...fieldProps("latitude", "party-location-latitude")}
                                    inputMode="decimal"
                                    {...form.register("latitude")}
                                />
                                <FieldError
                                    id="party-location-latitude"
                                    text={errorText("latitude")}
                                />
                            </FormField>
                            <FormField
                                id="party-location-longitude"
                                label={t("partyLocations.fields.longitude")}
                            >
                                <input
                                    className={cn(FIELD_CLASS, "font-mono")}
                                    {...fieldProps("longitude", "party-location-longitude")}
                                    inputMode="decimal"
                                    {...form.register("longitude")}
                                />
                                <FieldError
                                    id="party-location-longitude"
                                    text={errorText("longitude")}
                                />
                            </FormField>
                            <FormField
                                id="party-location-precision"
                                label={t("partyLocations.fields.precision")}
                            >
                                <AdminSelect
                                    id="party-location-precision"
                                    value={precision.value ?? ""}
                                    onChange={precision.onChange}
                                    disabled={disabled}
                                    invalid={Boolean(errors.precision)}
                                    describedBy={
                                        errors.precision
                                            ? "party-location-precision-error"
                                            : undefined
                                    }
                                    options={[
                                        {
                                            value: "",
                                            label: t("partyLocations.fields.choosePrecision"),
                                        },
                                        ...GEOGRAPHIC_PRECISIONS.map((value) => ({
                                            value,
                                            label: t(`partyLocations.precisions.${value}`),
                                        })),
                                    ]}
                                />
                                <FieldError
                                    id="party-location-precision"
                                    text={errorText("precision")}
                                />
                            </FormField>
                            <FormField
                                id="party-location-accuracy"
                                label={t("partyLocations.fields.accuracyMetres")}
                            >
                                <input
                                    className={cn(FIELD_CLASS, "font-mono")}
                                    {...fieldProps("accuracyMetres", "party-location-accuracy")}
                                    inputMode="decimal"
                                    {...form.register("accuracyMetres")}
                                />
                                <FieldError
                                    id="party-location-accuracy"
                                    text={errorText("accuracyMetres")}
                                />
                            </FormField>
                        </div>
                        <p className={HINT_CLASS}>{t("partyLocations.hints.position")}</p>
                    </div>
                )}
            </fieldset>

            <fieldset
                className="flex flex-col gap-4 border-t border-line pt-5"
                disabled={disabled}
                aria-describedby="party-location-evidence-hint"
            >
                <legend className={cn(ADMIN_LEGEND_CLASS, "float-left mb-3")}>
                    02 · {t("partyLocations.sections.evidence")}
                </legend>
                <p id="party-location-evidence-hint" className={cn(HINT_CLASS, "clear-left")}>
                    {t("partyLocations.hints.evidence")}
                </p>
                <FormField
                    id="party-location-evidence"
                    label={t("partyLocations.fields.evidenceReference")}
                >
                    <input
                        className={FIELD_CLASS}
                        {...fieldProps("evidenceReference", "party-location-evidence")}
                        {...form.register("evidenceReference")}
                    />
                    <FieldError
                        id="party-location-evidence"
                        text={errorText("evidenceReference")}
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="party-location-evidence-scope"
                        label={t("partyLocations.fields.evidenceScope")}
                    >
                        <AdminSelect
                            id="party-location-evidence-scope"
                            value={evidenceScope.value ?? ""}
                            onChange={evidenceScope.onChange}
                            disabled={disabled}
                            invalid={Boolean(errors.evidenceScope)}
                            describedBy={
                                errors.evidenceScope
                                    ? "party-location-evidence-scope-error"
                                    : undefined
                            }
                            options={PARTY_LOCATION_EVIDENCE_SCOPES.map((scope) => ({
                                value: scope,
                                label: t(`partyLocations.evidenceScopes.${scope}`),
                            }))}
                        />
                    </FormField>
                    <FormField
                        id="party-location-observed"
                        label={t("partyLocations.fields.evidenceObservedOn")}
                    >
                        <input
                            className={FIELD_CLASS}
                            {...fieldProps("evidenceObservedOn", "party-location-observed")}
                            type="date"
                            {...form.register("evidenceObservedOn")}
                        />
                        <FieldError
                            id="party-location-observed"
                            text={errorText("evidenceObservedOn")}
                        />
                    </FormField>
                </div>
            </fieldset>
        </>
    );
}

function FormField({
    id,
    label,
    children,
}: {
    readonly id: string;
    readonly label: string;
    readonly children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor={id} className={FIELD_LABEL_CLASS}>
                {label}
            </label>
            {children}
        </div>
    );
}

function FieldError({ id, text }: { readonly id: string; readonly text?: string }) {
    if (!text) return null;
    return (
        <p id={`${id}-error`} className={FIELD_ERROR_CLASS}>
            {text}
        </p>
    );
}
