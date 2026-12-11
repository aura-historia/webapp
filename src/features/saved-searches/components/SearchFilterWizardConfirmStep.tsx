import { useTranslation } from "react-i18next";
import { useFormContext } from "react-hook-form";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import type { FilterSchema } from "@/features/search/common/lib/filterForm.ts";
import { SearchFilterSummary } from "@/features/saved-searches/components/SearchFilterSummary.tsx";
import type { PreviewGeography } from "@/features/saved-searches/api/useSearchFilterPreviewProducts.ts";
import { SearchFilterPreviewResults } from "@/features/saved-searches/components/SearchFilterPreviewResults.tsx";
import type { SearchFilterLocationInput } from "@/features/saved-searches/hooks/useSearchFilterCriteria.ts";

type Props = {
    readonly name: string;
    readonly filters: SearchFilterArguments;
    readonly enhancedSearchDescription?: string;
    /** Jumps back to the step that sets a summary row. */
    readonly onChangeStep?: (step: number) => void;
    /** The location the filter will hold after saving. */
    readonly location?: SearchFilterLocationInput;
    /**
     * The geography the preview sends: the save's, `waiting` while its starting point cannot be
     * used, `unsupported` for a kept predicate the app cannot send.
     */
    readonly preview?: PreviewGeography | "waiting" | "unsupported";
    /** The delivery predicate the preview sends; `unsupported` holds the preview back. */
    readonly previewShipping?: ShippingSearch | "unsupported";
};

export function SearchFilterWizardConfirmStep({
    name,
    filters,
    enhancedSearchDescription,
    onChangeStep,
    location,
    preview: previewGeography,
    previewShipping,
}: Props) {
    const { t } = useTranslation();
    const previewSearch = {
        ...filters,
        enhancedSearchDescription: enhancedSearchDescription || undefined,
    };
    // Raw form values — reflect exactly what the user has checked (incl. "all selected"),
    // without waiting for SearchFilterFormProvider's debounce to sync them into `filters`.
    const formValues = useFormContext<FilterSchema>().watch();
    return (
        <div className="flex flex-col gap-7">
            <SearchFilterSummary
                name={name}
                search={filters}
                availability={formValues.availability}
                location={location}
                onChangeStep={onChangeStep}
            />
            <section aria-labelledby="saved-search-preview-heading" className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                    <h4
                        id="saved-search-preview-heading"
                        className="font-serif text-question font-normal"
                    >
                        {t("searchFilters.preview.title")}
                    </h4>
                    <p className="text-meta text-ink-muted">
                        {t("searchFilters.preview.description")}
                    </p>
                </div>
                <SearchFilterPreviewResults
                    search={previewSearch}
                    preview={previewGeography}
                    shipping={previewShipping}
                />
            </section>
        </div>
    );
}
