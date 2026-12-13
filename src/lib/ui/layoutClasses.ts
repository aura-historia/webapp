/**
 * Class strings shared across features. Prefer a shared component (see
 * `docs/shared-components.md`); these exist for layout that has no element of its own.
 */

/**
 * The page column: the content width plus the page gutter on each side. Watchlist, account,
 * search filter, notification, provider, listing detail, partner, admin and content notice pages.
 */
export const PAGE_COLUMN_CLASS =
    "mx-auto w-full max-w-[calc(var(--container-content)+2*var(--page-gutter))] px-(--page-gutter)";

/** Hatched ground behind a missing or hidden object photo. */
export const HATCHED_PLACEHOLDER_CLASS =
    "bg-[repeating-linear-gradient(135deg,#e9e1d3_0_12px,#e3d9c9_12px_24px)] text-ink-muted";

/**
 * A chapter opener split in two from 1080px: the heading on the left, its companion (an intro, an
 * action, a contact field) on the right. Press and careers pages.
 */
export const CHAPTER_SPLIT_CLASS =
    "grid gap-4 sm:gap-6 min-[1080px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] min-[1080px]:items-end min-[1080px]:gap-[clamp(40px,6vw,96px)]";

/** The intro paragraph beside a chapter heading. */
export const CHAPTER_INTRO_CLASS =
    "max-w-[540px] text-body text-pretty text-ink-secondary sm:text-body-lg";
