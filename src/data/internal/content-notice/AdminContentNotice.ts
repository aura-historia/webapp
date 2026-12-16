import type {
    AdminContentNoticeCollectionData,
    AdminContentNoticeDetailsData,
    AdminContentNoticeReceiptData,
    AdminContentNoticeSummaryData,
    AdminContentNoticeTargetData,
    AdminSearchContentNoticesData,
    ContentNoticeDecisionData,
    ContentNoticeReasonCategoryData,
    ContentNoticeSubmitterRoleData,
    ContentNoticeStateData,
    ContentNoticeTargetTypeData,
    DecideContentNoticeData,
    DecidedContentNoticeData,
    LanguageData,
    ListingIngestionMethodData,
    ListingLifecycleData,
} from "@/client";
import {
    type AdminListingSourceLifecycle,
    type AdminListingSourceListingJob,
    mapToAdminListingSourceListingJob,
} from "@/data/internal/listing-source/AdminListingSource.ts";
import { isCalendarDay } from "@/data/internal/partner-application/AdminPartnershipApplication.ts";

export const ADMIN_CONTENT_NOTICE_PAGE_SIZE = 25;

export const CONTENT_NOTICE_TARGET_TYPES = [
    "PRODUCT_LISTING",
    "LISTING_SOURCE",
] as const satisfies readonly ContentNoticeTargetTypeData[];

export const CONTENT_NOTICE_REASONS = [
    "PROVIDER_OPT_OUT",
    "RIGHTS_INFRINGEMENT",
    "ILLEGAL_CONTENT",
    "INCORRECT_INFORMATION",
    "OTHER",
] as const satisfies readonly ContentNoticeReasonCategoryData[];

export const CONTENT_NOTICE_ROLES = [
    "PROVIDER",
    "RIGHTS_HOLDER",
    "ILLEGAL_CONTENT_REPORTER",
    "OTHER",
] as const satisfies readonly ContentNoticeSubmitterRoleData[];

export const CONTENT_NOTICE_STATES = [
    "SUBMITTED",
    "APPROVED",
    "REJECTED",
] as const satisfies readonly ContentNoticeStateData[];

/** The list's state filter: one state, or `ALL` for none. Without a value the list shows `SUBMITTED`. */
export const CONTENT_NOTICE_STATE_FILTERS = [...CONTENT_NOTICE_STATES, "ALL"] as const;

/** The longest rejection reason the API accepts, in characters after trimming. */
export const CONTENT_NOTICE_REJECTION_REASON_MAX_LENGTH = 5000;

export type ContentNoticeTargetType = (typeof CONTENT_NOTICE_TARGET_TYPES)[number];
export type ContentNoticeReason = (typeof CONTENT_NOTICE_REASONS)[number];
export type ContentNoticeRole = (typeof CONTENT_NOTICE_ROLES)[number];
/** `SUBMITTED` until decided; a state this client does not know yet maps to `UNKNOWN`. */
export type ContentNoticeState = (typeof CONTENT_NOTICE_STATES)[number] | "UNKNOWN";
export type ContentNoticeStateFilter = (typeof CONTENT_NOTICE_STATE_FILTERS)[number];
export type ContentNoticeReceiptStatus = AdminContentNoticeReceiptData["status"];
export type ContentNoticeOutcome = ContentNoticeDecisionData["outcome"];
export type ContentNoticeRemovalEffect = NonNullable<ContentNoticeDecisionData["removalEffect"]>;

export type AdminContentNoticeTarget = {
    readonly type: ContentNoticeTargetType;
    readonly listingSourceId: string;
    /** Present exactly for `PRODUCT_LISTING` targets. */
    readonly productListingId?: string;
};

/** One row of the review queue. Contains personal data (the notifier's name and e-mail). */
export type AdminContentNoticeSummary = {
    readonly id: string;
    readonly state: ContentNoticeState;
    readonly created: Date;
    readonly target: AdminContentNoticeTarget;
    /** The listing source's name at submission. */
    readonly listingSourceName: string;
    /** The listing's title at submission; missing for sources and untitled listings. */
    readonly productListingTitle?: string;
    /** Whether the source's operator was a partner at submission. */
    readonly partner: boolean;
    readonly role: ContentNoticeRole;
    readonly reason: ContentNoticeReason;
    readonly submitterName?: string;
    readonly submitterEmail?: string;
};

