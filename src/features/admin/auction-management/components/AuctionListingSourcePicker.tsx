import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDebounce } from "use-debounce";
import { ADMIN_PANEL_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import {
    PickedEntity,
    PickerResults,
    PickerSearchField,
} from "@/features/admin/common/components/AdminEntityPicker.tsx";
import type { AdminListingSourceSummary } from "@/data/internal/listing-source/AdminListingSource.ts";
import { cn } from "@/lib/utils.ts";
import { useAdminAuctionListingSources } from "../api/useAdminAuctions.ts";
import { FIELD_ERROR_CLASS, FIELD_LABEL_CLASS } from "@/components/ui/field.tsx";

const SEARCH_DEBOUNCE_MS = 350;

/**
 * Chooses the auction's listing source (board "Admin · States", pickers): a search over names,
 * slugs and IDs with selectable results; the choice shows as a ringed card with Clear selection.
 */
export function AuctionListingSourcePicker({
    value,
    onChange,
    error,
}: {
    readonly value: AdminListingSourceSummary | undefined;
    readonly onChange: (source: AdminListingSourceSummary | undefined) => void;
    /** A translation key. */
    readonly error?: string;
}) {
    const { t } = useTranslation();
    const searchInput = useRef<HTMLInputElement>(null);
    const [search, setSearch] = useState("");
    const [debouncedSearch] = useDebounce(search.trim(), SEARCH_DEBOUNCE_MS);
    const [focusSearch, setFocusSearch] = useState(false);

    useEffect(() => {
        if (focusSearch && !value) {
            searchInput.current?.focus();
            setFocusSearch(false);
        }
    }, [focusSearch, value]);

    return (
        <div className="flex flex-col gap-2">
            <span
                id="auction-source-label"
                className={FIELD_LABEL_CLASS}
                data-error={error ? "true" : undefined}
            >
                {t("adminAuctions.fields.source")}
            </span>
            {value ? (
                <PickedEntity
                    ground="raised"
                    action="clear"
                    actionLabel={t("adminAuctions.actions.clearSource")}
                    onChange={() => {
                        onChange(undefined);
                        setFocusSearch(true);
                    }}
                >
                    <ListingSourceDescription source={value} />
                </PickedEntity>
            ) : (
                <div className={cn(ADMIN_PANEL_CLASS, "flex flex-col gap-4 p-5 sm:p-6")}>
                    <PickerSearchField
                        inputRef={searchInput}
                        id="auction-source-search"
                        aria-label={t("adminAuctions.sourceSearch.label")}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? "auction-source-error" : undefined}
                        placeholder={t("adminAuctions.sourceSearch.placeholder")}
                        value={search}
                        onChange={(event) => setSearch(event.currentTarget.value)}
                    />
                    {search.trim() !== "" && (
                        <ListingSourceResults
                            search={search.trim()}
                            debouncedSearch={debouncedSearch}
                            onSelect={onChange}
                        />
                    )}
                </div>
            )}
            {error && (
                <p id="auction-source-error" className={FIELD_ERROR_CLASS}>
                    {t(error)}
                </p>
            )}
        </div>
    );
}

function ListingSourceResults({
    search,
    debouncedSearch,
    onSelect,
}: {
    readonly search: string;
    readonly debouncedSearch: string;
    readonly onSelect: (source: AdminListingSourceSummary) => void;
}) {
    const { t } = useTranslation();
    const sourceSearch = useAdminAuctionListingSources(debouncedSearch);
    const sources = sourceSearch.data?.pages.flatMap((page) => page.items) ?? [];

    return (
        <PickerResults
            search={{
                items: sources,
                // Results for an older search term must never be offered for the current one.
                settling: sourceSearch.isPending || debouncedSearch !== search,
                error: sourceSearch.error?.message,
                onRetry: () => void sourceSearch.refetch(),
                hasNextPage: sourceSearch.hasNextPage,
                isFetchingNextPage: sourceSearch.isFetchingNextPage,
                fetchNextPage: () => void sourceSearch.fetchNextPage(),
            }}
            label={t("adminAuctions.sourceSearch.matches")}
            loadingText={t("adminAuctions.sourceSearch.searching")}
            emptyText={t("adminAuctions.sourceSearch.none")}
            loadMoreLabel={t("adminAuctions.sourceSearch.loadMore")}
            selectLabel={t("adminAuctions.sourceSearch.select")}
            getKey={(source) => source.listingSourceId}
            renderItem={(source) => <ListingSourceDescription source={source} />}
            onPick={onSelect}
        />
    );
}

/** Shows the operator too, because text searches also match operator names and slugs. */
function ListingSourceDescription({ source }: { readonly source: AdminListingSourceSummary }) {
    const { t } = useTranslation();
    return (
        <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-body-sm font-medium break-words">{source.name}</span>
            <span className="text-meta text-ink-secondary">
                {t("adminAuctions.sourceSearch.operatedBy", { name: source.operator.name })} ·{" "}
                <code className="font-mono text-meta break-all">
                    {source.listingSourceId} · {source.listingSourceSlugId}
                </code>
            </span>
        </span>
    );
}
