import { Check, Search, X } from "lucide-react";
import {
    type KeyboardEvent,
    type ReactNode,
    type RefObject,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
    POPOVER_MIN_WIDTH_QUERY,
    ResponsivePopover,
} from "@/components/common/ResponsivePopover.tsx";
import { DrawerClose, DrawerTitle } from "@/components/ui/drawer.tsx";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";
import { cn } from "@/lib/utils.ts";
import { isImeConfirm } from "@/lib/ui/imeComposition.ts";

export interface PickerOption {
    readonly value: string;
    readonly label: string;
    /** Mono code column before the label (currency codes). */
    readonly code?: string;
    /** Mono detail at the end of the row (language code, currency symbol, units). */
    readonly detail?: string;
    /** Mark before the detail (a "Not located" ring); always paired with the detail text. */
    readonly detailMark?: ReactNode;
    /** Mark before the label (the search location star); carries its own accessible name. */
    readonly labelMark?: ReactNode;
    /** Second line under the label, wrapped instead of truncated (an address as entered). */
    readonly description?: string;
    readonly searchTerms?: readonly string[];
    /** Shown but not selectable (an address without a located point as a search's starting point). */
    readonly disabled?: boolean;
}

interface OptionPickerProps {
    readonly label: string;
    readonly displayValue: string;
    readonly value: string;
    readonly options: readonly PickerOption[];
    readonly onChange: (value: string) => void;
    readonly triggerClassName: string;
    /** Trigger content in place of the plain display value (form fields). */
    readonly triggerContent?: ReactNode;
    /** Adds the search field above the list (currencies). */
    readonly search?: {
        readonly label: string;
        readonly placeholder: string;
        readonly emptyMessage: string;
    };
    readonly className?: string;
    /** Form-field wiring for the trigger; all optional. */
    readonly triggerId?: string;
    readonly disabled?: boolean;
    readonly invalid?: boolean;
    readonly describedBy?: string;
    /** Content below the list, such as a button that loads more options. */
    readonly footer?: ReactNode;
    /** Controlled open state, for footer actions that close the picker. */
    readonly open?: boolean;
    readonly onOpenChange?: (open: boolean) => void;
}

function matches(option: PickerOption, query: string): boolean {
    return [option.value, option.label, option.code, option.detail, ...(option.searchTerms ?? [])]
        .filter((term): term is string => Boolean(term))
        .some((term) => term.toLocaleLowerCase().includes(query));
}

/**
 * The app's themed dropdown (never a native select): a parchment popover anchored to the trigger from 768px, a bottom
 * sheet below, each with a mono title, an optional search field and a listbox whose selected row
 * carries an oxblood check. The popover puts focus in the search field; the sheet puts it on the
 * list, so a phone's keyboard only opens when the search field is tapped.
 */