export type AdminContentNoticeCurrentSource =
    | { readonly exists: false }
    | {
          readonly exists: true;
          readonly name: string;
          readonly slugId: string;
          readonly ingestionMethods: readonly ListingIngestionMethodData[];
          readonly partner: boolean;
          readonly lifecycle?: AdminListingSourceLifecycle;
      };

export type AdminContentNoticeCurrentListing =
    | { readonly exists: false }
    | { readonly exists: true; readonly lifecycle?: ListingLifecycleData };

export type AdminContentNoticeReceipt = {
    readonly status: ContentNoticeReceiptStatus;
    readonly attempts: number;
    readonly deliveredAt?: Date;
};

/** An administrator's final decision. Contains personal data when the reason quotes it. */
export type AdminContentNoticeDecision = {
    readonly outcome: ContentNoticeOutcome;
    readonly decidedAt: Date;
    /** The deciding administrator's user ID. */
    readonly decidedBy: string;
    /** What the approval's removal found; present exactly for `APPROVED`. */
    readonly removalEffect?: ContentNoticeRemovalEffect;
    /** The reason sent to the notifier; present exactly for `REJECTED`. */
    readonly rejectionReason?: string;
};

/** Where an approval's removal stands now. */
export type AdminContentNoticeRemoval = {
    /** Whether the source is withdrawn, or the listing taken down, for this notice now. */
    readonly inForce: boolean;
    /** The source's listing withdrawal, while it is withdrawn for this notice. */
    readonly listingJob?: AdminListingSourceListingJob;
};

/** One notice for review. Contains personal data. */
export type AdminContentNotice = {
    readonly id: string;
    readonly state: ContentNoticeState;
    readonly created: Date;
    readonly updated: Date;
    /** The `expectedVersion` of a decision. */
    readonly version: number;
    readonly target: AdminContentNoticeTarget;
    /** The target as it was at submission; it never changes. */
    readonly snapshot: {
        readonly listingSourceName: string;
        readonly listingSourceUrl?: string;
        readonly partner: boolean;
        readonly productListingTitle?: string;
        readonly productListingUrl?: string;
    };
    /** The target as it is now. */
    readonly current: {
        readonly listingSource: AdminContentNoticeCurrentSource;
        /** Only for `PRODUCT_LISTING` targets. */
        readonly productListing?: AdminContentNoticeCurrentListing;
    };
    readonly role: ContentNoticeRole;
    readonly reason: ContentNoticeReason;
    /** Missing only for `PROVIDER_OPT_OUT`. */
    readonly explanation?: string;
    readonly additionalUrls: readonly string[];
    readonly submitter: {
        readonly name?: string;
        readonly email?: string;
        readonly language: LanguageData;
    };
    /** Missing when no receipt was enqueued, always the case without an e-mail address. */
    readonly receipt?: AdminContentNoticeReceipt;
    /** Present exactly when the notice is `APPROVED` or `REJECTED`. */
    readonly decision?: AdminContentNoticeDecision;
    /** The decision e-mail; missing while open and when none was enqueued (no e-mail address). */
    readonly decisionEmail?: AdminContentNoticeReceipt;
    /** Present exactly when the notice is `APPROVED`. */
    readonly removal?: AdminContentNoticeRemoval;
};

/** The result of a decision; read the notice again for its e-mail and removal. */
export type AdminContentNoticeDecided = {
    readonly id: string;
    readonly state: ContentNoticeOutcome;
    readonly version: number;
    readonly decision: AdminContentNoticeDecision;
};

export type AdminContentNoticePage = {
    readonly items: readonly AdminContentNoticeSummary[];
    readonly searchAfter?: string;
};

/** The list filters, as kept in the URL. Each API filter takes one value. */
export type AdminContentNoticeFilters = {
    /** Missing means open notices (`SUBMITTED`); `ALL` lists every state. */
    readonly state?: ContentNoticeStateFilter;
    readonly targetType?: ContentNoticeTargetType;
    readonly reason?: ContentNoticeReason;
    readonly role?: ContentNoticeRole;
    readonly sourceId?: string;
    readonly productListingId?: string;
    /** UTC calendar days, `YYYY-MM-DD`. */
    readonly receivedFrom?: string;
    readonly receivedTo?: string;
    /** Newest first unless `asc`. */
    readonly order?: "asc";
};

