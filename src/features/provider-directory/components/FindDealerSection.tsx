import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Search } from "lucide-react";
import type { TFunction } from "i18next";
import { type FormEvent, type MouseEvent, useEffect, useMemo, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useDebouncedCallback } from "use-debounce";
import { OptionPicker, type PickerOption } from "@/components/common/OptionPicker.tsx";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { ErrorState, StatePanel } from "@/components/common/StatePanel.tsx";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import { Field, Input, inputVariants, useFieldControl } from "@/components/ui/field.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import {
    type CountryCode,
    parseCountryCode,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import type { ListingSourceCoverage } from "@/data/internal/shop/ListingSourceCoverage.ts";
import type { PublicListingSource } from "@/data/internal/shop/PublicListingSource.ts";
import { type Place, subdivisionNamesQueryOptions } from "@/features/geography/api/placeQueries.ts";
import { useProviderDirectoryList } from "@/features/provider-directory/api/providerDirectoryQueries.ts";
import {
    ProviderCard,
    ProviderCardSkeleton,
} from "@/features/provider-directory/components/ProviderCard.tsx";
import { dealerCountryOptions } from "@/features/provider-directory/lib/countryDirectory.ts";
import { suggestionMailto } from "@/features/provider-directory/lib/dealerSuggestion.ts";
import {
    FIND_DEALER_HEADING_ID,
    FIND_DEALER_SECTION_ID,
    PROVIDER_DIRECTORY_QUERY_MAX_LENGTH,
    type ProviderDirectorySearch,
    providerDirectoryFilters,
    regionCodesOf,
} from "@/features/provider-directory/lib/providerDirectorySearch.ts";
import { cn, formatNumber } from "@/lib/utils.ts";

/** How long typing rests before the name search runs. */
export const DEALER_SEARCH_DEBOUNCE_MS = 300;

const GRID_CLASS = "grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3";

const SKELETON_KEYS = ["a", "b", "c", "d", "e", "f"] as const;

/**
 * The one place a list is fixed to, on a place page: no country select, and the place named where
 * the directory would name the chosen country.
 */
export type DealerListScope = {
    readonly country: CountryCode;
    /** The region the list is fixed to; the API matches it exactly, never its nested places. */
    readonly subdivision?: SubdivisionCode;
    /** The place in context ("Bavaria, Germany"), for the suggestion's subject. */
    readonly label: string;
    /** The place after its preposition ("in Bavaria"), for the heading, field and no-match text. */
    readonly locative: string;
    /** The heading's preposition and place, the place set in italics ("All dealers in *Bavaria.*"). */
    readonly title: { readonly prefix: string; readonly name: string };
    /** Whether places nested in this one, listed above the list, have dealers of their own. */
    readonly nested?: boolean;
};

type FindDealerSectionProps = {
    readonly search: ProviderDirectorySearch;
    /** The snapshot the country select offers its countries from; unused with a `scope`. */
    readonly coverage?: ListingSourceCoverage;
    /** Fixes the list to one place (a place page); without it the directory's country select. */
    readonly scope?: DealerListScope;
    readonly places: ReadonlyMap<CountryCode, Place<CountryCode>>;
    /** Applies a new name or country; the list then starts from its first page again. */
    readonly onSearchChange: (change: Pick<ProviderDirectorySearch, "q" | "country">) => void;
};

/** "Bavaria, Germany", "Germany", or nothing when the source's location is unknown. */
function useLocationLabel(
    sources: readonly PublicListingSource[],
    places: ReadonlyMap<CountryCode, Place<CountryCode>>,
) {
    const { t, i18n } = useTranslation();
    const codes = useMemo(() => regionCodesOf(sources), [sources]);
    // The loader prefetches the first page's names, so the server renders them; later pages keep
    // the names already shown until theirs have loaded.
    const { data: regionNames } = useQuery({
        ...subdivisionNamesQueryOptions(i18n.language, codes),
        enabled: codes.length > 0,
        placeholderData: keepPreviousData,
    });
    return (source: PublicListingSource): string | undefined => {
        const country = source.country ? places.get(source.country)?.name : undefined;
        const region = source.subdivision ? regionNames?.[source.subdivision] : undefined;
        if (region && country)
            return t("providerDirectory.page.find.location", { region, country });
        return region ?? country;
    };
}

