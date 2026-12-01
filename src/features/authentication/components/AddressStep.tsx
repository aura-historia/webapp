import { type FormEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import type { AddressSuggestion } from "@/data/internal/geography/AddressSuggestion.ts";
import type { UserAddress } from "@/data/internal/geography/UserAddress.ts";
import type { AddressPick } from "@/features/account-management/components/addresses/AddressSearchField.tsx";
import {
    ADDRESS_FIELD_IDS,
    AddressFields,
    UncertainCreateNotice,
} from "@/features/account-management/components/addresses/AddressEditorDialog.tsx";
import {
    useBrowsingDestination,
    useSetBrowsingDestination,
} from "@/features/account-management/hooks/useBrowsingDestination.ts";
import {
    useCreateUserAddress,
    UserAddressRequestError,
} from "@/features/account-management/hooks/useUserAddresses.ts";
import {
    buildUserAddressInput,
    firstInvalidField,
    type UserAddressFormErrors,
    type UserAddressFormField,
    type UserAddressFormValues,
    validateUserAddressForm,
} from "@/features/account-management/lib/userAddressForm.ts";
import { AuthFormHeader } from "@/features/authentication/components/AuthFormHeader.tsx";
import { RegistrationSteps } from "@/features/authentication/components/RegistrationSteps.tsx";
import { SkipSetupRow } from "@/features/authentication/components/SkipSetupButton.tsx";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import {
    AUTH_GHOST_BUTTON_CLASS,
    AUTH_PANEL_CLASS,
    AUTH_PRIMARY_BUTTON_CLASS,
} from "@/features/authentication/lib/authStyles.ts";
import { ConsentToggle } from "@/features/consent-management/components/ConsentToggle.tsx";
import { GeographyDisclosure } from "@/features/geography/components/GeographyDisclosure.tsx";

type AddressStepProps = {
    /** Ends the onboarding, after saving or skipping. */
    readonly onDone: () => void;
};

/**
 * Registration step 5 (board "Step 5 · Address"): the address editor's fields and save handling,
 * plus "Use as search location", on by default for this first address.
 */
export function AddressStep({ onDone }: AddressStepProps) {
    const { user, isResolved } = useResolvedAuth();
    // Addresses are cached per viewer: wait for the session instead of mounting without one.
    if (!isResolved || !user) return <AddressStepSkeleton />;
    return <AddressStepContent key={user.userId} viewerCacheKey={user.userId} onDone={onDone} />;
}

function AddressStepSkeleton() {
    return (
        <div className="flex flex-col gap-7" aria-busy="true">
            <Skeleton className="h-6 w-full rounded-xs" />
            <div className="flex flex-col gap-3">
                <Skeleton className="h-4 w-32 rounded-xs" />
                <Skeleton className="h-11 w-3/4" />
                <Skeleton className="h-5 w-full" />
            </div>
            <Skeleton className="h-[4.5rem] w-full" />
            <Skeleton className="h-[4.5rem] w-full" />
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-pill" />
        </div>
    );
}

function AddressStepContent({
    viewerCacheKey,
    onDone,
}: AddressStepProps & { readonly viewerCacheKey: string }) {
    const { t } = useTranslation();
    const switchId = useId();
    const [values, setValues] = useState<UserAddressFormValues>(() => ({
        label: t("auth.address.defaultLabel"),
        addressText: "",
    }));
    const [errors, setErrors] = useState<UserAddressFormErrors>({});
    const [pick, setPick] = useState<AddressPick>();
    const [useAsSearchLocation, setUseAsSearchLocation] = useState(true);
    const [settingLocation, setSettingLocation] = useState(false);

    const create = useCreateUserAddress(viewerCacheKey);
    const destination = useBrowsingDestination(viewerCacheKey);
    const setDestination = useSetBrowsingDestination(viewerCacheKey);

    const reconciliation = create.reconciliation.status;
    const busy = create.isPending || reconciliation === "refreshing" || settingLocation;
    const failedError = create.error instanceof UserAddressRequestError ? create.error : null;
    const showSaveError = failedError !== null && !failedError.isIndefinite;
    const saveBlocked = busy || reconciliation === "failed";

    const set = (field: UserAddressFormField, value: string) => {
        setValues((current) => ({ ...current, [field]: value }));
        if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    };

    const finish = () => {
        toast.success(t("account.addresses.toasts.saved"));
        onDone();
    };

    // The address is saved either way; a failed search location only gets its own toast.
    const chooseAsSearchLocation = async (address: UserAddress) => {
        setSettingLocation(true);
        // A read still running or failed is (re)fetched before giving up on the choice.
        const version = destination.data?.version ?? (await destination.refetch()).data?.version;
        if (version === undefined) {
            setSettingLocation(false);
            toast.error(t("account.addresses.toasts.searchLocationFailed"));
            finish();
            return;
        }
        setDestination.mutate(
            {
                destination: { kind: "ADDRESS", addressId: address.addressId },
                expectedVersion: version,
            },
            {
                onError: () => toast.error(t("account.addresses.toasts.searchLocationFailed")),
                onSettled: () => {
                    setSettingLocation(false);
                    finish();
                },
            },
        );
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (saveBlocked) return;
        const nextErrors = validateUserAddressForm(values);
        const invalid = firstInvalidField(nextErrors);
        setErrors(nextErrors);
        if (invalid) {
            document.getElementById(ADDRESS_FIELD_IDS[invalid])?.focus();
            return;
        }
        // A pick counts only while the text is still the picked label.
        const placeId = pick && pick.label === values.addressText ? pick.placeId : undefined;
        const input = { ...buildUserAddressInput(values), ...(placeId ? { placeId } : {}) };
        create.mutate(input, {
            onSuccess: (address) => {
                if (useAsSearchLocation) void chooseAsSearchLocation(address);
                else finish();
            },
        });
    };

    let saveLabel = t("auth.address.submit");
    if (reconciliation === "refreshed") saveLabel = t("account.addresses.editor.saveAgain");

    return (
        <div className="flex flex-col gap-7">
            <SkipSetupRow />
            <RegistrationSteps current={5} />

            <AuthFormHeader
                eyebrow={t("auth.address.eyebrow")}
                titleKey="auth.address.title"
                lead={t("auth.address.lead")}
            />

            <form noValidate onSubmit={submit} className="flex flex-col gap-6">
                <AddressFields
                    values={values}
                    errors={errors}
                    disabled={busy}
                    addressTyped
                    pick={pick}
                    onChange={set}
                    onTypeAddress={(value) => set("addressText", value)}
                    onPick={(suggestion: AddressSuggestion) => {
                        set("addressText", suggestion.label);
                        setPick(suggestion);
                    }}
                    onSearchAgain={() => setPick(undefined)}
                />

                <div className={`${AUTH_PANEL_CLASS} flex flex-col gap-1.5 py-3.5`}>
                    <div className="-my-1.5 -ml-[5px] flex items-center gap-2.5">
                        <ConsentToggle
                            id={switchId}
                            checked={useAsSearchLocation}
                            onCheckedChange={setUseAsSearchLocation}
                            disabled={busy}
                            aria-describedby={`${switchId}-hint`}
                        />
                        <label
                            htmlFor={switchId}
                            className="cursor-pointer text-sm font-medium text-ink"
                        >
                            {t("account.addresses.searchLocationSwitch")}
                        </label>
                    </div>
                    <p id={`${switchId}-hint`} className="pl-[49px] text-meta text-ink-secondary">
                        {t("auth.address.searchLocationHint")}
                    </p>
                </div>

                {reconciliation !== "idle" && (
                    <UncertainCreateNotice
                        status={reconciliation}
                        onCheckAgain={() => void create.refresh()}
                    />
                )}
                {showSaveError && (
                    <InlineAlert
                        tone="danger"
                        title={t("account.addresses.editor.saveError.title")}
                        description={t("account.addresses.editor.saveError.body")}
                    />
                )}

                <GeographyDisclosure
                    kind="privateAddress"
                    className="text-xs leading-relaxed text-ink-muted"
                />

                <div className="flex flex-col gap-2 border-t border-line-subtle pt-5">
                    <button
                        type="submit"
                        disabled={saveBlocked}
                        className={AUTH_PRIMARY_BUTTON_CLASS}
                    >
                        {busy && <Spinner />}
                        {saveLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onDone}
                        disabled={busy}
                        className={AUTH_GHOST_BUTTON_CLASS}
                    >
                        {t("auth.userDetails.skip")}
                    </button>
                </div>
            </form>
        </div>
    );
}
