import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { PickerOption } from "@/components/common/OptionPicker.tsx";
import { CURRENCIES, CURRENCY_SYMBOLS } from "@/data/internal/common/Currency.ts";
import { LANGUAGES } from "@/data/internal/common/Language.ts";
import { UNIT_SYSTEMS, type UnitSystem } from "@/data/internal/common/UnitSystem.ts";

const UNIT_DETAILS: Record<UnitSystem, string> = {
    METRIC: "cm · kg",
    IMPERIAL: "in · lb",
};

/** Language, currency and unit options for the preference fields, in the current language. */
export function usePreferenceOptions() {
    const { t, i18n } = useTranslation();

    const languageOptions = useMemo<PickerOption[]>(
        () =>
            LANGUAGES.map((language) => ({
                value: language,
                label: t(`auth.languages.${language}`),
                detail: language,
            })),
        [t],
    );

    const currencyOptions = useMemo<PickerOption[]>(() => {
        const currencyNames = new Intl.DisplayNames([i18n.language], { type: "currency" });
        return CURRENCIES.map((currency) => ({
            value: currency,
            code: currency,
            label: currencyNames.of(currency) ?? currency,
            detail: CURRENCY_SYMBOLS[currency],
        }));
    }, [i18n.language]);

    const unitOptions = useMemo<PickerOption[]>(
        () =>
            UNIT_SYSTEMS.map((unitSystem) => ({
                value: unitSystem,
                label: t(`auth.unitSystems.${unitSystem}`),
                detail: UNIT_DETAILS[unitSystem],
            })),
        [t],
    );

    return { languageOptions, currencyOptions, unitOptions };
}
