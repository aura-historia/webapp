import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button.tsx";
import { withoutShippingService } from "@/data/internal/search/SearchShipping.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import type { ShippingDestinationChoice } from "@/features/saved-searches/lib/savedSearchShipping.ts";
import {
    ShippingFilterCard,
    ShippingFilterFields,
} from "@/features/search/products/components/filters/ShippingFilter.tsx";

type Props = {
    /** The predicate the controls show; `undefined` for none. */
    readonly value: ShippingSearch | undefined;
    /** A stored predicate this app cannot show: it is kept unless removed. */
    readonly unsupported: boolean;
    readonly destinations: readonly ShippingDestinationChoice[];
    readonly destination: ShippingDestinationChoice | undefined;
    readonly onChange: (
        next: ShippingSearch | undefined,
        destination: ShippingDestinationChoice | undefined,
    ) => void;
    /** Why the last save could not use the chosen account destination. */
    readonly problem?: string;
    /** On a plan that cannot save delivery criteria: readable but unusable. */
    readonly disabled?: boolean;
};

/**
 * The wizard's delivery and pick-up group under the Location step (board "Search filters ·
 * Delivery & pick-up — wizard step 3"): the search page's controls plus the account's addresses
 * and search location as countries. Only the country is saved; later address or search-location
 * changes never move it. A stored service or a predicate the app cannot show stays as saved
 * until it is removed.
 */
export function SearchFilterShippingSection({
    value,
    unsupported,
    destinations,
    destination,
    onChange,
    problem,
    disabled = false,
}: Props) {
    const { t } = useTranslation();

    return (
        <div className="flex max-w-[560px] flex-col gap-3">
            <ShippingFilterCard
                value={value}
                onReset={() => onChange(undefined, undefined)}
                disabled={disabled}
            >
                {unsupported ? (
                    <div className="flex flex-col items-start gap-3 rounded-lg bg-surface-sunken px-[18px] py-4">
                        <p className="text-body-sm text-ink-secondary">
                            {t("searchFilter.shipping.unsupportedEdit")}
                        </p>
                        {!disabled && (
                            <Button
                                onClick={() => onChange(undefined, undefined)}
                                variant="secondary"
                                className="px-[18px]"
                            >
                                {t("searchFilter.shipping.remove")}
                            </Button>
                        )}
                    </div>
                ) : (
                    <ShippingFilterFields
                        value={value}
                        onChange={onChange}
                        variant="sheet"
                        destinations={destinations}
                        destination={destination}
                        disabled={disabled}
                    >
                        {value?.service !== undefined && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-sunken px-3.5 py-3">
                                <p className="text-meta text-ink-secondary">
                                    {t("searchFilter.shipping.serviceKept", {
                                        service: value.service,
                                    })}
                                </p>
                                <Button
                                    onClick={() =>
                                        onChange(withoutShippingService(value), destination)
                                    }
                                    variant="secondary"
                                    className="px-[18px]"
                                >
                                    {t("searchFilter.shipping.removeService")}
                                </Button>
                            </div>
                        )}
                        {problem && (
                            <p role="alert" className="text-meta text-oxblood">
                                {problem}
                            </p>
                        )}
                    </ShippingFilterFields>
                )}
            </ShippingFilterCard>
            <p className="text-meta text-ink-muted">{t("searchFilter.shipping.matchingNote")}</p>
        </div>
    );
}