/**
 * "Find a dealer" (Redesign, "Provider directory · Coverage map & directory", states 08–10): a
 * name search over the monitored dealers with the country select, the provider cards with their
 * location, and "Show more dealers", a real link to the next page (`?after=`) that crawlers
 * follow and that, clicked, adds the next page in place. A GET form, so the search also works
 * before the page has hydrated. With a `scope` it is a place page's A–Z list ("Provider
 * directory · Country page"): the same search and cards, fixed to that place.
 */
export function FindDealerSection({
    search,
    coverage,
    scope,
    places,
    onSearchChange,
}: FindDealerSectionProps) {
    const { t, i18n } = useTranslation();
    const filters = providerDirectoryFilters(search, scope);
    const list = useProviderDirectoryList(filters, search.after);
    const sources = useMemo(
        () => list.data?.pages.flatMap((page) => page.sources) ?? [],
        [list.data],
    );
    const total = list.data?.pages[0]?.total ?? 0;
    const nextAfter = list.data?.pages.at(-1)?.searchAfter;
    // Data kept from the previous name or country only stands in until the new answer arrives.
    const settled = list.data !== undefined && !list.isPlaceholderData;
    const locationOf = useLocationLabel(sources, places);
    const options = scope ? [] : dealerCountryOptions(coverage, places, search.country);
    const countryName = narrowedPlaceName(search, scope, places);

    const nameInput = useRef<HTMLInputElement>(null);
    const cards = useRef<HTMLUListElement>(null);
    // The name this field last applied, to tell its own URL changes from outside ones.
    const appliedName = useRef(search.q ?? "");
    const applyName = useDebouncedCallback((value: string) => {
        appliedName.current = value.trim();
        onSearchChange({ q: value.trim() || undefined });
    }, DEALER_SEARCH_DEBOUNCE_MS);
    // A country link, a link to the bare directory or Back can change the name in the URL; the
    // field then shows that name rather than what was typed before.
    useEffect(() => {
        const urlName = search.q ?? "";
        if (urlName === appliedName.current) return;
        appliedName.current = urlName;
        applyName.cancel();
        if (nameInput.current) nameInput.current.value = urlName;
    }, [search.q, applyName]);

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyName.cancel();
        const value = nameInput.current?.value.trim() ?? "";
        appliedName.current = value;
        onSearchChange({ q: value || undefined });
    };
    const showMore = async (event: MouseEvent<HTMLAnchorElement>) => {
        if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }
        event.preventDefault();
        if (list.isFetchingNextPage) return;
        const shown = sources.length;
        const result = await list.fetchNextPage();
        if (result.isError) return;
        // The link may be gone with the last page: focus moves to the first new card instead.
        requestAnimationFrame(() => {
            cards.current?.children[shown]
                ?.querySelector<HTMLAnchorElement>('a:not([tabindex="-1"])')
                ?.focus();
        });
    };
    const suggestHref = suggestionMailto(
        countryName
            ? t("providerDirectory.coverageMap.panel.suggestSubject.DEALER", {
                  country: countryName,
              })
            : t("providerDirectory.page.suggestion.subject"),
        t("providerDirectory.page.suggestion.body", {
            name: search.q ?? "",
            country: countryName ?? "",
        }),
    );

    return (
        <section
            id={FIND_DEALER_SECTION_ID}
            aria-labelledby={FIND_DEALER_HEADING_ID}
            className="flex scroll-mt-24 flex-col gap-4 pb-9 sm:gap-7 sm:pb-16"
        >
            <div className="flex flex-col gap-2">
                <h2
                    id={FIND_DEALER_HEADING_ID}
                    className="font-serif text-title-md font-normal sm:text-title-lg [&_em]:italic"
                >
                    <Trans
                        i18nKey={headingKeys(scope).title}
                        values={scope?.title}
                        components={HEADLINE_COMPONENTS}
                    />
                </h2>
                <p className={cn("text-body-sm text-ink-secondary", !scope && "max-sm:hidden")}>
                    {t(headingKeys(scope).intro)}
                </p>
            </div>

            <form
                role="search"
                aria-labelledby={FIND_DEALER_HEADING_ID}
                method="get"
                onSubmit={submit}
                className="flex flex-wrap items-end gap-3"
            >
                <Field
                    label={
                        scope
                            ? t("providerDirectory.place.list.nameLabel", { place: scope.locative })
                            : t("providerDirectory.page.find.nameLabel")
                    }
                    className={cn("flex-[1_1_360px]", scope && "sm:max-w-[480px]")}
                >
                    <span className="relative flex items-center">
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3.5 size-4.5 text-ink-muted"
                            strokeWidth={1.7}
                        />
                        <Input
                            ref={nameInput}
                            type="search"
                            name="q"
                            size="lg"
                            ground="raised"
                            defaultValue={search.q ?? ""}
                            maxLength={PROVIDER_DIRECTORY_QUERY_MAX_LENGTH}
                            placeholder={t("providerDirectory.page.find.namePlaceholder")}
                            autoComplete="off"
                            autoCorrect="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            enterKeyHint="search"
                            onChange={(event) => applyName(event.target.value)}
                            className="pl-10"
                        />
                    </span>
                </Field>
                {!scope && (
                    <Field
                        label={t("providerDirectory.page.find.countryLabel")}
                        className="flex-[1_1_100%] sm:flex-[0_1_260px]"
                    >
                        <CountrySelect
                            value={search.country}
                            options={options}
                            onChange={(country) => onSearchChange({ country })}
                        />
                    </Field>
                )}
            </form>

            <output className="sr-only">
                {settled
                    ? t("providerDirectory.page.find.results", {
                          count: total,
                          value: formatNumber(total, i18n.language),
                      })
                    : list.isFetching && t("common.loading")}
            </output>

            {list.isPending && (
                <div aria-hidden="true" className={GRID_CLASS}>
                    {SKELETON_KEYS.map((key) => (
                        <ProviderCardSkeleton key={key} />
                    ))}
                </div>
            )}

            {list.isError && !list.data && (
                <ErrorState
                    headingLevel={3}
                    title={
                        <Trans
                            i18nKey="providerDirectory.page.find.error.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    }
                    description={t("providerDirectory.page.find.error.text")}
                    onRetry={() => void list.refetch()}
                    className="rounded-panel bg-surface shadow-ring sm:py-16"
                >
                    {search.after && (
                        // A continuation that no longer fits its search fails every time: offer
                        // the same search from its first dealer.
                        <Button asChild variant="link">
                            <Link
                                to="."
                                search={{
                                    ...(search.q && { q: search.q }),
                                    ...(search.country && { country: search.country }),
                                }}
                            >
                                {t("providerDirectory.page.find.fromStart")}
                            </Link>
                        </Button>
                    )}
                </ErrorState>
            )}

            {settled && sources.length === 0 && (
                <StatePanel
                    headingLevel={3}
                    title={
                        <Trans
                            i18nKey="providerDirectory.page.find.noMatch.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    }
                    description={noMatchText(t, search.q, countryName, scope)}
                    className="rounded-panel bg-surface shadow-ring sm:py-16"
                >
                    <Button asChild variant="primary">
                        <a href={suggestHref}>
                            {search.q
                                ? t("providerDirectory.page.find.noMatch.action")
                                : t("providerDirectory.page.missing.suggest")}
                        </a>
                    </Button>
                </StatePanel>
            )}

            {sources.length > 0 && (
                <ul
                    ref={cards}
                    aria-busy={list.isPlaceholderData || undefined}
                    className={cn(
                        GRID_CLASS,
                        "m-0 list-none p-0 transition-opacity motion-reduce:transition-none",
                        list.isPlaceholderData && "opacity-60",
                    )}
                >
                    {sources.map((source) => (
                        <li key={source.listingSourceId} className="min-w-0">
                            <ProviderCard shop={source} location={locationOf(source)} />
                        </li>
                    ))}
                </ul>
            )}

            {nextAfter && !list.isPlaceholderData && (
                <div className="flex flex-col items-center gap-3 border-t border-line-subtle pt-6">
                    {list.isFetchNextPageError && (
                        <p role="alert" className="text-body-sm text-oxblood">
                            {t("providerDirectory.page.find.nextPageError")}
                        </p>
                    )}
                    <Link
                        to="."
                        search={{ ...search, after: nextAfter }}
                        resetScroll={false}
                        onClick={(event) => void showMore(event)}
                        aria-disabled={list.isFetchingNextPage || undefined}
                        className={buttonVariants({ variant: "secondary", size: "lg" })}
                    >
                        {list.isFetchingNextPage && <Spinner />}
                        {list.isFetchingNextPage
                            ? t("common.loading")
                            : t("providerDirectory.page.find.showMore")}
                    </Link>
                </div>
            )}
        </section>
    );
}

/** The place the list is narrowed to, for the no-match text and the suggestion's subject. */
function narrowedPlaceName(
    search: ProviderDirectorySearch,
    scope: DealerListScope | undefined,
    places: ReadonlyMap<CountryCode, Place<CountryCode>>,
): string | undefined {
    if (scope) return scope.label;
    if (!search.country) return undefined;
    return places.get(search.country)?.name ?? search.country;
}

/** The section's heading and intro: "Find a dealer" on the directory, the A–Z list on a place. */
function headingKeys(scope: DealerListScope | undefined) {
    if (!scope) {
        return {
            title: "providerDirectory.page.find.title",
            intro: "providerDirectory.page.find.intro",
        } as const;
    }
    return {
        title: "providerDirectory.place.list.title",
        intro: scope.nested
            ? "providerDirectory.place.list.introNested"
            : "providerDirectory.place.list.intro",
    } as const;
}

/**
 * Why nothing is listed: the name searched for, the country chosen (or the page's place), both or
 * neither.
 */
function noMatchText(
    t: TFunction,
    query: string | undefined,
    country: string | undefined,
    scope: DealerListScope | undefined,
) {
    if (scope && query) {
        return t("providerDirectory.place.noMatch.textNamePlace", { query, place: scope.locative });
    }
    if (scope) return t("providerDirectory.place.noMatch.textPlace", { place: scope.locative });
    if (query && country) {
        return t("providerDirectory.page.find.noMatch.textNameCountry", { query, country });
    }
    if (query) return t("providerDirectory.page.find.noMatch.text", { query });
    if (country) return t("providerDirectory.page.find.noMatch.textCountry", { country });
    return t("providerDirectory.page.find.noMatch.textNone");
}

/**
 * The country choice inside its `Field`: the shared `OptionPicker` with a search field, its
 * trigger drawn like the kit's inputs. A hidden input keeps the value in the GET form.
 */
function CountrySelect({
    value,
    options,
    onChange,
}: {
    readonly value: CountryCode | undefined;
    readonly options: readonly Place<CountryCode>[];
    readonly onChange: (country: CountryCode | undefined) => void;
}) {
    const { t } = useTranslation();
    const control = useFieldControl<{ id?: string; "aria-describedby"?: string }>({});
    const allCountries = t("providerDirectory.page.find.allCountries");
    const pickerOptions = useMemo<PickerOption[]>(
        () => [
            { value: "", label: allCountries },
            ...options.map((place) => ({
                value: place.code,
                label: place.name,
                detail: place.code,
            })),
        ],
        [options, allCountries],
    );
    const selected = options.find((place) => place.code === value)?.name ?? allCountries;
    return (
        <>
            <input type="hidden" name="country" value={value ?? ""} />
            <OptionPicker
                label={t("providerDirectory.page.find.countryLabel")}
                displayValue={selected}
                value={value ?? ""}
                options={pickerOptions}
                onChange={(next) => onChange(parseCountryCode(next))}
                search={{
                    label: t("common.countrySearch"),
                    placeholder: t("common.countrySearch"),
                    emptyMessage: t("common.countrySearchEmpty"),
                }}
                triggerId={control.id}
                describedBy={control["aria-describedby"]}
                className="w-[min(20rem,calc(100vw-2rem))]"
                triggerClassName={cn(
                    inputVariants({ size: "lg", ground: "raised" }),
                    "flex items-center gap-2 pr-3.5 text-left data-[state=open]:shadow-[inset_0_0_0_1.5px_var(--ink)]",
                )}
                triggerContent={
                    <>
                        <span className="min-w-0 flex-1 truncate">{selected}</span>
                        <ChevronDown
                            aria-hidden="true"
                            className="size-4 shrink-0 text-ink-muted"
                            strokeWidth={1.8}
                        />
                    </>
                }
            />
        </>
    );
}
