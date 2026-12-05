import { Search, X } from "lucide-react";
import type { ComponentProps, ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { LoadMoreButton } from "@/components/common/LoadMoreButton.tsx";
import { Button } from "@/components/ui/button.tsx";
import { inputVariants } from "@/components/ui/field.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { cn } from "@/lib/utils.ts";

/**
 * The admin entity picker (board "Admin · States", pickers): a search field, one line of state or
 * a list of selectable results with Load more, and the choice as a ringed card. Free text never
 * becomes a record; only a picked result does. The parts are composed per picker, which owns its
 * query and what a result shows.
 */

type PickerSearchFieldProps = Omit<ComponentProps<"input">, "type" | "className" | "ref"> & {
    readonly inputRef?: Ref<HTMLInputElement>;
};

/** The search input with its leading magnifier. Label it with a `<label>` or `aria-label`. */
export function PickerSearchField({ inputRef, ...props }: PickerSearchFieldProps) {
    return (
        <div className="relative">
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-[13px] left-3.5 size-[17px] text-ink-muted"
                strokeWidth={1.8}
            />
            <input
                ref={inputRef}
                type="search"
                autoComplete="off"
                spellCheck={false}
                {...props}
                className={cn(inputVariants(), "pl-[42px]")}
            />
        </div>
    );
}

/** A picker's one-line state: the prompt, searching, nothing found or failed, with an optional action. */
export function PickerState({
    error = false,
    spinner = false,
    action,
    children,
}: {
    readonly error?: boolean;
    readonly spinner?: boolean;
    readonly action?: ReactNode;
    readonly children: ReactNode;
}) {
    return (
        <div
            role={error ? "alert" : "status"}
            className={cn(
                "flex min-h-12 flex-wrap items-center justify-between gap-3 rounded-md bg-surface px-3.5 py-2.5 text-body-sm shadow-ring",
                error ? "text-oxblood" : "text-ink-secondary",
            )}
        >
            <span className="inline-flex items-center gap-2">
                {spinner && <Spinner className="size-[15px]" />}
                {children}
            </span>
            {action}
        </div>
    );
}

/** One page-through search, as the picker needs it from an infinite query. */
export type PickerSearch<T> = {
    readonly items: readonly T[];
    /** The first page is loading, or the typed term has not reached the query yet. */
    readonly settling: boolean;
    /** The translated failure, while the search failed. */
    readonly error?: ReactNode;
    readonly onRetry: () => void;
    readonly hasNextPage: boolean;
    readonly isFetchingNextPage: boolean;
    readonly fetchNextPage: () => void;
};

type PickerResultsProps<T> = {
    readonly search: PickerSearch<T>;
    /** Names the result list. */
    readonly label?: string;
    readonly loadingText: string;
    readonly emptyText: string;
    /** An action beside the empty state, such as a link to the full directory. */
    readonly emptyAction?: ReactNode;
    readonly loadMoreLabel: string;
    /** The mono hint at the end of each row ("Select"). */
    readonly selectLabel: string;
    readonly getKey: (item: T) => string;
    /** What a row shows: the name and its identifiers. */
    readonly renderItem: (item: T) => ReactNode;
    readonly onPick: (item: T) => void;
    readonly disabled?: boolean;
};

/**
 * The state or the results of a search. Results for an older term are never offered for the
 * current one: while `settling`, the state says it is searching.
 */
export function PickerResults<T>({
    search,
    label,
    loadingText,
    emptyText,
    emptyAction,
    loadMoreLabel,
    selectLabel,
    getKey,
    renderItem,
    onPick,
    disabled = false,
}: PickerResultsProps<T>) {
    const { t } = useTranslation();

    if (search.settling) {
        return <PickerState spinner>{loadingText}</PickerState>;
    }
    // A failed next page keeps the loaded rows; Load more tries it again.
    if (search.error && search.items.length === 0) {
        return (
            <PickerState
                error
                action={
                    <Button variant="secondary" size="xs" onClick={search.onRetry}>
                        <span className="text-box-cap">{t("adminCommon.retry")}</span>
                    </Button>
                }
            >
                {search.error}
            </PickerState>
        );
    }
    if (search.items.length === 0) {
        return <PickerState action={emptyAction}>{emptyText}</PickerState>;
    }
    return (
        <>
            <ul aria-label={label} className="border-t border-line">
                {search.items.map((item) => (
                    <li key={getKey(item)}>
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={() => onPick(item)}
                            className={cn(
                                "flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 border-b border-line-subtle px-2 py-2.5 text-left hover:enabled:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-45",
                                "focus-ring",
                            )}
                        >
                            {renderItem(item)}
                            <span
                                aria-hidden="true"
                                className={cn(
                                    monoLabelVariants({ size: "legend" }),
                                    "shrink-0 text-ink-muted",
                                )}
                            >
                                {selectLabel}
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            <LoadMoreButton
                hasNextPage={search.hasNextPage}
                isFetchingNextPage={search.isFetchingNextPage}
                onLoadMore={search.fetchNextPage}
                label={loadMoreLabel}
                size="sm"
                className="self-center"
            />
        </>
    );
}

/** The chosen entity as a card ringed in ink, with the action that reopens the search. */
export function PickedEntity({
    actionLabel,
    action = "change",
    onChange,
    disabled = false,
    ground = "surface",
    "aria-label": ariaLabel,
    children,
}: {
    /** "Change", "Clear selection". */
    readonly actionLabel: string;
    /**
     * `change`: an underlined text link that reopens the search (the choice is required).
     * `clear`: a ghost pill with an X that empties an optional choice.
     */
    readonly action?: "change" | "clear";
    readonly onChange: () => void;
    readonly disabled?: boolean;
    /** `surface` on a raised card or dialog, `raised` on the parchment page. */
    readonly ground?: "surface" | "raised";
    readonly "aria-label"?: string;
    readonly children: ReactNode;
}) {
    const Element = ariaLabel ? "section" : "div";
    return (
        <Element
            aria-label={ariaLabel}
            className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-md px-3.5 py-3 shadow-[inset_0_0_0_1.5px_var(--ink)]",
                ground === "surface" ? "bg-surface" : "bg-surface-raised",
            )}
        >
            {children}
            {action === "clear" ? (
                <Button variant="ghost" size="xs" disabled={disabled} onClick={onChange}>
                    <X aria-hidden="true" className="size-[13px]" strokeWidth={1.9} />
                    <span className="text-box-cap">{actionLabel}</span>
                </Button>
            ) : (
                <Button
                    variant="link"
                    size="xs"
                    disabled={disabled}
                    onClick={onChange}
                    className="min-h-9 px-3"
                >
                    {actionLabel}
                </Button>
            )}
        </Element>
    );
}

/** The usual row and card content: the name over its identifiers in mono. */
export function EntityDescription({
    name,
    meta,
}: {
    readonly name: ReactNode;
    readonly meta?: ReactNode;
}) {
    return (
        <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-body-sm font-medium break-words">{name}</span>
            {meta && <span className="text-meta break-all text-ink-secondary">{meta}</span>}
        </span>
    );
}