export type AdminContentNoticeSearchQuery = NonNullable<AdminSearchContentNoticesData["query"]>;

function optionalText(value: string | undefined): string | undefined {
    const text = value?.trim();
    return text || undefined;
}

function mapState(state: string): ContentNoticeState {
    return CONTENT_NOTICE_STATES.find((known) => known === state) ?? "UNKNOWN";
}

function mapEmail(data: AdminContentNoticeReceiptData): AdminContentNoticeReceipt {
    return {
        status: data.status,
        attempts: data.attempts,
        deliveredAt: data.deliveredAt ? new Date(data.deliveredAt) : undefined,
    };
}

function mapDecision(data: ContentNoticeDecisionData): AdminContentNoticeDecision {
    const rejectionReason = optionalText(data.rejectionReason);
    return {
        outcome: data.outcome,
        decidedAt: new Date(data.decidedAt),
        decidedBy: data.decidedBy,
        ...(data.outcome === "APPROVED" && data.removalEffect
            ? { removalEffect: data.removalEffect }
            : {}),
        ...(data.outcome === "REJECTED" && rejectionReason ? { rejectionReason } : {}),
    };
}

function mapTarget(target: AdminContentNoticeTargetData): AdminContentNoticeTarget {
    return target.type === "PRODUCT_LISTING" && target.productListingId
        ? {
              type: "PRODUCT_LISTING",
              listingSourceId: target.listingSourceId,
              productListingId: target.productListingId,
          }
        : { type: "LISTING_SOURCE", listingSourceId: target.listingSourceId };
}

export function mapToAdminContentNoticeSummary(
    data: AdminContentNoticeSummaryData,
): AdminContentNoticeSummary {
    return {
        id: data.contentNoticeId,
        state: mapState(data.state),
        created: new Date(data.created),
        target: mapTarget(data.target),
        listingSourceName: data.listingSourceName,
        productListingTitle: optionalText(data.productListingTitle),
        partner: data.partner,
        role: data.submitterRole,
        reason: data.reasonCategory,
        submitterName: optionalText(data.submitterName),
        submitterEmail: optionalText(data.submitterEmail),
    };
}

export function mapToAdminContentNoticePage(
    data: AdminContentNoticeCollectionData,
): AdminContentNoticePage {
    return {
        items: data.items.map(mapToAdminContentNoticeSummary),
        searchAfter: data.searchAfter || undefined,
    };
}

export function mapToAdminContentNotice(data: AdminContentNoticeDetailsData): AdminContentNotice {
    const target = mapTarget(data.target);
    const source = data.currentTarget.listingSource;
    const listing = data.currentTarget.productListing;
    return {
        id: data.contentNoticeId,
        state: mapState(data.state),
        created: new Date(data.created),
        updated: new Date(data.updated),
        version: data.version,
        target,
        snapshot: {
            listingSourceName: data.targetSnapshot.listingSourceName,
            listingSourceUrl: optionalText(data.targetSnapshot.listingSourceUrl),
            partner: data.targetSnapshot.partner,
            productListingTitle: optionalText(data.targetSnapshot.productListingTitle),
            productListingUrl: optionalText(data.targetSnapshot.productListingUrl),
        },
        current: {
            listingSource:
                source.exists && source.name && source.slugId
                    ? {
                          exists: true,
                          name: source.name,
                          slugId: source.slugId,
                          ingestionMethods: source.ingestionMethods ?? [],
                          partner: source.partner ?? false,
                          lifecycle: source.lifecycle,
                      }
                    : { exists: false },
            ...(target.type === "PRODUCT_LISTING" && {
                productListing: listing?.exists
                    ? { exists: true, lifecycle: listing.lifecycle }
                    : { exists: false },
            }),
        },
        role: data.submitterRole,
        reason: data.reasonCategory,
        explanation: optionalText(data.explanation),
        additionalUrls: data.additionalUrls,
        submitter: {
            name: optionalText(data.submitter.name),
            email: optionalText(data.submitter.email),
            language: data.submitter.language,
        },
        receipt: data.receipt && mapEmail(data.receipt),
        decision: data.decision && mapDecision(data.decision),
        decisionEmail: data.decisionEmail && mapEmail(data.decisionEmail),
        removal: data.removal && {
            inForce: data.removal.inForce,
            ...(data.removal.listingJob
                ? { listingJob: mapToAdminListingSourceListingJob(data.removal.listingJob) }
                : {}),
        },
    };
}

