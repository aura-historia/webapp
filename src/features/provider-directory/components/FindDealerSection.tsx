import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Search } from "lucide-react";
import { type FormEvent, type MouseEvent, useMemo, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useDebouncedCallback } from "use-debounce";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { ErrorState, StatePanel } from "@/components/common/StatePanel.tsx";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import { Field, Input, inputVariants, useFieldControl } from "@/components/ui/field.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { type CountryCode, parseCountryCode } from "@/data/internal/geography/GeographicCodes.ts";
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

type FindDealerSectionProps = {
    readonly search: ProviderDirectorySearch;
    readonly coverage: ListingSourceCoverage | undefined;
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
 * before the page has hydrated.
 */
export function FindDealerSection({
    search,
    coverage,
    places,
    onSearchChange,
}: FindDealerSectionProps) {
    const { t, i18n } = useTranslation();
    const filters = providerDirectoryFilters(search);
    const list = useProviderDirectoryList(filters, search.after);
    const sources = useMemo(
        () => list.data?.pages.flatMap((page) => page.sources) ?? [],
        [list.data],
    );
    const total = list.data?.pages[0]?.total ?? 0;
    const nextAfter = list.data?.pages.at(-1)?.searchAfter;
    const locationOf = useLocationLabel(sources, places);
    const options = dealerCountryOptions(coverage, places, search.country);
    const countryName = search.country
        ? (places.get(search.country)?.name ?? search.country)
        : undefined;

    const nameInput = useRef<HTMLInputElement>(null);
    const applyName = useDebouncedCallback(
        (value: string) => onSearchChange({ q: value.trim() || undefined }),
        DEALER_SEARCH_DEBOUNCE_MS,
    );
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyName.cancel();
        onSearchChange({ q: nameInput.current?.value.trim() || undefined });
    };
    const showMore = (event: MouseEvent<HTMLAnchorElement>) => {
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
        if (!list.isFetchingNextPage) void list.fetchNextPage();
    };
    const suggestHref = suggestionMailto(
        t("providerDirectory.page.suggestion.subject"),
        t("providerDirectory.page.suggestion.body", {
            name: search.q ?? "",
            country: countryName ?? "",
        }),
    );

    return (
        <section
            id={FIND_DEALER_SECTION_ID}
            aria-labelledby="provider-directory-find"
            className="flex scroll-mt-24 flex-col gap-4 pb-9 sm:gap-7 sm:pb-16"
        >
            <div className="flex flex-col gap-2">
                <h2
                    id="provider-directory-find"
                    className="font-serif text-title-md font-normal sm:text-title-lg [&_em]:italic"
                >
                    <Trans
                        i18nKey="providerDirectory.page.find.title"
                        components={HEADLINE_COMPONENTS}
                    />
                </h2>
                <p className="text-body-sm text-ink-secondary max-sm:hidden">
                    {t("providerDirectory.page.find.intro")}
                </p>
            </div>

            <form
                role="search"
                aria-labelledby="provider-directory-find"
                method="get"
                onSubmit={submit}
                className="flex flex-wrap items-end gap-3"
            >
                <Field
                    label={t("providerDirectory.page.find.nameLabel")}
                    className="flex-[1_1_360px]"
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
            </form>

            <p role="status" className="sr-only">
                {list.data
                    ? t("providerDirectory.page.find.results", {
                          count: total,
                          value: formatNumber(total, i18n.language),
                      })
                    : ""}
            </p>

            {list.isPending && (
                <div aria-busy="true" className={GRID_CLASS}>
                    {SKELETON_KEYS.map((key) => (
                        <ProviderCardSkeleton key={key} />
                    ))}
                </div>
            )}

            {list.isError && !list.data && (
                <ErrorState
                    title={
                        <Trans
                            i18nKey="providerDirectory.page.find.error.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    }
                    description={t("providerDirectory.page.find.error.text")}
                    onRetry={() => void list.refetch()}
                    className="rounded-panel bg-surface shadow-ring sm:py-16"
                />
            )}

            {list.data && sources.length === 0 && (
                <StatePanel
                    title={
                        <Trans
                            i18nKey="providerDirectory.page.find.noMatch.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    }
                    description={
                        search.q
                            ? t("providerDirectory.page.find.noMatch.text", { query: search.q })
                            : t("providerDirectory.page.find.noMatch.textCountry", {
                                  country: countryName ?? "",
                              })
                    }
                    className="rounded-panel bg-surface shadow-ring sm:py-16"
                >
                    <Button asChild variant="primary">
                        <a href={suggestHref}>{t("providerDirectory.page.find.noMatch.action")}</a>
                    </Button>
                </StatePanel>
            )}

            {sources.length > 0 && (
                <ul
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

            {list.isFetchNextPageError && (
                <ErrorState
                    title={
                        <Trans
                            i18nKey="providerDirectory.page.find.error.title"
                            components={HEADLINE_COMPONENTS}
                        />
                    }
                    description={t("providerDirectory.page.find.error.text")}
                    onRetry={() => void list.fetchNextPage()}
                    className="sm:py-12"
                />
            )}

            {nextAfter && !list.isFetchNextPageError && !list.isPlaceholderData && (
                <div className="flex justify-center border-t border-line-subtle pt-6">
                    <Link
                        to="/$lng/providers"
                        from="/$lng"
                        params={true}
                        search={{ ...search, after: nextAfter }}
                        resetScroll={false}
                        onClick={showMore}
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

/** The native country select inside its `Field`, drawn like the kit's inputs with a chevron. */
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
    const control = useFieldControl({});
    return (
        <span className="relative flex items-center">
            <select
                {...control}
                name="country"
                value={value ?? ""}
                onChange={(event) => onChange(parseCountryCode(event.target.value))}
                className={cn(
                    inputVariants({ size: "lg", ground: "raised" }),
                    "cursor-pointer appearance-none pr-10",
                )}
            >
                <option value="">{t("providerDirectory.page.find.allCountries")}</option>
                {options.map((place) => (
                    <option key={place.code} value={place.code}>
                        {place.name}
                    </option>
                ))}
            </select>
            <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 size-4 text-ink-muted"
                strokeWidth={1.8}
            />
        </span>
    );
}
