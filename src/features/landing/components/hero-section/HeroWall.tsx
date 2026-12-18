import { Pause, Play } from "lucide-react";
import { type CSSProperties, memo, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { HeroShowcaseListing } from "@/data/internal/landing/HeroShowcase.ts";
import { formatCountryName } from "@/data/internal/geography/GeographicCodes.ts";
import { formatPrice } from "@/data/internal/price/Price.ts";
import { ListingImage } from "@/features/product/catalog/components/ListingImage.tsx";
import { ProductListingLink } from "@/features/product/catalog/components/ProductListingLink.tsx";
import { PartnerBadge } from "@/features/provider-status/components/PartnerBadge.tsx";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";
import { observeScrollFade } from "@/lib/ui/scrollFade.ts";
import { cn } from "@/lib/utils.ts";

/**
 * Columns of the widest wall, centred on the copy; the middle three sit behind it and stay dim.
 * Narrower screens drop the outer columns, as many as would sit off screen (see `useWallColumns`).
 */
const WALL_COLUMNS = 11;
const DIM_COLUMNS = new Set([4, 5, 6]);
/** Screen widths from which 7, 9 and 11 columns are needed: n columns of 178px, 18px apart. */
const SEVEN_COLUMNS_QUERY = "(min-width: 962px)";
const NINE_COLUMNS_QUERY = "(min-width: 1354px)";
const ELEVEN_COLUMNS_QUERY = "(min-width: 1746px)";
const CARDS_PER_COLUMN = 6;
/** Seconds per loop, alternating directions, so neighbouring columns never move in step. */
const COLUMN_DURATIONS = [118, 140, 104, 132, 112, 146, 124, 108, 136, 116, 128];
/** Cards in the phone row. */
const ROW_CARDS = 8;
/**
 * The phone card's text block. Its lines have fixed heights (the provider line fits the Partner
 * badge), so the skeleton built from the same classes holds exactly the card's height.
 */
const COMPACT_BODY_CLASS = "flex flex-col gap-0.5 px-2.5 pt-2 pb-2.5 text-meta";
const COMPACT_PROVIDER_LINE_CLASS = "flex h-5 items-center";
const COMPACT_LINE_CLASS = "h-[1lh]";
/** While the demo runs, the phone row drifts on this fast, in px per second. */
export const ROW_DRIFT_PX_PER_S = 20;
/** How long the outgoing cards take to leave before the next answer's cards deal in. */
export const ROW_LEAVE_MS = 280;
/** The gap between the new cards dealing in, in ms. */
const ROW_DEAL_STAGGER_MS = 70;
/** The phone row: a free sideways scroller, no snap points, its scrollbar hidden, its ends faded. */
const ROW_SCROLLER_CLASS =
    "scroll-fade-x overflow-x-auto overscroll-x-contain [--fade-size:var(--page-gutter)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
/** The cards' strip inside the scroller; the drift moves it by the fraction of a pixel. */
const ROW_STRIP_CLASS = "flex w-max gap-3 px-(--page-gutter) py-1";
/** The longest frame the drift takes into account, so a stall or a hidden tab never jumps it. */
const ROW_DRIFT_MAX_FRAME_MS = 100;

export type WallCardState = "idle" | "lit" | "dim";

type WallCardProps = {
    readonly listing: HeroShowcaseListing;
    readonly state: WallCardState;
    /** Delay of this card's part of the ripple, in ms. */
    readonly delay: number;
    /** Whether the card arrives with the answer (new objects) rather than only lighting up. */
    readonly enter: boolean;
    /** Whether the answer animates: the brass edge marks each lit card once. */
    readonly flash: boolean;
    readonly answerKey: string;
    readonly compact?: boolean;
};

/**
 * One listing on the wall: a link to its listing page for pointer users. The wall is hidden from
 * assistive technology and the card is out of the tab order, so keyboard and screen-reader users
 * are not walked through dozens of moving links; the search field is their way to the same objects.
 */
const WallCard = memo(function WallCard({
    listing,
    state,
    delay,
    enter,
    flash,
    answerKey,
    compact = false,
}: WallCardProps) {
    const { i18n } = useTranslation();
    const country = listing.country ? formatCountryName(listing.country, i18n.language) : undefined;
    const price = formatPrice(listing.price, i18n.language);

    return (
        <ProductListingLink
            productListingTitleSlugId={listing.productListingTitleSlugId}
            tabIndex={-1}
            className={cn(
                "pointer-events-auto block shrink-0",
                compact ? "w-[140px]" : "w-[178px]",
            )}
        >
            <span
                data-state={state}
                data-enter={(enter && !compact) || undefined}
                data-deal={(enter && compact) || undefined}
                className="catalogue-wall-card block"
                style={{ "--wall-delay": `${delay}ms` } as CSSProperties}
            >
                <span className="block overflow-hidden rounded-field bg-surface-sunken shadow-ring">
                    <span className="block aspect-4/5 bg-image-ground">
                        <ListingImage
                            image={{
                                url: new URL(listing.imageUrl),
                                prohibitedContentType: "NONE",
                            }}
                            showSensitiveContent={false}
                            alt=""
                            className="block"
                            renderFallback={() => null}
                        />
                    </span>
                    {compact ? (
                        <span className={COMPACT_BODY_CLASS}>
                            <span className={COMPACT_PROVIDER_LINE_CLASS}>
                                <ProviderName listing={listing} />
                            </span>
                            <span className={cn(COMPACT_LINE_CLASS, "truncate text-ink-muted")}>
                                {country}
                            </span>
                            <span className={cn(COMPACT_LINE_CLASS, "font-medium text-ink")}>
                                {price}
                            </span>
                        </span>
                    ) : (
                        <span className="flex flex-col gap-1.5 px-3 pt-2.5 pb-3">
                            <span className="line-clamp-2 min-h-[2lh] font-serif text-object-title-sm text-ink">
                                {listing.title}
                            </span>
                            <span className="text-meta">
                                <ProviderName listing={listing} />
                            </span>
                            <span className="flex justify-between gap-2 text-meta">
                                <span className="truncate text-ink-muted">{country}</span>
                                <span className="font-medium whitespace-nowrap text-ink">
                                    {price}
                                </span>
                            </span>
                        </span>
                    )}
                </span>
                {state === "lit" && flash ? (
                    <span key={answerKey} className="catalogue-wall-edge" />
                ) : null}
            </span>
        </ProductListingLink>
    );
});

/** The provider's name, and the Partner badge after it for partners. */
function ProviderName({ listing }: { readonly listing: HeroShowcaseListing }) {
    return (
        <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-ink-secondary">{listing.providerName}</span>
            {listing.partner ? <PartnerBadge size="sm" onInk className="shrink-0" /> : null}
        </span>
    );
}

type WallProps = {
    readonly listings: readonly HeroShowcaseListing[];
    /** `-1` before the first answer. */
    readonly answered: number;
    readonly answerKey: string;
    readonly animate: boolean;
    readonly still: boolean;
};

function cardState(answered: number, lit: boolean): WallCardState {
    if (answered < 0) return "idle";
    return lit ? "lit" : "dim";
}

/**
 * The wide wall: columns of listing cards drifting up and down behind the hero copy. Each column
 * holds its cards twice, so the loop has no seam. An answer ripples out from the search field:
 * the outer columns light up, the three behind the copy dim.
 */
export const HeroWallColumns = memo(function HeroWallColumns({
    listings,
    answered,
    answerKey,
    animate,
    still,
}: WallProps) {
    const centre = (WALL_COLUMNS - 1) / 2;
    const enter = animate && answerKey !== "first";
    const columns = useWallColumns();
    // The columns on screen, as positions in the widest wall, so each keeps its look and pace.
    const first = (WALL_COLUMNS - columns) / 2;

    return (
        <div
            aria-hidden="true"
            data-ready=""
            data-still={still || undefined}
            className="catalogue-wall pointer-events-none absolute inset-x-0 -top-10 -bottom-10 flex justify-center gap-[18px] overflow-hidden"
        >
            {Array.from({ length: columns }, (_, offset) => {
                const column = first + offset;
                const cards = Array.from(
                    { length: CARDS_PER_COLUMN },
                    (_, row) => listings[wallSlot(row, column, listings.length)],
                );
                const lit = !DIM_COLUMNS.has(column);
                return (
                    <div
                        key={column}
                        data-direction={column % 2 ? "down" : undefined}
                        className="catalogue-wall-track flex h-max shrink-0 flex-col gap-[18px]"
                        style={
                            {
                                "--wall-duration": `${COLUMN_DURATIONS[column]}s`,
                                marginTop: `${(column % 3) * -90}px`,
                            } as CSSProperties
                        }
                    >
                        {[...cards, ...cards].map((listing, index) => (
                            <WallCard
                                // biome-ignore lint/suspicious/noArrayIndexKey: slots repeat listings
                                key={`${answerKey}-${index}`}
                                listing={listing}
                                state={cardState(answered, lit)}
                                delay={
                                    animate
                                        ? Math.round(
                                              Math.abs(column - centre) * 110 +
                                                  Math.abs((index % CARDS_PER_COLUMN) - 2.5) * 50,
                                          )
                                        : 0
                                }
                                enter={enter}
                                flash={animate}
                                answerKey={answerKey}
                            />
                        ))}
                    </div>
                );
            })}
        </div>
    );
});

function greatestCommonDivisor(a: number, b: number): number {
    return b === 0 ? a : greatestCommonDivisor(b, a % b);
}

/**
 * Which listing fills a slot of the wide wall. Down a column the listings follow one another, so
 * no column repeats one (a step has at least six); each column starts further on by a stride
 * that shares no factor with their number, so no two columns start alike.
 */
export function wallSlot(row: number, column: number, count: number): number {
    const stride = [3, 7, 9, 11, 13].find((step) => greatestCommonDivisor(step, count) === 1) ?? 1;
    return (row + column * stride) % count;
}

/** How many columns the wall needs to reach both edges of the screen: 5, 7, 9 or 11. */
function useWallColumns(): number {
    const seven = useMediaQuery(SEVEN_COLUMNS_QUERY);
    const nine = useMediaQuery(NINE_COLUMNS_QUERY);
    const eleven = useMediaQuery(ELEVEN_COLUMNS_QUERY);
    if (eleven) return 11;
    if (nine) return 9;
    if (seven) return 7;
    return 5;
}

/** The ink pool behind the copy and search, over the wide wall. */
export function HeroWallVeil() {
    return (
        <div
            aria-hidden="true"
            className="catalogue-wall-veil pointer-events-none absolute inset-0"
        />
    );
}

type RowProps = WallProps & {
    /** The visitor touched, swiped or wheeled the row: the demo ends and the row is theirs. */
    readonly onInteract: () => void;
};

/** What a card shows that can change: the listing, and its price (a currency switch). */
function listingIds(listings: readonly HeroShowcaseListing[]): string {
    return listings
        .map(
            ({ productListingId, price }) => `${productListingId}:${price.amount}${price.currency}`,
        )
        .join(" ");
}

/**
 * The phone row: one row of cards under the stat line that scrolls sideways freely, with no snap
 * points. While the demo runs (not `still`) it drifts on smoothly by moving its real scroll
 * position, so a touch takes over without a jump; it stops at the end of the row. A later answer
 * swaps the row: the outgoing cards leave, the row returns to its start while they are gone and
 * the new cards deal in from the right. The first touch, swipe or wheel on the row ends the demo
 * through `onInteract`.
 */
export const HeroWallRow = memo(function HeroWallRow({
    listings,
    answered,
    answerKey,
    animate,
    still,
    onInteract,
}: RowProps) {
    const cards = listings.slice(0, ROW_CARDS);
    const ids = listingIds(cards);
    // The last cards shown, kept so they can leave when the next answer arrives.
    const [shown, setShown] = useState({ key: answerKey, ids, cards });
    // The answer whose outgoing cards have left; its own cards then deal in.
    const [cleared, setCleared] = useState<string | undefined>(undefined);
    const swapping =
        animate && answerKey !== shown.key && answerKey !== "first" && cleared !== answerKey;
    if (!swapping && (shown.key !== answerKey || shown.ids !== ids)) {
        setShown({ key: answerKey, ids, cards });
    }

    const scroller = useRef<HTMLDivElement | null>(null);
    const strip = useRef<HTMLDivElement | null>(null);
    const fadeCleanup = useRef<(() => void) | undefined>(undefined);
    const setScroller = useCallback((node: HTMLDivElement | null) => {
        fadeCleanup.current?.();
        scroller.current = node;
        fadeCleanup.current = observeScrollFade(node);
    }, []);

    useEffect(() => {
        if (!swapping) return;
        const timeout = setTimeout(() => {
            // Back to the start while the outgoing cards are gone; the scroller does not scroll smoothly.
            if (scroller.current) scroller.current.scrollLeft = 0;
            setCleared(answerKey);
        }, ROW_LEAVE_MS);
        return () => clearTimeout(timeout);
    }, [swapping, answerKey]);

    const drifting = !still && !swapping;
    useEffect(() => {
        const row = scroller.current;
        const cards = strip.current;
        if (!drifting || !row || !cards) return;
        // The drift moves the row's own scroll position, so a finger takes over from wherever it is.
        // Browsers keep scrollLeft in whole pixels, so the strip of cards takes the fraction and the
        // drift advances every frame. It stops at the end of the row.
        let end = row.scrollWidth - row.clientWidth;
        const resizes =
            typeof ResizeObserver === "undefined"
                ? undefined
                : new ResizeObserver(() => {
                      end = row.scrollWidth - row.clientWidth;
                  });
        resizes?.observe(row);
        let position = row.scrollLeft;
        let whole = Math.floor(position);
        let last: number | undefined;
        let frame: number | undefined;
        const step = (now: number) => {
            frame = undefined;
            // Picks up where something else (the swap's return to the start) left the row.
            if (Math.abs(row.scrollLeft - whole) > 2) position = row.scrollLeft;
            const elapsed = last === undefined ? 0 : Math.min(now - last, ROW_DRIFT_MAX_FRAME_MS);
            last = now;
            position = Math.min(end, position + (elapsed / 1000) * ROW_DRIFT_PX_PER_S);
            if (Math.floor(position) !== whole || row.scrollLeft !== whole) {
                whole = Math.floor(position);
                row.scrollLeft = whole;
            }
            const fraction = position - whole;
            cards.style.transform = fraction > 0 ? `translate3d(${-fraction}px, 0, 0)` : "";
            if (position < end) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => {
            if (frame !== undefined) cancelAnimationFrame(frame);
            resizes?.disconnect();
            cards.style.transform = "";
        };
    }, [drifting]);

    // The incoming cards as they are now (prices included); the snapshot only while it leaves.
    const visible = swapping ? shown : { key: answerKey, cards };
    const enter = animate && visible.key !== "first";

    return (
        <div
            aria-hidden="true"
            data-ready=""
            data-leaving={swapping || undefined}
            className="catalogue-wall catalogue-wall-row"
        >
            <div
                ref={setScroller}
                className={ROW_SCROLLER_CLASS}
                onPointerDown={onInteract}
                onTouchStart={onInteract}
                onWheel={onInteract}
            >
                <div ref={strip} className={ROW_STRIP_CLASS}>
                    {visible.cards.map((listing, index) => (
                        <WallCard
                            key={`${visible.key}-${listing.productListingId}`}
                            listing={listing}
                            state={cardState(answered, true)}
                            delay={animate ? index * ROW_DEAL_STAGGER_MS : 0}
                            enter={enter}
                            flash={animate}
                            answerKey={visible.key}
                            compact
                        />
                    ))}
                </div>
            </div>
        </div>
    );
});

/** Holds the phone row's height while the wall loads, so nothing below moves when it arrives. */
export function HeroWallRowSkeleton() {
    return (
        <div aria-hidden="true" className="flex gap-3 overflow-hidden px-(--page-gutter) py-1">
            {Array.from({ length: 3 }, (_, index) => (
                <div
                    // biome-ignore lint/suspicious/noArrayIndexKey: placeholder slots
                    key={index}
                    className="w-[140px] shrink-0 overflow-hidden rounded-field bg-surface-sunken shadow-ring"
                >
                    <div className="aspect-4/5 bg-line-subtle" />
                    <div className={COMPACT_BODY_CLASS}>
                        <div className={COMPACT_PROVIDER_LINE_CLASS} />
                        <div className={COMPACT_LINE_CLASS} />
                        <div className={COMPACT_LINE_CLASS} />
                    </div>
                </div>
            ))}
        </div>
    );
}

type HeroWallControlProps = {
    readonly paused: boolean;
    readonly onToggle: () => void;
    readonly onFocus?: () => void;
    readonly onBlur?: () => void;
    readonly className?: string;
};

/**
 * Pause / Play for the wall while its demo runs (WCAG 2.2.2): the label says what it does next,
 * and it carries no `aria-pressed`, so a screen reader never announces a pressed "Play".
 */
export function HeroWallControl({
    paused,
    onToggle,
    onFocus,
    onBlur,
    className,
}: HeroWallControlProps) {
    const { t } = useTranslation();
    const Icon = paused ? Play : Pause;

    return (
        <button
            type="button"
            onClick={onToggle}
            onFocus={onFocus}
            onBlur={onBlur}
            aria-label={t(
                paused ? "landingPage.hero.wall.playLabel" : "landingPage.hero.wall.pauseLabel",
            )}
            className={cn(
                "inline-flex h-11 cursor-pointer items-center gap-2 rounded-pill bg-surface/70 px-4 font-mono text-label text-ink-secondary uppercase shadow-ring backdrop-blur-sm transition-colors hover:text-ink",
                "focus-ring",
                className,
            )}
        >
            <Icon aria-hidden="true" className="size-3.5" fill="currentColor" strokeWidth={1.8} />
            {t(paused ? "landingPage.hero.wall.play" : "landingPage.hero.wall.pause")}
        </button>
    );
}