export function mapToAdminContentNoticeDecided(
    data: DecidedContentNoticeData,
): AdminContentNoticeDecided {
    return {
        id: data.contentNoticeId,
        state: data.state,
        version: data.version,
        decision: mapDecision(data.decision),
    };
}

/** Whether a code point is a control character the API refuses; line breaks and tabs stay. */
function isRefusedControlCharacter(codePoint: number): boolean {
    const allowed = codePoint === 0x09 || codePoint === 0x0a || codePoint === 0x0d;
    // C0, DEL and C1: every Unicode control character.
    return !allowed && (codePoint < 0x20 || (codePoint >= 0x7f && codePoint <= 0x9f));
}

/** The reason as the API stores it: trimmed, without refused control characters. */
export function normalizeRejectionReason(value: string): string {
    return [...value]
        .filter((character) => !isRefusedControlCharacter(character.codePointAt(0) ?? 0))
        .join("")
        .trim();
}

/** Characters as the API counts them (code points, not UTF-16 units), after normalization. */
export function rejectionReasonLength(value: string): number {
    return [...normalizeRejectionReason(value)].length;
}

export type AdminContentNoticeDecisionInput =
    | { readonly outcome: "APPROVED"; readonly expectedVersion: number }
    | {
          readonly outcome: "REJECTED";
          readonly rejectionReason: string;
          readonly expectedVersion: number;
      };

export function buildDecideContentNoticeData(
    input: AdminContentNoticeDecisionInput,
): DecideContentNoticeData {
    return input.outcome === "APPROVED"
        ? { outcome: "APPROVED", expectedVersion: input.expectedVersion }
        : {
              outcome: "REJECTED",
              rejectionReason: normalizeRejectionReason(input.rejectionReason),
              expectedVersion: input.expectedVersion,
          };
}

function dayBound(day: string | undefined, bound: "start" | "end"): string | undefined {
    if (!day || !isCalendarDay(day)) return undefined;
    return bound === "start" ? `${day}T00:00:00.000Z` : `${day}T23:59:59.999Z`;
}

/** Builds the search query; the cursor must be sent with unchanged filters and sort. */
export function mapToAdminContentNoticeSearchQuery(
    filters: AdminContentNoticeFilters,
    searchAfter?: string,
    size = ADMIN_CONTENT_NOTICE_PAGE_SIZE,
): AdminContentNoticeSearchQuery {
    const query: AdminContentNoticeSearchQuery = { size };
    if (filters.state !== "ALL") query.state = filters.state ?? "SUBMITTED";
    if (filters.targetType) query.targetType = filters.targetType;
    if (filters.reason) query.reasonCategory = filters.reason;
    if (filters.role) query.submitterRole = filters.role;
    const listingSourceId = optionalText(filters.sourceId);
    if (listingSourceId) query.listingSourceId = listingSourceId;
    const productListingId = optionalText(filters.productListingId);
    if (productListingId) query.productListingId = productListingId;
    const createdMin = dayBound(filters.receivedFrom, "start");
    if (createdMin) query["created[min]"] = createdMin;
    const createdMax = dayBound(filters.receivedTo, "end");
    if (createdMax) query["created[max]"] = createdMax;
    // The API's default is newest first; it needs sort and order together.
    if (filters.order === "asc") {
        query.sort = "created";
        query.order = "asc";
    }
    if (searchAfter) query.searchAfter = searchAfter;
    return query;
}

/** The title an admin recognises the notice by: the listing title or the source name at submission. */
export function adminContentNoticeTitle(notice: {
    readonly target: AdminContentNoticeTarget;
    readonly listingSourceName: string;
    readonly productListingTitle?: string;
}): string | undefined {
    return notice.target.type === "LISTING_SOURCE"
        ? notice.listingSourceName
        : notice.productListingTitle;
}
