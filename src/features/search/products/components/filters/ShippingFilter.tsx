import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, Info } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDebouncedCallback } from "use-debounce";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Radio } from "@/components/ui/radio.tsx";
import { CURRENCIES, type Currency } from "@/data/internal/common/Currency.ts";
import {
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
    type ShippingSearchInterpretation,
    validateShippingSearch,
} from "@/data/internal/shipping/ShippingSearch.ts";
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
const INPUT_DELAY_MS = 500;

type Variant = "sidebar" | "sheet";
type MaximumError = "number" | "decimals";

type ShippingFilterProps = {
    readonly searchArgs: SearchFilterArguments;
    readonly variant: Variant;
};

/** A predicate with every member set as given, or `undefined` when it selects nothing. */
function buildShipping(parts: {
    readonly country?: ShippingSearch["country"];
    readonly service?: string;
    readonly maximumPerItem?: ShippingSearch["maximumPerItem"];
    readonly interpretation: ShippingSearchInterpretation;
    readonly pickup: boolean;
}): ShippingSearch | undefined {
    const offer = parts.country !== undefined;
    const maximum = offer ? parts.maximumPerItem : undefined;
    const search: ShippingSearch = {
        ...(offer ? { country: parts.country } : {}),
        referenceRelease: GEOGRAPHIC_REFERENCE_RELEASE,
        interpretation: maximum ? parts.interpretation : "WHOLE_COUNTRY_PER_ITEM_V1",
        ...(offer && parts.service ? { service: parts.service } : {}),
        ...(maximum ? { maximumPerItem: maximum } : {}),
        ...(parts.pickup ? { collectionOffered: true as const } : {}),
    };
    return validateShippingSearch(search) === undefined ? search : undefined;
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
 * group"). Country, maximum and service describe one advertised offer, so the maximum and service
 * wait for a country; pick-up is independent. The country is always chosen here, never taken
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
    const serviceId = useId();
    const serviceHintId = useId();
    const compareName = useId();

    // Typed values stay local until they are valid; the URL holds the applied filter.
    const [maximumText, setMaximumText] = useState(() =>
        formatMaximumInput(maximum?.amount, maximum?.currency, i18n.language),
    );
    const [maximumError, setMaximumError] = useState<MaximumError | undefined>();
    // The maximum's currency starts as the display currency and is then kept with the maximum.
    const [currency, setCurrency] = useState<Currency>(maximum?.currency ?? preferences.currency);
    const [interpretation, setInterpretation] = useState<ShippingSearchInterpretation>(
        shipping?.interpretation ?? "WHOLE_COUNTRY_PER_ITEM_V1",
    );
    const [serviceText, setServiceText] = useState(shipping?.service ?? "");

    // Follow the URL when the filter changes elsewhere (a chip, "Reset all", back and forward).
    const maximumAmount = maximum?.amount;
    const maximumCurrency = maximum?.currency;
    const appliedInterpretation = shipping?.interpretation;
    useEffect(() => {
        setMaximumText(formatMaximumInput(maximumAmount, maximumCurrency, i18n.language));
        setMaximumError(undefined);
        if (maximumCurrency) setCurrency(maximumCurrency);
    }, [maximumAmount, maximumCurrency, i18n.language]);
    useEffect(() => {
        if (appliedInterpretation && maximumAmount !== undefined) {
            setInterpretation(appliedInterpretation);
        }
    }, [appliedInterpretation, maximumAmount]);
    useEffect(() => setServiceText(shipping?.service ?? ""), [shipping?.service]);

    const setShipping = (next: ShippingSearch | undefined) => {
        navigate({ search: serializeSearchParams({ ...searchArgs, shipping: next }) });
    };

    const apply = (changes: {
        readonly country?: ShippingSearch["country"] | null;
        readonly service?: string;
        readonly maximumPerItem?: ShippingSearch["maximumPerItem"] | null;
        readonly interpretation?: ShippingSearchInterpretation;
        readonly pickup?: boolean;
    }) => {
        setShipping(
            buildShipping({
                country: changes.country === null ? undefined : (changes.country ?? country),
                service: changes.service ?? shipping?.service,
                maximumPerItem:
                    changes.maximumPerItem === null
                        ? undefined
                        : (changes.maximumPerItem ?? maximum),
                interpretation: changes.interpretation ?? interpretation,
                pickup: changes.pickup ?? pickup,
            }),
        );
    };

    const applyMaximum = useDebouncedCallback(
        (
            text: string,
            nextCurrency: Currency,
            nextInterpretation: ShippingSearchInterpretation,
        ) => {
            const { amount, error } = parseMaximumInput(text, nextCurrency);
            setMaximumError(error);
            if (error || !country) return;
            if (
                amount === maximum?.amount &&
                nextCurrency === maximum?.currency &&
                nextInterpretation === shipping?.interpretation
            ) {
                return;
            }
            apply({
                maximumPerItem: amount === undefined ? null : { amount, currency: nextCurrency },
                interpretation: nextInterpretation,
            });
        },
        INPUT_DELAY_MS,
    );

    const applyService = useDebouncedCallback((text: string) => {
        const service = text.trim();
        if (!country || service === (shipping?.service ?? "")) return;
        setShipping(
            buildShipping({
                country,
                service: service || undefined,
                maximumPerItem: maximum,
                interpretation,
                pickup,
            }),
        );
    }, INPUT_DELAY_MS);

    const countryOptions = useMemo(
        () =>
            listCountryCodes()
                .map((code) => ({ code, name: formatCountryName(code, i18n.language) }))
                .sort((left, right) => left.name.localeCompare(right.name, i18n.language)),
        [i18n.language],
    );

    const fieldClass = cn(
        "flex items-center rounded-md bg-surface-raised shadow-field has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-3 has-focus-visible:outline-brass",
        sheet ? "h-12" : "h-10",
    );
    const controlTextClass = sheet ? "text-body" : "text-body-sm";
    const offerDisabled = !country;

    const resetAll = () => {
        applyMaximum.cancel();
        applyService.cancel();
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
                    <SelectField className={fieldClass}>
                        <select
                            id={countryId}
                            value={country ?? ANY_COUNTRY}
                            onChange={(event) => {
                                applyMaximum.cancel();
                                applyService.cancel();
                                const next = parseCountryCode(event.target.value);
                                if (!next) {
                                    // Service and maximum belong to the country's offer.
                                    setMaximumError(undefined);
                                    setShipping(withoutShippingOffer(shipping));
                                    return;
                                }
                                const typed = parseMaximumInput(maximumText, currency);
                                const service = serviceText.trim();
                                setShipping(
                                    buildShipping({
                                        country: next,
                                        service: service || undefined,
                                        maximumPerItem:
                                            typed.amount === undefined || typed.error
                                                ? undefined
                                                : { amount: typed.amount, currency },
                                        interpretation,
                                        pickup,
                                    }),
                                );
                            }}
                            className={cn(
                                "h-full w-full cursor-pointer appearance-none border-0 bg-transparent pr-8 pl-3 outline-none",
                                controlTextClass,
                                country ? "text-ink" : "text-ink-secondary",
                            )}
                        >
                            <option value={ANY_COUNTRY}>{t("search.shipping.anyCountry")}</option>
                            {countryOptions.map((option) => (
                                <option key={option.code} value={option.code}>
                                    {option.name}
                                </option>
                            ))}
                        </select>
                    </SelectField>
                </div>

                <div
                    inert={offerDisabled}
                    aria-disabled={offerDisabled || undefined}
                    className={cn("flex flex-col gap-5", offerDisabled && "opacity-45 select-none")}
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
                                        applyMaximum(event.target.value, currency, interpretation);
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
                            <SelectField className={fieldClass}>
                                <select
                                    aria-label={t("search.shipping.currencyLabel")}
                                    value={currency}
                                    onChange={(event) => {
                                        const next = event.target.value as Currency;
                                        setCurrency(next);
                                        applyMaximum(maximumText, next, interpretation);
                                        applyMaximum.flush();
                                    }}
                                    className={cn(
                                        "h-full w-full cursor-pointer appearance-none border-0 bg-transparent pr-8 pl-3 text-ink outline-none",
                                        controlTextClass,
                                    )}
                                >
                                    {CURRENCIES.map((code) => (
                                        <option key={code} value={code}>
                                            {code}
                                        </option>
                                    ))}
                                </select>
                            </SelectField>
                        </div>
                        {maximumError && (
                            <p id={maximumErrorId} className="text-meta text-oxblood">
                                {maximumError === "number"
                                    ? t("search.shipping.validation.number")
                                    : currencyMinorUnitDigits(currency) === 0
                                      ? t("search.shipping.validation.wholeAmounts", { currency })
                                      : t("search.shipping.validation.decimals", {
                                            count: currencyMinorUnitDigits(currency),
                                            currency,
                                        })}
                            </p>
                        )}
                        <fieldset className="mt-1 flex min-w-0 flex-col">
                            <legend className="sr-only">{t("search.shipping.compareLabel")}</legend>
                            <CompareOption
                                name={compareName}
                                checked={interpretation === "WHOLE_COUNTRY_PER_ITEM_V1"}
                                onSelect={() => {
                                    setInterpretation("WHOLE_COUNTRY_PER_ITEM_V1");
                                    applyMaximum(
                                        maximumText,
                                        currency,
                                        "WHOLE_COUNTRY_PER_ITEM_V1",
                                    );
                                    applyMaximum.flush();
                                }}
                                label={t("search.shipping.compareListed", { currency })}
                                hint={t("search.shipping.compareListedHint")}
                                sheet={sheet}
                            />
                            <CompareOption
                                name={compareName}
                                checked={interpretation === "WHOLE_COUNTRY_PER_ITEM_FX_V1"}
                                onSelect={() => {
                                    setInterpretation("WHOLE_COUNTRY_PER_ITEM_FX_V1");
                                    applyMaximum(
                                        maximumText,
                                        currency,
                                        "WHOLE_COUNTRY_PER_ITEM_FX_V1",
                                    );
                                    applyMaximum.flush();
                                }}
                                label={t("search.shipping.compareConverted", { currency })}
                                hint={t("search.shipping.compareConvertedHint")}
                                sheet={sheet}
                            />
                        </fieldset>
                    </div>

                    <div className="flex flex-col gap-2">
                        <label htmlFor={serviceId} className={LABEL_CLASS}>
                            {t("search.shipping.service")}{" "}
                            <span className="text-ink-muted">{t("search.shipping.optional")}</span>
                        </label>
                        <span className={cn(fieldClass, "px-3")}>
                            <input
                                id={serviceId}
                                type="text"
                                autoComplete="off"
                                spellCheck={false}
                                placeholder={t("search.shipping.servicePlaceholder")}
                                value={serviceText}
                                aria-describedby={serviceHintId}
                                onChange={(event) => {
                                    setServiceText(event.target.value);
                                    applyService(event.target.value);
                                }}
                                onBlur={() => applyService.flush()}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" && !isImeConfirm(event)) {
                                        event.preventDefault();
                                        applyService.flush();
                                    }
                                }}
                                className={cn(
                                    "w-full border-0 bg-transparent text-ink outline-none placeholder:text-ink-placeholder",
                                    controlTextClass,
                                )}
                            />
                        </span>
                        <p id={serviceHintId} className={HINT_CLASS}>
                            {t("search.shipping.serviceHint")}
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
                        onCheckedChange={(checked) => apply({ pickup: checked })}
                    />
                    <span className="flex flex-col gap-0.5">
                        <span className="text-body-sm text-ink">{t("search.shipping.pickup")}</span>
                        <span className={HINT_CLASS}>{t("search.shipping.pickupHint")}</span>
                    </span>
                </label>

                <p className={cn(HINT_CLASS, "flex items-start gap-1.5")}>
                    <Info
                        aria-hidden="true"
                        className="mt-0.5 size-3.5 shrink-0"
                        strokeWidth={1.8}
                    />
                    <span>{t("search.shipping.explanation")}</span>
                </p>
            </div>
        </FilterCard>
    );
}

function SelectField({
    className,
    children,
}: {
    readonly className: string;
    readonly children: ReactNode;
}) {
    return (
        <span className={cn(className, "relative")}>
            {children}
            <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 size-3.5 text-ink-muted"
                strokeWidth={1.8}
            />
        </span>
    );
}

function CompareOption({
    name,
    checked,
    onSelect,
    label,
    hint,
    sheet,
}: {
    readonly name: string;
    readonly checked: boolean;
    readonly onSelect: () => void;
    readonly label: string;
    readonly hint: string;
    readonly sheet: boolean;
}) {
    return (
        <label
            className={cn(
                "flex cursor-pointer items-start gap-2.5 py-1.5",
                sheet ? "min-h-11" : "min-h-8",
            )}
        >
            <Radio
                size="sm"
                name={name}
                className="mt-1 shrink-0"
                checked={checked}
                onChange={(event) => {
                    if (event.target.checked) onSelect();
                }}
            />
            <span className="flex flex-col gap-0.5">
                <span className="text-body-sm text-ink">{label}</span>
                <span className="text-meta text-ink-muted">{hint}</span>
            </span>
        </label>
    );
}
