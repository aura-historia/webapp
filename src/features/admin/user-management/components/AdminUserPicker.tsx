import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDebounce } from "use-debounce";
import type { AdminUserSummary } from "@/data/internal/admin/AdminUser.ts";
import { useAdminUsers } from "../api/useAdminUsers.ts";
import {
    EntityDescription,
    PickedEntity,
    PickerResults,
    PickerSearchField,
    PickerState,
} from "@/features/admin/common/components/AdminEntityPicker.tsx";
import { FIELD_LABEL_CLASS } from "@/components/ui/field.tsx";

const SEARCH_DEBOUNCE_MS = 350;

export type AdminUserIdentity = Pick<
    AdminUserSummary,
    "userId" | "email" | "firstName" | "lastName"
>;

/** The name, or the email when the account has none. */
export function adminUserDisplayName(user: {
    readonly email: string;
    readonly firstName?: string | null;
    readonly lastName?: string | null;
}): string {
    return [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
}

/**
 * Selects an existing user account by search (board "Admin · States", pickers); free text is never
 * sent as a user ID.
 */
export function AdminUserPicker({
    id,
    label,
    onSelect,
    disabled = false,
}: {
    readonly id: string;
    readonly label: string;
    readonly onSelect: (user?: AdminUserIdentity) => void;
    readonly disabled?: boolean;
}) {
    const { t } = useTranslation();
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState<AdminUserIdentity>();
    const searchInput = useRef<HTMLInputElement>(null);
    const [focusSearch, setFocusSearch] = useState(false);
    const trimmedQuery = query.trim();
    const [debouncedQuery] = useDebounce(trimmedQuery, SEARCH_DEBOUNCE_MS);
    // A lookup lists matches alphabetically, not by the directory's newest-first default.
    const usersQuery = useAdminUsers(
        { sort: "name", order: "asc", query: debouncedQuery },
        debouncedQuery.length > 0,
    );
    const users = usersQuery.data?.pages.flatMap((page) => page.items) ?? [];

    useEffect(() => {
        if (focusSearch && !selected) {
            searchInput.current?.focus();
            setFocusSearch(false);
        }
    }, [focusSearch, selected]);

    if (selected) {
        const name = adminUserDisplayName(selected);
        return (
            <div className="flex flex-col gap-2">
                <span className={FIELD_LABEL_CLASS}>{label}</span>
                <PickedEntity
                    aria-label={t("adminUsers.picker.selected")}
                    actionLabel={t("adminUsers.picker.change")}
                    disabled={disabled}
                    onChange={() => {
                        setSelected(undefined);
                        setFocusSearch(true);
                        onSelect(undefined);
                    }}
                >
                    <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-body-sm font-medium break-words">{name}</span>
                        {name !== selected.email && (
                            <span className="text-meta break-all text-ink-secondary">
                                {selected.email}
                            </span>
                        )}
                        <code className="font-mono text-meta break-all text-ink-secondary">
                            {selected.userId}
                        </code>
                    </span>
                </PickedEntity>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <label htmlFor={id} className={FIELD_LABEL_CLASS}>
                {label}
            </label>
            <PickerSearchField
                inputRef={searchInput}
                id={id}
                value={query}
                disabled={disabled}
                onChange={(event) => setQuery(event.target.value)}
            />
            {trimmedQuery ? (
                <PickerResults
                    search={{
                        items: users,
                        // Results for an older search term must never be offered for the current one.
                        settling: usersQuery.isPending || debouncedQuery !== trimmedQuery,
                        error: usersQuery.error ? t("adminUsers.picker.failed") : undefined,
                        onRetry: () => void usersQuery.refetch(),
                        hasNextPage: usersQuery.hasNextPage,
                        isFetchingNextPage: usersQuery.isFetchingNextPage,
                        fetchNextPage: () => void usersQuery.fetchNextPage(),
                    }}
                    label={t("adminUsers.picker.results")}
                    loadingText={t("adminUsers.picker.loading")}
                    emptyText={t("adminUsers.picker.none")}
                    loadMoreLabel={t("adminUsers.list.loadMoreUsers")}
                    selectLabel={t("adminUsers.picker.select")}
                    disabled={disabled}
                    getKey={(user) => user.userId}
                    renderItem={(user) => {
                        const name = adminUserDisplayName(user);
                        return (
                            <EntityDescription
                                name={name}
                                meta={[name !== user.email && user.email, user.userId]
                                    .filter(Boolean)
                                    .join(" · ")}
                            />
                        );
                    }}
                    onPick={(user) => {
                        const identity: AdminUserIdentity = {
                            userId: user.userId,
                            email: user.email,
                            firstName: user.firstName,
                            lastName: user.lastName,
                        };
                        setSelected(identity);
                        onSelect(identity);
                    }}
                />
            ) : (
                <PickerState>{t("adminUsers.filters.query")}</PickerState>
            )}
        </div>
    );
}
