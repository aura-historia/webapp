import { Search } from "lucide-react";
import { type FormEvent, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAnimatedPlaceholder } from "@/features/search/common/hooks/useAnimatedPlaceholder.ts";
import { useGlobalSearchSubmit } from "@/features/search/common/hooks/useGlobalSearchSubmit.ts";
import { useSearchQueryContext } from "@/features/search/common/hooks/useSearchQueryContext.tsx";
import { useHeroSearchFocus } from "@/features/landing/hooks/useHeroSearchFocus.ts";
import { cn } from "@/lib/utils.ts";
import { Spinner } from "@/components/ui/spinner.tsx";

export const HERO_SEARCH_ID = "hero-search";

type HeroSearchProps = {
    readonly className?: string;
    /**
     * A placeholder the hero sets (the catalogue wall's example queries). Without one, the field
     * types its own example queries.
     */
    readonly placeholder?: string;
    /**
     * Called when the visitor focuses the field or types in it, which ends the catalogue wall's
     * demo. The field's own focus on arrival comes before the wall shows, so it ends nothing.
     */
    readonly onInteract?: () => void;
};

/**
 * The hero search form on the ink ground: a parchment panel with the brass ring and deep glow,
 * a real example query as placeholder and the oxblood submit. The input takes focus on arrival
 * (see `useHeroSearchFocus`), so the brass ring highlights where to start.
 */
export function HeroSearch({ className, placeholder, onInteract }: HeroSearchProps) {
    const { t } = useTranslation();
    const inputId = useId();
    const { setQuery } = useSearchQueryContext();
    const { isPending, submit } = useGlobalSearchSubmit();
    const [value, setValue] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);
    useHeroSearchFocus(inputRef, HERO_SEARCH_ID);

    const examples = useMemo(() => {
        const list = t("search.bar.placeholderExamplesProducts", { returnObjects: true });
        return Array.isArray(list) ? list : [];
    }, [t]);
    const ownPlaceholder = useAnimatedPlaceholder({
        examples,
        enabled: !value && placeholder === undefined,
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const query = value.trim();

        submit(query);
    };

    return (
        <div className={cn("flex w-full flex-col gap-2.5", className)}>
            <form
                id={HERO_SEARCH_ID}
                role="search"
                data-theme="light"
                onSubmit={handleSubmit}
                noValidate
                className="flex w-full scroll-mt-6 items-center gap-1 rounded-panel bg-surface-raised p-1.5 shadow-search has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-3 has-focus-visible:outline-brass sm:flex-wrap sm:gap-2 sm:p-2"
            >
                <label htmlFor={inputId} className="sr-only">
                    {t("landingPage.hero.searchLabel")}
                </label>
                <input
                    ref={inputRef}
                    id={inputId}
                    type="search"
                    inputMode="search"
                    enterKeyHint="search"
                    autoComplete="off"
                    value={value}
                    placeholder={placeholder ?? ownPlaceholder}
                    onFocus={onInteract}
                    onChange={(event) => {
                        setValue(event.target.value);
                        setQuery(event.target.value);
                        onInteract?.();
                    }}
                    className="h-13 min-w-0 flex-1 basis-60 border-0 bg-transparent px-3 text-body-lg text-ink outline-none placeholder:text-ink-placeholder sm:h-14 [&::-webkit-search-cancel-button]:hidden"
                />
                <button
                    type="submit"
                    disabled={isPending}
                    aria-label={t("landingPage.hero.searchSubmit")}
                    className={cn(
                        "inline-flex size-13 shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-[9px] bg-oxblood text-body font-medium text-on-oxblood transition-opacity hover:opacity-90 disabled:opacity-35 sm:h-14 sm:w-auto sm:px-[26px]",
                        "focus-ring",
                    )}
                >
                    {isPending ? (
                        <Spinner className="size-[18px]" />
                    ) : (
                        <Search
                            aria-hidden="true"
                            className="size-5 sm:size-[17px]"
                            strokeWidth={1.8}
                        />
                    )}
                    <span aria-hidden="true" className="hidden sm:inline">
                        {t("landingPage.hero.searchSubmit")}
                    </span>
                </button>
            </form>
        </div>
    );
}
