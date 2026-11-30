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