export function OptionPicker({
    label,
    displayValue,
    value,
    options,
    onChange,
    triggerClassName,
    triggerContent,
    search,
    className,
    triggerId,
    disabled,
    invalid,
    describedBy,
    footer,
    open: controlledOpen,
    onOpenChange,
}: OptionPickerProps) {
    const { t } = useTranslation();
    const desktop = useMediaQuery(POPOVER_MIN_WIDTH_QUERY);
    const sheet = !desktop;
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
    const open = controlledOpen ?? uncontrolledOpen;
    const setOpen = (isOpen: boolean) => {
        setUncontrolledOpen(isOpen);
        onOpenChange?.(isOpen);
    };
    const [query, setQuery] = useState("");
    const [highlighted, setHighlighted] = useState(0);
    const listboxId = useId();
    const optionIdPrefix = useId();
    const searchId = useId();
    const listboxRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const normalizedQuery = query.trim().toLocaleLowerCase();
    const visibleOptions = useMemo(
        () =>
            normalizedQuery
                ? options.filter((option) => matches(option, normalizedQuery))
                : options,
        [normalizedQuery, options],
    );
    const highlightedOption = visibleOptions[highlighted];
    const optionId = (option: PickerOption) => `${optionIdPrefix}-${option.value}`;

    useEffect(() => {
        if (!open || !highlightedOption) return;
        document
            .getElementById(`${optionIdPrefix}-${highlightedOption.value}`)
            ?.scrollIntoView({ block: "nearest" });
    }, [highlightedOption, open, optionIdPrefix]);

    const handleOpenChange = (isOpen: boolean) => {
        setOpen(isOpen);
        if (isOpen) {
            setQuery("");
            setHighlighted(
                Math.max(
                    options.findIndex((option) => option.value === value),
                    0,
                ),
            );
        }
    };

    const select = (option: PickerOption) => {
        if (option.disabled) return;
        if (option.value !== value) {
            onChange(option.value);
        }
        setOpen(false);
    };

    /** `typing`: the search field has focus, so Home, End and Space stay with the text. */
    const handleKeyDown = (event: KeyboardEvent<HTMLElement>, typing: boolean) => {
        if (isImeConfirm(event)) return;
        const last = visibleOptions.length - 1;
        const moves: Record<string, () => number> = {
            ArrowDown: () => Math.min(highlighted + 1, last),
            ArrowUp: () => Math.max(highlighted - 1, 0),
            Home: () => 0,
            End: () => last,
        };
        const move = moves[event.key];

        if (move && (!typing || event.key.startsWith("Arrow"))) {
            event.preventDefault();
            setHighlighted(move());
            return;
        }

        if (event.key === "Enter" || (event.key === " " && !typing)) {
            if (highlightedOption) {
                event.preventDefault();
                select(highlightedOption);
            }
        }
    };

    const activeDescendant = highlightedOption ? optionId(highlightedOption) : undefined;
    // The list takes keys itself when nothing else does: without a search field, and in the
    // sheet, where focus starts on the list rather than the search field.
    const listboxOwnsKeys = !search || sheet;

    const searchField = search && (
        <div
            className={cn(
                "flex shrink-0 items-center gap-2 rounded-md bg-surface shadow-field has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-2 has-focus-visible:outline-brass",
                sheet ? "h-11 px-3" : "h-10 px-2.5",
            )}
        >
            <Search
                aria-hidden="true"
                className={cn("shrink-0 text-ink-muted", sheet ? "size-4" : "size-3.5")}
                strokeWidth={2}
            />
            <label htmlFor={searchId} className="sr-only">
                {search.label}
            </label>
            <input
                ref={searchRef}
                id={searchId}
                type="search"
                role="combobox"
                aria-expanded={true}
                aria-controls={listboxId}
                aria-activedescendant={activeDescendant}
                aria-autocomplete="list"
                autoComplete="off"
                value={query}
                placeholder={search.placeholder}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setHighlighted(0);
                }}
                onKeyDown={(event) => handleKeyDown(event, true)}
                className={cn(
                    "min-w-0 flex-1 border-0 bg-transparent text-ink outline-none placeholder:text-ink-placeholder [&::-webkit-search-cancel-button]:hidden",
                    // 16px keeps iOS Safari from zooming into the field when it is tapped.
                    sheet ? "h-10 text-body" : "h-9 text-body-sm",
                )}
            />
        </div>
    );

    const list = (
        <PreferenceList
            listboxRef={listboxRef}
            listboxId={listboxId}
            label={label}
            options={visibleOptions}
            value={value}
            highlighted={highlighted}
            optionId={optionId}
            ownsKeys={listboxOwnsKeys}
            activeDescendant={activeDescendant}
            sheet={sheet}
            onKeyDown={(event) => handleKeyDown(event, false)}
            onSelect={select}
            onHighlight={setHighlighted}
        />
    );

    const empty = visibleOptions.length === 0 && search && (
        <output className="block px-2.5 py-3 text-meta text-ink-muted">
            {search.emptyMessage}
        </output>
    );

    const triggerProps = {
        "aria-haspopup": "listbox" as const,
        id: triggerId,
        disabled,
        "aria-label": `${label}: ${displayValue}`,
        "aria-invalid": invalid || undefined,
        "aria-describedby": describedBy,
        className: cn(
            "cursor-pointer disabled:cursor-not-allowed data-[state=open]:text-ink",
            triggerClassName,
        ),
        children: triggerContent ?? displayValue,
    };

    return (
        <ResponsivePopover
            open={open}
            onOpenChange={handleOpenChange}
            mode={sheet ? "sheet" : "popover"}
            trigger={<button type="button" {...triggerProps} />}
            popoverProps={{
                "data-theme": "light",
                align: "start",
                sideOffset: 10,
                onOpenAutoFocus: (event) => {
                    event.preventDefault();
                    (search ? searchRef.current : listboxRef.current)?.focus();
                },
                className: cn(
                    "z-[70] flex w-[min(18rem,calc(100vw-2rem))] flex-col gap-1.5 p-2",
                    className,
                ),
            }}
            sheetProps={{
                "data-theme": "light",
                "aria-describedby": undefined,
                onOpenAutoFocus: (event) => {
                    event.preventDefault();
                    listboxRef.current?.focus({ preventScroll: true });
                },
                // Above the phone menu (z-60), which opens the language, currency and unit pickers.
                overlayClassName: "z-[70]",
                className:
                    "z-[70] rounded-t-[20px] border-0 bg-surface-raised text-ink shadow-menu",
            }}
        >
            {(mode) =>
                mode === "sheet" ? (
                    <div className="flex min-h-0 flex-col gap-1.5 px-3 pt-1.5 pb-2">
                        <div className="flex items-center justify-between gap-3 pl-2.5">
                            <DrawerTitle className="font-mono text-kicker font-normal text-ink-muted uppercase">
                                {label}
                            </DrawerTitle>
                            <DrawerClose
                                aria-label={t("common.close")}
                                className={cn(
                                    "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-surface-sunken",
                                    "focus-ring",
                                )}
                            >
                                <X aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
                            </DrawerClose>
                        </div>
                        {searchField}
                        {list}
                        {empty}
                        {footer}
                    </div>
                ) : (
                    <>
                        <span
                            aria-hidden="true"
                            className="px-2.5 pt-2.5 pb-0.5 font-mono text-kicker text-ink-muted uppercase"
                        >
                            {label}
                        </span>
                        {searchField}
                        {list}
                        {empty}
                        {footer}
                    </>
                )
            }
        </ResponsivePopover>
    );
}

