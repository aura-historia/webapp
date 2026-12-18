import { useEffect, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
    HERO_SEARCH_ID,
    HeroSearch,
} from "@/features/landing/components/hero-section/HeroSearch.tsx";
import { HeroStats } from "@/features/landing/components/hero-section/HeroStats.tsx";
import {
    HeroWallColumns,
    HeroWallControl,
    HeroWallRow,
    HeroWallRowSkeleton,
    HeroWallVeil,
} from "@/features/landing/components/hero-section/HeroWall.tsx";
import { LANDING_PAGE_FRAGMENTS } from "@/features/landing/config/landingPageFragments.ts";
import { useHeroWall } from "@/features/landing/hooks/useHeroWall.ts";

const COLUMN_IDS = Array.from({ length: 12 }, (_, index) => `column-${index}`);
const COLUMN_CLASS = "border-l border-[rgba(244,238,227,0.045)] last:border-r";

/** The film grain over the hero, and nowhere else. */
function HeroGrain() {
    return (
        <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full opacity-[0.09]"
            xmlns="http://www.w3.org/2000/svg"
        >
            <filter id="hero-grain">
                <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.85"
                    numOctaves={3}
                    stitchTiles="stitch"
                />
                <feColorMatrix values="0 0 0 0 1  0 0 0 0 0.95  0 0 0 0 0.9  0 0 0 0.9 0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#hero-grain)" />
        </svg>
    );
}

/** The grain and the faint 12-column hairline grid, behind the hero while the wall is not shown. */
function HeroBackdrop() {
    return (
        <>
            <HeroGrain />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid grid-cols-4 px-(--page-gutter) md:hidden"
            >
                {COLUMN_IDS.slice(0, 4).map((id) => (
                    <div key={id} className={COLUMN_CLASS} />
                ))}
            </div>
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 mx-auto hidden max-w-content grid-cols-12 md:grid"
            >
                {COLUMN_IDS.map((id) => (
                    <div key={id} className={COLUMN_CLASS} />
                ))}
            </div>
        </>
    );
}

/**
 * The landing hero on the ink ground: headline, lead, the global search and the stat line, with
 * the catalogue wall behind them (Redesign: "Landing · Hero — catalogue wall"). The header sits
 * over it (the page tucks the hero under the header bar), so the copy clears the header first.
 * The hero fills at least the viewport, so the next section starts below the fold; from 768px the
 * copy and search sit centred in it, a little below the middle to balance the header.
 *
 * The wall is client-only: the prerendered hero is the copy on today's backdrop, with room kept
 * for the phone row. Once the first example's images have loaded, the wall fades in and the search
 * field types the example queries; each completed query lights the listings it found.
 */
export default function HeroSection() {
    const { t } = useTranslation();
    const wall = useHeroWall();
    const shown = wall.status === "shown";
    // The control leaves once the demo rests; if it had keyboard focus, the search field takes it.
    const controlFocused = useRef(false);
    const controlFocus = {
        onFocus: () => {
            controlFocused.current = true;
        },
        onBlur: () => {
            controlFocused.current = false;
        },
    };
    useEffect(() => {
        if (wall.showControl || !controlFocused.current) return;
        controlFocused.current = false;
        document
            .querySelector<HTMLInputElement>(`#${HERO_SEARCH_ID} input`)
            ?.focus({ preventScroll: true });
    }, [wall.showControl]);
    const wideWall = shown && wall.layout === "wide";
    const narrowWall = shown && wall.layout === "narrow";
    const wallProps = {
        listings: wall.listings,
        answered: wall.answered,
        answerKey: wall.answerKey,
        animate: wall.animate,
        still: wall.still,
    };

    return (
        <section
            ref={wall.heroRef}
            id={LANDING_PAGE_FRAGMENTS.hero}
            aria-labelledby="hero-title"
            data-theme="dark"
            className="relative min-h-dvh overflow-hidden bg-surface text-ink md:flex md:flex-col md:justify-center"
        >
            {wideWall ? (
                <>
                    <HeroWallColumns {...wallProps} />
                    <HeroWallVeil />
                    <HeroGrain />
                </>
            ) : (
                <HeroBackdrop />
            )}
            <div className="relative mx-auto flex max-w-content flex-col gap-5 px-(--page-gutter) pt-[calc(60px+40px)] pb-10 sm:items-center sm:gap-6 sm:text-center md:pointer-events-none md:w-full md:pb-24 md:*:pointer-events-auto lg:pt-[calc(88px+48px)]">
                <h1
                    id="hero-title"
                    className="max-w-[920px] font-serif text-display-section font-normal text-balance"
                >
                    <Trans i18nKey="landingPage.hero.title" />
                </h1>
                <p className="max-w-[620px] text-lead text-pretty text-ink-secondary">
                    {t("landingPage.hero.lead")}
                </p>
                <HeroSearch
                    className="mt-1 max-w-[720px] sm:mt-3"
                    placeholder={wall.placeholder}
                    onInteract={wall.stop}
                />
                <HeroStats />
                {wall.status === "off" ? null : (
                    <div className="-mx-(--page-gutter) flex flex-col gap-4 text-left md:hidden">
                        {narrowWall ? (
                            <HeroWallRow {...wallProps} onInteract={wall.stop} />
                        ) : (
                            <HeroWallRowSkeleton />
                        )}
                        {/* The control's row stays when the demo ends, so nothing below moves. */}
                        <div className="flex h-11 justify-end px-(--page-gutter)">
                            {narrowWall && wall.showControl ? (
                                <HeroWallControl
                                    paused={wall.paused}
                                    onToggle={wall.togglePause}
                                    {...controlFocus}
                                />
                            ) : null}
                        </div>
                    </div>
                )}
            </div>
            {wideWall && wall.showControl ? (
                <HeroWallControl
                    paused={wall.paused}
                    onToggle={wall.togglePause}
                    {...controlFocus}
                    className="absolute right-(--page-gutter) bottom-6 z-10 hidden md:inline-flex"
                />
            ) : null}
        </section>
    );
}
