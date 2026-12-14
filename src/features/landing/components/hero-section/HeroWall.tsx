import { Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { HeroShowcaseListing } from "@/data/internal/landing/HeroShowcase.ts";
import { formatCountryName } from "@/data/internal/geography/GeographicCodes.ts";
import { formatPrice } from "@/data/internal/price/Price.ts";
import { ListingImage } from "@/features/product/catalog/components/ListingImage.tsx";
import { ProductListingLink } from "@/features/product/catalog/components/ProductListingLink.tsx";
import { PartnerBadge } from "@/features/provider-status/components/PartnerBadge.tsx";
import { cn } from "@/lib/utils.ts";

/** Columns of the wide wall, centred on the copy; the middle three sit behind it and stay dim. */
const WALL_COLUMNS = 11;
const DIM_COLUMNS = new Set([4, 5, 6]);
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
const ROW_DURATION = 80;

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
function WallCard({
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
                data-enter={enter || undefined}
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
}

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
export function HeroWallColumns({ listings, answered, answerKey, animate, still }: WallProps) {
    const centre = (WALL_COLUMNS - 1) / 2;
    const enter = animate && answerKey !== "first";

    return (
        <div
            aria-hidden="true"
            data-ready=""
            data-still={still || undefined}
            className="catalogue-wall pointer-events-none absolute inset-x-0 -top-10 -bottom-10 flex justify-center gap-[18px] overflow-hidden"
        >
            {Array.from({ length: WALL_COLUMNS }, (_, column) => {
                const cards = Array.from(
                    { length: CARDS_PER_COLUMN },
                    (_, row) => listings[(row * WALL_COLUMNS + column * 2) % listings.length],
                );
                const lit = !DIM_COLUMNS.has(column);
                return (
                    <div
                        // biome-ignore lint/suspicious/noArrayIndexKey: columns are fixed positions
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

/** The phone row: one row of cards drifting sideways under the stat line. */
export function HeroWallRow({ listings, answered, answerKey, animate, still }: WallProps) {
    const cards = Array.from(
        { length: ROW_CARDS },
        (_, index) => listings[index % listings.length],
    );
    const enter = animate && answerKey !== "first";

    return (
        <div
            aria-hidden="true"
            data-ready=""
            data-still={still || undefined}
            className="catalogue-wall relative overflow-hidden py-1 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
        >
            <div
                data-direction="side"
                className="catalogue-wall-track flex w-max gap-3"
                style={{ "--wall-duration": `${ROW_DURATION}s` } as CSSProperties}
            >
                {[...cards, ...cards].map((listing, index) => (
                    <WallCard
                        // biome-ignore lint/suspicious/noArrayIndexKey: slots repeat listings
                        key={`${answerKey}-${index}`}
                        listing={listing}
                        state={cardState(answered, true)}
                        delay={animate ? (index % ROW_CARDS) * 80 : 0}
                        enter={enter}
                        flash={animate}
                        answerKey={answerKey}
                        compact
                    />
                ))}
            </div>
        </div>
    );
}

/** Holds the phone row's height while the wall loads, so nothing below moves when it arrives. */
export function HeroWallRowSkeleton() {
    return (
        <div aria-hidden="true" className="flex gap-3 overflow-hidden py-1">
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
