import { cn } from "@/lib/utils.ts";

export {
    OPTION_CARD_CLASS,
    TEXT_LINK_CLASS,
} from "@/features/partner/common/lib/partnerDashboardStyles.ts";

/** Class names shared by the admin pages (design page "Admin"). */

/** A record page's title (an organization, a listing, an auction). */
export const ADMIN_RECORD_TITLE_CLASS =
    "font-serif text-stat font-normal break-words sm:text-display-section";

/** A section heading inside a page or dialog. */
export const ADMIN_SECTION_TITLE_CLASS = "font-serif text-title-sm font-normal";

/** Larger section heading on record pages. */
export const ADMIN_PAGE_SECTION_TITLE_CLASS = "font-serif text-title-md font-normal";

/** A native select styled as a field; pair with a chevron icon positioned inside. */
export const ADMIN_SELECT_CLASS = cn(
    "h-11 w-full min-w-0 cursor-pointer appearance-none rounded-md border-0 bg-surface py-0 pr-9 pl-3 text-body text-ink shadow-field pointer-coarse:text-field aria-invalid:shadow-[inset_0_0_0_1.5px_var(--oxblood)] disabled:cursor-not-allowed disabled:opacity-60",
    "focus-ring",
);

/** A raised panel (cards, the filter panel, location cards). */
export const ADMIN_PANEL_CLASS = "rounded-panel bg-surface-raised shadow-ring";

/** An inset block on a raised ground (inside dialogs). */
export const ADMIN_INSET_CLASS = "rounded-md bg-surface shadow-ring";

/** Small filled tag (role, tier, scope). */
export const ADMIN_TAG_CLASS =
    "inline-flex items-center rounded-sm bg-surface-sunken px-2 py-0.5 text-meta whitespace-nowrap text-ink";

/** Strong tag (Administrator, explicit grant). */
export const ADMIN_STRONG_TAG_CLASS =
    "inline-flex items-center rounded-sm bg-ink px-2 py-0.5 text-meta whitespace-nowrap text-surface";

/** Mono identifier text. */
export const ADMIN_MONO_CLASS = "font-mono text-meta break-all text-ink-secondary";

/** Record dialog content (a raised card with a menu shadow). */
export const ADMIN_DIALOG_CONTENT_CLASS =
    "max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-card p-0";
