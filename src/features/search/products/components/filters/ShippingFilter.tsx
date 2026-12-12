import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, LockKeyhole } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useDebouncedCallback } from "use-debounce";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { type Currency, isCurrency } from "@/data/internal/common/Currency.ts";
import { listCountryCodes, parseCountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { currencyMinorUnitDigits } from "@/data/internal/price/Price.ts";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import {
    editShippingSearch,
    toShippingMajorAmount,
    toShippingMinorAmount,
    withoutShippingOffer,
} from "@/data/internal/search/SearchShipping.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import { usePreferenceOptions } from "@/features/account-management/hooks/usePreferenceOptions.ts";
import { type PickerOption, OptionPicker } from "@/components/common/OptionPicker.tsx";
import { formatCountryName } from "@/features/geography/lib/formatGeography.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import type { ShippingDestinationChoice } from "@/features/saved-searches/lib/savedSearchShipping.ts";
import { FilterCard } from "@/features/search/common/components/filters/FilterCard.tsx";
import { summarizeShippingFilter } from "@/features/search/products/lib/shippingFilterFormat.ts";
import { serializeSearchParams } from "@/features/search/products/lib/searchValidation.ts";
import { isImeConfirm } from "@/lib/ui/imeComposition.ts";
import { cn } from "@/lib/utils.ts";

const LABEL_CLASS = "text-meta text-ink-secondary";
const HINT_CLASS = "text-meta text-ink-muted";
const ANY_COUNTRY = "";
const DESTINATION_PREFIX = "destination:";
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

type ShippingFilterFieldsProps = {
    /** The applied predicate; `undefined` for none. */
    readonly value: ShippingSearch | undefined;
    /**
     * Called with the next predicate (`undefined` selects nothing) and the account destination
     * whose country it holds, when one was chosen rather than a country.
     */
    readonly onChange: (
        next: ShippingSearch | undefined,
        destination: ShippingDestinationChoice | undefined,
    ) => void;
    readonly variant: Variant;
    /** Saved searches only: account destinations offered below "Any country". */
    readonly destinations?: readonly ShippingDestinationChoice[];
    /** The account destination the current country came from. */
    readonly destination?: ShippingDestinationChoice;
    /** On a plan that cannot save delivery criteria: readable but unusable. */
    readonly disabled?: boolean;
    /** Extra rows under the controls, e.g. a stored service. */
    readonly children?: ReactNode;
};

const FIELD_CLASS =
    "flex items-center rounded-md bg-surface-raised shadow-field has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-3 has-focus-visible:outline-brass";

/** Field height, control text and row height: the sidebar's, or the phone sheet's larger ones. */
const VARIANT_CLASSES: Record<
    Variant,
    { readonly fieldClass: string; readonly controlTextClass: string; readonly rowClass: string }
> = {
    sidebar: {
        fieldClass: cn(FIELD_CLASS, "h-10"),
        controlTextClass: "text-body-sm",
        rowClass: "min-h-8",
    },
    sheet: {
        fieldClass: cn(FIELD_CLASS, "h-12"),
        controlTextClass: "text-body",
        rowClass: "min-h-11",
    },
};

/**
 * How the maximum compares: any currency converted, or, for a predicate saved to compare one
 * source currency, only prices listed in that currency.
 */
function maximumHint(
    shipping: ShippingSearch | undefined,
    currency: Currency,
    t: TFunction,
): string {
    const sourceCurrencyOnly =
        shipping?.maximumPerItem !== undefined &&
        shipping.interpretation === "WHOLE_COUNTRY_PER_ITEM_V1";
    return sourceCurrencyOnly
        ? t("searchFilter.shipping.sourceCurrencyHint", { currency })
        : t("search.shipping.maximumHint", { currency });
}

function destinationOptionValue(choice: ShippingDestinationChoice): string {
    return `${DESTINATION_PREFIX}${choice.key}`;
}

/**
 * Any country, then the account destinations (saved searches only), then every country by name
 * in the page language with its code.
 */
function buildCountryOptions(
    destinations: readonly ShippingDestinationChoice[],
    language: string,
    t: TFunction,
): PickerOption[] {
    const countries = listCountryCodes()
        .map((code) => ({ value: code, label: formatCountryName(code, language), detail: code }))
        .sort((left, right) => left.label.localeCompare(right.label, language));
    return [
        { value: ANY_COUNTRY, label: t("search.shipping.anyCountry") },
        ...destinations.map((choice) => {
            const name = formatCountryName(choice.country, language);
            return {
                value: destinationOptionValue(choice),
                label: choice.label,
                description: choice.searchLocation
                    ? t("searchFilter.shipping.destinationSearchLocation", { country: name })
                    : name,
                detail: choice.country,
            };
        }),
        ...countries,
    ];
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
 * group"). The country is always chosen here, never taken from the item location filter or the
 * browsing destination. Changes apply at once through the URL.
 */
export function ShippingFilter({ searchArgs, variant }: ShippingFilterProps) {
    const navigate = useNavigate({ from: "/$lng/search" });
    const setShipping = (next: ShippingSearch | undefined) =>
        navigate({ search: serializeSearchParams({ ...searchArgs, shipping: next }) });
    return (
        <ShippingFilterCard value={searchArgs.shipping} onReset={() => setShipping(undefined)}>
            <ShippingFilterFields
                value={searchArgs.shipping}
                variant={variant}
                onChange={(next) => setShipping(next)}
            />
        </ShippingFilterCard>
    );
}

/**
 * The delivery and pick-up controls, for the search page and the saved-search wizard (boards
 * "Search · Delivery & pick-up filter group" and "Search filters · Delivery & pick-up — wizard").
 * Country and maximum describe one advertised offer, so the maximum waits for a country; pick-up
 * is independent. A new maximum compares prices in any currency, converted; a predicate saved to
 * compare one source currency keeps doing so. Nothing is reported while a typed value is invalid.
 */
export function ShippingFilterFields({
    value: shipping,
    onChange,
    variant,
    destinations = [],
    destination,
    disabled = false,
    children,
}: ShippingFilterFieldsProps) {
    const { t, i18n } = useTranslation();
    const { preferences } = useUserPreferences();
    const country = shipping?.country;
    const pickup = shipping?.collectionOffered === true;
    const maximum = shipping?.maximumPerItem;

    const countryId = useId();
    const maximumId = useId();
    const maximumErrorId = useId();

    // Typed values stay local until they are valid; the parent holds the applied filter.
    const [maximumText, setMaximumText] = useState(() =>
        formatMaximumInput(maximum?.amount, maximum?.currency, i18n.language),
    );
    const [maximumError, setMaximumError] = useState<MaximumError | undefined>();
    // The maximum's currency starts as the display currency and is then kept with the maximum.
    const [currency, setCurrency] = useState<Currency>(maximum?.currency ?? preferences.currency);

    // Follow the applied filter when it changes elsewhere (a chip, "Reset all", back and forward).
    const maximumAmount = maximum?.amount;
    const maximumCurrency = maximum?.currency;
    useEffect(() => {
        setMaximumText(formatMaximumInput(maximumAmount, maximumCurrency, i18n.language));
        setMaximumError(undefined);
        if (maximumCurrency) setCurrency(maximumCurrency);
    }, [maximumAmount, maximumCurrency, i18n.language]);

    const applyMaximum = useDebouncedCallback((text: string, nextCurrency: Currency) => {
        const { amount, error } = parseMaximumInput(text, nextCurrency);
        setMaximumError(error);
        if (error || !country) return;
        if (amount === maximum?.amount && nextCurrency === maximum?.currency) return;
        onChange(
            editShippingSearch(shipping, {
                country,
                maximumPerItem:
                    amount === undefined ? undefined : { amount, currency: nextCurrency },
                pickup,
            }),
            destination,
        );
    }, INPUT_DELAY_MS);

    const { currencyOptions } = usePreferenceOptions();
    const countryOptions = useMemo(
        () => buildCountryOptions(destinations, i18n.language, t),
        [destinations, i18n.language, t],
    );

    const { fieldClass, controlTextClass, rowClass } = VARIANT_CLASSES[variant];
    const offerDisabled = !country;
    const countryName = country ? formatCountryName(country, i18n.language) : undefined;

    // The account destination is shown only while the country is still the one it gave.
    const shownDestination = destination?.country === country ? destination : undefined;
    const pickerValue = shownDestination
        ? destinationOptionValue(shownDestination)
        : (country ?? ANY_COUNTRY);

    const chooseCountry = (value: string) => {
        applyMaximum.cancel();
        const chosen = destinations.find((choice) => destinationOptionValue(choice) === value);
        const next = chosen?.country ?? parseCountryCode(value);
        if (!next) {
            // The maximum belongs to the country's offer.
            setMaximumError(undefined);
            onChange(withoutShippingOffer(shipping), undefined);
            return;
        }
        const typed = parseMaximumInput(maximumText, currency);
        onChange(
            editShippingSearch(shipping, {
                country: next,
                maximumPerItem:
                    typed.amount === undefined || typed.error
                        ? undefined
                        : { amount: typed.amount, currency },
                pickup,
            }),
            chosen,
        );
    };

    return (
        <div
            inert={disabled}
            aria-disabled={disabled || undefined}
            className={cn("flex flex-col gap-5 pt-1", disabled && "opacity-45 select-none")}
        >
            <div className="flex flex-col gap-2">
                <label htmlFor={countryId} className={LABEL_CLASS}>
                    {t("search.shipping.deliversTo")}
                </label>
                <OptionPicker
                    label={t("search.shipping.deliversTo")}
                    displayValue={countryName ?? t("search.shipping.anyCountry")}
                    value={pickerValue}
                    options={countryOptions}
                    search={{
                        label: t("common.countrySearch"),
                        placeholder: t("common.countrySearch"),
                        emptyMessage: t("common.countrySearchEmpty"),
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
                        <PickerTriggerContent
                            tag={
                                shownDestination
                                    ? t("searchFilter.shipping.fromDestination", {
                                          label: shownDestination.label,
                                      })
                                    : undefined
                            }
                        >
                            {countryName ?? t("search.shipping.anyCountry")}
                        </PickerTriggerContent>
                    }
                    onChange={chooseCountry}
                />
                {shownDestination && (
                    <p className="flex gap-2.5 rounded-md bg-surface-sunken px-3.5 py-3 text-meta text-ink-secondary">
                        <LockKeyhole
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0 text-ink-muted"
                            strokeWidth={1.8}
                        />
                        {t(
                            shownDestination.acceptance.kind === "ADDRESS"
                                ? "searchFilter.shipping.destinationNoteAddress"
                                : "searchFilter.shipping.destinationNotePreference",
                        )}
                    </p>
                )}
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
                        <OptionPicker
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
                            triggerContent={<PickerTriggerContent>{currency}</PickerTriggerContent>}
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
                    <p className={HINT_CLASS}>{maximumHint(shipping, currency, t)}</p>
                </div>
            </div>

            <label className={cn("flex cursor-pointer items-start gap-2.5", rowClass)}>
                <Checkbox
                    size="sm"
                    className="mt-1 shrink-0"
                    checked={pickup}
                    onCheckedChange={(checked) =>
                        onChange(
                            editShippingSearch(shipping, {
                                country,
                                maximumPerItem: maximum,
                                pickup: checked,
                            }),
                            destination,
                        )
                    }
                />
                <span className="flex flex-col gap-0.5">
                    <span className="text-body-sm text-ink">{t("search.shipping.pickup")}</span>
                    <span className={HINT_CLASS}>{t("search.shipping.pickupHint")}</span>
                </span>
            </label>
            {children}
        </div>
    );
}

/** The delivery group's collapsible card with its summary and reset. */
export function ShippingFilterCard({
    value,
    onReset,
    disabled,
    children,
}: {
    readonly value: ShippingSearch | undefined;
    readonly onReset: () => void;
    readonly disabled?: boolean;
    readonly children: ReactNode;
}) {
    const { t, i18n } = useTranslation();
    return (
        <FilterCard
            title={t("search.shipping.title")}
            summary={summarizeShippingFilter(value, i18n.language, t)}
            active={value !== undefined}
            onReset={onReset}
            resetTooltip={t("search.shipping.reset")}
            disabled={disabled}
        >
            {children}
        </FilterCard>
    );
}

/** A picker trigger's value with the field's chevron, as on the other filter fields. */
function PickerTriggerContent({
    children,
    tag,
}: {
    readonly children: ReactNode;
    readonly tag?: string;
}) {
    return (
        <>
            <span className="min-w-0 flex-1 truncate">{children}</span>
            {tag && (
                <span className="max-w-[45%] shrink-0 truncate font-mono text-tag text-ink-muted uppercase">
                    {tag}
                </span>
            )}
            <ChevronDown
                aria-hidden="true"
                className="size-3.5 shrink-0 text-ink-muted"
                strokeWidth={1.8}
            />
        </>
    );
}