interface PreferenceListProps {
    readonly listboxRef: RefObject<HTMLDivElement | null>;
    readonly listboxId: string;
    readonly label: string;
    readonly options: readonly PickerOption[];
    readonly value: string;
    readonly highlighted: number;
    readonly optionId: (option: PickerOption) => string;
    /** Whether the list is in the tab order and handles the arrow keys itself. */
    readonly ownsKeys: boolean;
    readonly activeDescendant: string | undefined;
    readonly sheet: boolean;
    readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
    readonly onSelect: (option: PickerOption) => void;
    readonly onHighlight: (index: number) => void;
}

function PreferenceList({
    listboxRef,
    listboxId,
    label,
    options,
    value,
    highlighted,
    optionId,
    ownsKeys,
    activeDescendant,
    sheet,
    onKeyDown,
    onSelect,
    onHighlight,
}: PreferenceListProps) {
    return (
        <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={label}
            tabIndex={ownsKeys ? 0 : -1}
            aria-activedescendant={ownsKeys ? activeDescendant : undefined}
            onKeyDown={ownsKeys ? onKeyDown : undefined}
            className={cn(
                "flex flex-col overflow-y-auto overscroll-contain outline-none",
                sheet ? "min-h-0 flex-1" : "max-h-[312px]",
                ownsKeys && "rounded-md focus-ring",
            )}
        >
            {options.map((option, index) => {
                const isSelected = option.value === value;
                return (
                    <div
                        key={option.value}
                        id={optionId(option)}
                        role="option"
                        tabIndex={-1}
                        aria-selected={isSelected}
                        aria-disabled={option.disabled || undefined}
                        onClick={() => onSelect(option)}
                        // Keys normally go to the listbox or search field (aria-activedescendant);
                        // an option that took focus from a click selects with Enter or Space too.
                        onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                onSelect(option);
                            }
                        }}
                        onPointerMove={() => onHighlight(index)}
                        className={cn(
                            "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-ink select-none",
                            option.disabled && "cursor-default text-ink-muted",
                            sheet ? "min-h-12 text-body" : "min-h-11 text-body-sm",
                            option.description && "items-start py-2",
                            isSelected && "font-medium",
                            index === highlighted && "bg-surface-sunken",
                        )}
                    >
                        {isSelected ? (
                            <Check
                                aria-hidden="true"
                                className={cn(
                                    "size-4 shrink-0 text-oxblood",
                                    option.description && "mt-0.5",
                                )}
                                strokeWidth={2}
                            />
                        ) : (
                            <span aria-hidden="true" className="w-4 shrink-0" />
                        )}
                        {option.code && (
                            <span className="w-[34px] shrink-0 font-mono text-label font-normal text-ink-muted">
                                {option.code}
                            </span>
                        )}
                        {option.description ? (
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="inline-flex items-center gap-1.5 wrap-anywhere">
                                    {option.labelMark}
                                    {option.label}
                                </span>
                                <span className="text-meta font-normal wrap-anywhere text-ink-muted">
                                    {option.description}
                                </span>
                            </span>
                        ) : (
                            <span className="inline-flex min-w-0 flex-1 items-center gap-1.5">
                                {option.labelMark}
                                <span className="truncate">{option.label}</span>
                            </span>
                        )}
                        {option.detail && (
                            <span
                                className={cn(
                                    "inline-flex shrink-0 items-center gap-1.5 font-mono text-tag font-normal text-ink-muted uppercase",
                                    option.description && "mt-0.5",
                                )}
                            >
                                {option.detailMark}
                                {option.detail}
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
