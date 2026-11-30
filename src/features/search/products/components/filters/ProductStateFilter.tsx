import { useId, useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
    LISTING_AVAILABILITY_TRANSLATION_KEYS,
    SEARCHABLE_LISTING_AVAILABILITIES,
    type SearchableListingAvailability,
} from "@/data/internal/product/ListingAvailability.ts";
import { FilterCard } from "@/features/search/common/components/filters/FilterCard.tsx";
import type { FilterSchema } from "@/features/search/common/lib/filterForm.ts";
import { useFilterNavigation } from "@/features/search/products/hooks/useFilterNavigation.ts";
import { cn, withoutValue, withValue } from "@/lib/utils.ts";
import { Checkbox } from "@/components/ui/checkbox.tsx";

/**
 * Only states search can still return are offered: out-of-stock, unavailable and sold-out listings
 * are no longer part of search, so filtering for them would be redundant and misleading. The states
 * most searches care about come first; the rest open with "Show all".
 */
const PRIMARY_AVAILABILITIES: readonly SearchableListingAvailability[] = [
    "AVAILABLE",
    "IN_STOCK",
    "LIMITED_AVAILABILITY",
    "RESERVED",
];
const ORDERED_AVAILABILITIES: readonly SearchableListingAvailability[] = [
    ...PRIMARY_AVAILABILITIES,
    ...SEARCHABLE_LISTING_AVAILABILITIES.filter((value) => !PRIMARY_AVAILABILITIES.includes(value)),
];

export function ProductStateFilter() {
    const { control } = useFormContext<FilterSchema>();
    const { t } = useTranslation();
    const resetAndNavigate = useFilterNavigation();
    const [showAll, setShowAll] = useState(false);
    const listId = useId();
    const selected = useWatch({ control, name: "availability" }) ?? [];
    const total = SEARCHABLE_LISTING_AVAILABILITIES.length;
    const allSelected = selected.length === total;
    const visible = showAll ? ORDERED_AVAILABILITIES : PRIMARY_AVAILABILITIES;

    return (
        <FilterCard
            title={t("search.filter.availability")}
            summary={
                allSelected
                    ? t("search.filter.allSelected")
                    : t("search.filter.selectedOf", { selected: selected.length, total })
            }
            resetTooltip={t("search.filter.resetTooltip.availability")}
            onReset={() => resetAndNavigate("availability")}
            active={!allSelected}
        >
            <div id={listId} className="flex flex-col">
                {visible.map((availability) => (
                    <Controller
                        key={availability}
                        name="availability"
                        control={control}
                        render={({ field }) => {
                            const isChecked = field.value?.includes(availability) ?? false;
                            const isLastSelected = field.value?.length === 1 && isChecked;
                            return (
                                <label
                                    className={cn(
                                        "flex min-h-11 cursor-pointer items-center gap-2.5 text-body-sm leading-snug lg:min-h-9",
                                        isChecked ? "text-ink" : "text-ink-muted",
                                    )}
                                >
                                    <Checkbox
                                        size="sm"
                                        checked={isChecked}
                                        aria-disabled={isLastSelected || undefined}
                                        onChange={(event) => {
                                            if (isLastSelected) return;
                                            field.onChange(
                                                event.target.checked
                                                    ? withValue(field.value, availability)
                                                    : withoutValue(field.value, availability),
                                            );
                                        }}
                                    />
                                    {t(LISTING_AVAILABILITY_TRANSLATION_KEYS[availability])}
                                </label>
                            );
                        }}
                    />
                ))}
                <button
                    type="button"
                    aria-controls={listId}
                    aria-expanded={showAll}
                    onClick={() => setShowAll((value) => !value)}
                    className={cn(
                        "min-h-9 cursor-pointer self-start text-meta font-medium text-ink underline decoration-line-strong underline-offset-3 hover:text-brass-ink",
                        "focus-ring",
                    )}
                >
                    {showAll
                        ? t("search.filter.showFewer")
                        : t("search.filter.showAll", { count: total })}
                </button>
            </div>
        </FilterCard>
    );
}
