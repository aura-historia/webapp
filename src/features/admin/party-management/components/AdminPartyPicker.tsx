import { Link } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PartyIdentity } from "@/data/internal/party/Party.ts";
import { useAdminParties } from "../api/useAdminParties.ts";
import { Button } from "@/components/ui/button.tsx";
import {
    EntityDescription,
    PickedEntity,
    PickerResults,
    PickerSearchField,
    PickerState,
} from "@/features/admin/common/components/AdminEntityPicker.tsx";
import { FIELD_LABEL_CLASS } from "@/components/ui/field.tsx";

type SelectedParty = PartyIdentity & { readonly name: string };

/**
 * Selects an existing canonical Party identity (board "Admin · States", pickers); free text never
 * creates a record.
 */
export function AdminPartyPicker({
    onSelect,
}: {
    readonly onSelect: (identity?: PartyIdentity) => void;
}) {
    const { t } = useTranslation();
    const inputId = useId();
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState<SelectedParty>();
    const [focusSearch, setFocusSearch] = useState(false);
    const searchInput = useRef<HTMLInputElement>(null);
    const hasQuery = query.trim().length > 0;
    const partiesQuery = useAdminParties(hasQuery ? { query } : {}, hasQuery);
    const parties = partiesQuery.data?.pages.flatMap((page) => page.items) ?? [];

    useEffect(() => {
        if (focusSearch && !selected) {
            searchInput.current?.focus();
            setFocusSearch(false);
        }
    }, [focusSearch, selected]);

    if (selected) {
        return (
            <div className="flex flex-col gap-2">
                <span className={FIELD_LABEL_CLASS}>{t("adminParties.picker.label")}</span>
                <PickedEntity
                    actionLabel={t("adminParties.picker.change")}
                    onChange={() => {
                        setSelected(undefined);
                        setFocusSearch(true);
                        onSelect(undefined);
                    }}
                >
                    <EntityDescription
                        name={selected.name}
                        meta={
                            <code className="font-mono text-[11px]">
                                {selected.partyId} · {selected.partySlugId}
                            </code>
                        }
                    />
                </PickedEntity>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <label htmlFor={inputId} className={FIELD_LABEL_CLASS}>
                {t("adminParties.picker.label")}
            </label>
            <PickerSearchField
                inputRef={searchInput}
                id={inputId}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
            />
            {hasQuery ? (
                <PickerResults
                    search={{
                        items: parties,
                        settling: partiesQuery.isPending,
                        error: partiesQuery.error ? t("adminParties.picker.failed") : undefined,
                        onRetry: () => void partiesQuery.refetch(),
                        hasNextPage: partiesQuery.hasNextPage,
                        isFetchingNextPage: partiesQuery.isFetchingNextPage,
                        fetchNextPage: () => void partiesQuery.fetchNextPage(),
                    }}
                    loadingText={t("adminParties.picker.loading")}
                    emptyText={t("adminParties.picker.noMatches")}
                    emptyAction={
                        <Button variant="secondary" size="xs" asChild>
                            <Link to="/$lng/admin/parties" from="/$lng" params={true}>
                                <span className="text-box-cap">
                                    {t("adminParties.picker.openOrganizations")}
                                </span>
                            </Link>
                        </Button>
                    }
                    loadMoreLabel={t("adminParties.list.loadMore")}
                    selectLabel={t("adminParties.picker.select")}
                    getKey={(party) => party.partyId}
                    renderItem={(party) => (
                        <EntityDescription
                            name={party.name}
                            meta={[
                                party.partyId,
                                party.partySlugId,
                                party.contact.phone,
                                party.contact.email,
                            ]
                                .filter(Boolean)
                                .join(" · ")}
                        />
                    )}
                    onPick={(party) => {
                        setSelected({
                            partyId: party.partyId,
                            partySlugId: party.partySlugId,
                            name: party.name,
                        });
                        onSelect({ partyId: party.partyId, partySlugId: party.partySlugId });
                    }}
                />
            ) : (
                <PickerState>{t("adminParties.filters.query")}</PickerState>
            )}
        </div>
    );
}
