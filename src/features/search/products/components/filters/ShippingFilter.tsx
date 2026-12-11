import { useNavigate } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useDebouncedCallback } from "use-debounce";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { type Currency, isCurrency } from "@/data/internal/common/Currency.ts";
import {
    type CountryCode,
    GEOGRAPHIC_REFERENCE_RELEASE,
    listCountryCodes,
    parseCountryCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import { currencyMinorUnitDigits } from "@/data/internal/price/Price.ts";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import {
    toShippingMajorAmount,
    toShippingMinorAmount,
    withoutShippingOffer,
} from "@/data/internal/search/SearchShipping.ts";
import {
    type ShippingSearch,
    type ShippingSearchMaximum,
    validateShippingSearch,
} from "@/data/internal/shipping/ShippingSearch.ts";
import { usePreferenceOptions } from "@/features/account-management/components/PreferenceField.tsx";
import {
    type PreferenceOption,
    PreferencePicker,
} from "@/features/app-shell/components/navigation/PreferencePicker.tsx";
import { formatCountryName } from "@/features/geography/lib/formatGeography.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { FilterCard } from "@/features/search/common/components/filters/FilterCard.tsx";
import { summarizeShippingFilter } from "@/features/search/products/lib/shippingFilterFormat.ts";
import { serializeSearchParams } from "@/features/search/products/lib/searchValidation.ts";
import { isImeConfirm } from "@/lib/ui/imeComposition.ts";
import { cn } from "@/lib/utils.ts";

const LABEL_CLASS = "text-meta text-ink-secondary";
const HINT_CLASS = "text-meta text-ink-muted";
const ANY_COUNTRY = "";
const PICKER_TRIGGER_CLASS = cn(
    "w-full gap-2 pr-2.5 pl-3 text-left hover:shadow-[inset_0_0_0_1px_var(--line-strong)] data-[state=open]:shadow-[inset_0_0_0_1.5px_var(--ink)]",
    "focus-ring",
);
const INPUT_DELAY_MS = 500;

type Variant = "sidebar" | "sheet";
type MaximumError = "number" | "decimals";

type ShippingFilterProps = {
    readonly searchArgs: SearchFilterArguments;
    readonly variant: Variant;
};

/**
 * A predicate with every member set as given, or `undefined` when it selects nothing. A maximum
 * always compares advertised prices in any currency after conversion into its own currency.
 */
function buildShipping(parts: {
    readonly country: CountryCode | undefined;
    readonly maximumPerItem: ShippingSearchMaximum | undefined;
    readonly pickup: boolean;
}): ShippingSearch | undefined {
    const offer = parts.country !== undefined;
    const maximum = offer ? parts.maximumPerItem : undefined;
    const search: ShippingSearch = {
        ...(offer ? { country: parts.country } : {}),
        referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
        interpretation: maximum ? "WHOLE_COUNTRY_PER_ITEM_FX_V1" : "WHOLE_COUNTRY_PER_ITEM_V1",
        ...(maximum ? { maximumPerItem: maximum } : {}),
        ...(parts.pickup ? { collectionOffered: true as const } : {}),
    };
    return validateShippingSearch(search) === undefined ? search : undefined;
}

/** Why a typed maximum cannot be used: not a number, or more decimals than its currency has. */
function maximumErrorMessage(error: MaximumError, currency: Currency, t: TFunction): string {
    if (error === "number") return t("search.shipping.validation.number");
    const digits = currencyMinorUnitDigits(currency);
    return digits === 0
        ? t("search.shipping.validation.wholeAmounts", { currency })
        : t("search.shipping.validation.decimals", { count: digits, currency });
}

/** Reads a typed maximum; a comma is the decimal mark too. An empty field is no maximum. */
export function parseMaximumInput(
    text: string,
    currency: Currency,
): { amount?: number; error?: MaximumError } {
    const value = text.trim().replace(",", ".");
    if (value === "") return {};
    if (!/^\d+(?:\.\d+)?$/.test(value)) return { error: "number" };
    const amount = toShippingMinorAmount(Number(value), currency);
    return amount === undefined ? { error: "decimals" } : { amount };
}

function formatMaximumInput(
    amount: number | undefined,
    currency: Currency | undefined,
    language: string,
): string {
    if (amount === undefined || !currency) return "";
    return toShippingMajorAmount(amount, currency).toLocaleString(language, {
        useGrouping: false,
        maximumFractionDigits: currencyMinorUnitDigits(currency),
    });
}

/**
 * The search page's delivery and pick-up group (board "Search · Delivery & pick-up filter
 * group"). Country and maximum describe one advertised offer, so the maximum waits for a country;
 * pick-up is independent. A maximum compares prices in any currency, converted. The country is always chosen here, never taken
 * from the item location filter or the browsing destination. Changes apply at once through the
 * URL; nothing is sent while a typed value is invalid.
 */
export function ShippingFilter({ searchArgs, variant }: ShippingFilterProps) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate({ from: "/$lng/search" });
    const { preferences } = useUserPreferences();
    const sheet = variant === "sheet";
    const shipping = searchArgs.shipping;
    const country = shipping?.country;
    const pickup = shipping?.collectionOffered === true;
    const maximum = shipping?.maximumPerItem;

    const countryId = useId();
    const maximumId = useId();
    const maximumErrorId = useId();

    // Typed values stay local until they are valid; the URL holds the applied filter.
    const [maximumText, setMaximumText] = useState(() =>
        formatMaximumInput(maximum?.amount, maximum?.currency, i18n.language),
    );
    const [maximumError, setMaximumError] = useState<MaximumError | undefined>();
    // The maximum's currency starts as the display currency and is then kept with the maximum.
    const [currency, setCurrency] = useState<Currency>(maximum?.currency ?? preferences.currency);

    // Follow the URL when the filter changes elsewhere (a chip, "Reset all", back and forward).
    const maximumAmount = maximum?.amount;
    const maximumCurrency = maximum?.currency;
    useEffect(() => {
        setMaximumText(formatMaximumInput(maximumAmount, maximumCurrency, i18n.language));
        setMaximumError(undefined);
        if (maximumCurrency) setCurrency(maximumCurrency);
    }, [maximumAmount, maximumCurrency, i18n.language]);

    const setShipping = (next: ShippingSearch | undefined) => {
        navigate({ search: serializeSearchParams({ ...searchArgs, shipping: next }) });
    };

    const applyMaximum = useDebouncedCallback((text: string, nextCurrency: Currency) => {
        const { amount, error } = parseMaximumInput(text, nextCurrency);
        setMaximumError(error);
        if (error || !country) return;
        if (amount === maximum?.amount && nextCurrency === maximum?.currency) return;
        setShipping(
            buildShipping({
                country,
                maximumPerItem:
                    amount === undefined ? undefined : { amount, currency: nextCurrency },
                pickup,
            }),
        );
    }, INPUT_DELAY_MS);

    const { currencyOptions } = usePreferenceOptions();
    const countryOptions = useMemo<PreferenceOption[]>(
        () => [
            { value: ANY_COUNTRY, label: t("search.shipping.anyCountry") },
            ...listCountryCodes()
                .map((code) => ({
                    value: code,
                    label: formatCountryName(code, i18n.language),
                    detail: code,
                }))
                .sort((left, right) => left.label.localeCompare(right.label, i18n.language)),
        ],
        [i18n.language, t],
    );

    const fieldClass = cn(
        "flex items-center rounded-md bg-surface-raised shadow-field has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-3 has-focus-visible:outline-brass",
        sheet ? "h-12" : "h-10",
    );
    const controlTextClass = sheet ? "text-body" : "text-body-sm";
    const offerDisabled = !country;

    const resetAll = () => {
        applyMaximum.cancel();
        setShipping(undefined);
    };

    return (
        <FilterCard
            title={t("search.shipping.title")}
            summary={summarizeShippingFilter(shipping, i18n.language, t)}
            active={shipping !== undefined}
            onReset={resetAll}
            resetTooltip={t("search.shipping.reset")}
        >
            <div className="flex flex-col gap-5 pt-1">
                <div className="flex flex-col gap-2">
                    <label htmlFor={countryId} className={LABEL_CLASS}>
                        {t("search.shipping.deliversTo")}
                    </label>
                    <PreferencePicker
                        label={t("search.shipping.deliversTo")}
                        displayValue={
                            country
                                ? formatCountryName(country, i18n.language)
                                : t("search.shipping.anyCountry")
                        }
                        value={country ?? ANY_COUNTRY}
                        options={countryOptions}
                        search={{
                            label: t("search.shipping.countrySearch"),
                            placeholder: t("search.shipping.countrySearch"),
                            emptyMessage: t("search.shipping.countrySearchEmpty"),
                        }}
                        triggerId={countryId}
                        className="w-[min(20rem,calc(100vw-2rem))]"
                        triggerClassName={cn(
                            fieldClass,
                            PICKER_TRIGGER_CLASS,
                            controlTextClass,
                            country ? "text-ink" : "text-ink-secondary",
                        )}
                        triggerContent={
                            <PickerTriggerContent>
                                {country
                                    ? formatCountryName(country, i18n.language)
                                    : t("search.shipping.anyCountry")}
                            </PickerTriggerContent>
                        }
                        onChange={(value) => {
                            applyMaximum.cancel();
                            const next = parseCountryCode(value);
                            if (!next) {
                                // The maximum belongs to the country's offer.
                                setMaximumError(undefined);
                                setShipping(withoutShippingOffer(shipping));
                                return;
                            }
                            const typed = parseMaximumInput(maximumText, currency);
                            setShipping(
                                buildShipping({
                                    country: next,
                                    maximumPerItem:
                                        typed.amount === undefined || typed.error
                                            ? undefined
                                            : { amount: typed.amount, currency },
                                    pickup,
                                }),
                            );
                        }}
                    />
                </div>

                <div
                    inert={offerDisabled}
                    aria-disabled={offerDisabled || undefined}
                    className={cn("flex flex-col gap-2", offerDisabled && "opacity-45 select-none")}
                >
                    <div className="flex flex-col gap-2">
                        <label htmlFor={maximumId} className={LABEL_CLASS}>
                            {t("search.shipping.maximum")}
                        </label>
                        <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2">
                            <span
                                className={cn(
                                    fieldClass,
                                    "px-3",
                                    maximumError && "shadow-[inset_0_0_0_1.5px_var(--oxblood)]",
                                )}
                            >
                                <input
                                    id={maximumId}
                                    type="text"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    placeholder={t("search.shipping.maximumPlaceholder")}
                                    value={maximumText}
                                    aria-invalid={maximumError ? true : undefined}
                                    aria-describedby={maximumError ? maximumErrorId : undefined}
                                    onChange={(event) => {
                                        setMaximumText(event.target.value);
                                        applyMaximum(event.target.value, currency);
                                    }}
                                    onBlur={() => applyMaximum.flush()}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" && !isImeConfirm(event)) {
                                            event.preventDefault();
                                            applyMaximum.flush();
                                        }
                                    }}
                                    className={cn(
                                        "w-full border-0 bg-transparent text-ink tabular-nums outline-none placeholder:text-ink-placeholder",
                                        controlTextClass,
                                    )}
                                />
                            </span>
                            <PreferencePicker
                                label={t("search.shipping.currencyLabel")}
                                displayValue={currency}
                                value={currency}
                                options={currencyOptions}
                                search={{
                                    label: t("common.currencySearchPlaceholder"),
                                    placeholder: t("common.currencySearchPlaceholder"),
                                    emptyMessage: t("common.currencySearchEmpty"),
                                }}
                                triggerClassName={cn(
                                    fieldClass,
                                    PICKER_TRIGGER_CLASS,
                                    controlTextClass,
                                    "text-ink",
                                )}
                                triggerContent={
                                    <PickerTriggerContent>{currency}</PickerTriggerContent>
                                }
                                onChange={(value) => {
                                    if (!isCurrency(value)) return;
                                    setCurrency(value);
                                    applyMaximum(maximumText, value);
                                    applyMaximum.flush();
                                }}
                            />
                        </div>
                        {maximumError && (
                            <p id={maximumErrorId} className="text-meta text-oxblood">
                                {maximumErrorMessage(maximumError, currency, t)}
                            </p>
                        )}
                        <p className={HINT_CLASS}>
                            {t("search.shipping.maximumHint", { currency })}
                        </p>
                    </div>
                </div>

                <label
                    className={cn(
                        "flex cursor-pointer items-start gap-2.5",
                        sheet ? "min-h-11" : "min-h-8",
                    )}
                >
                    <Checkbox
                        size="sm"
                        className="mt-1 shrink-0"
                        checked={pickup}
                        onCheckedChange={(checked) =>
                            setShipping(
                                buildShipping({
                                    country,
                                    maximumPerItem: maximum,
                                    pickup: checked,
                                }),
                            )
                        }
                    />
                    <span className="flex flex-col gap-0.5">
                        <span className="text-body-sm text-ink">{t("search.shipping.pickup")}</span>
                        <span className={HINT_CLASS}>{t("search.shipping.pickupHint")}</span>
                    </span>
                </label>
            </div>
        </FilterCard>
    );
}

/** A picker trigger's value with the field's chevron, as on the other filter fields. */
function PickerTriggerContent({ children }: { readonly children: ReactNode }) {
    return (
        <>
            <span className="min-w-0 flex-1 truncate">{children}</span>
            <ChevronDown
                aria-hidden="true"
                className="size-3.5 shrink-0 text-ink-muted"
                strokeWidth={1.8}
            />
        </>
    );
}
