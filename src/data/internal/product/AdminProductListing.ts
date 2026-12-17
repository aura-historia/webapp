import type {
    AdminProductListingAuction as AdminProductListingAuctionData,
    AdminProductListingInspection,
    AdminProductListingMutation as AdminProductListingMutationData,
    AdminProductListingPage as AdminProductListingPageData,
    AdminProductListingSummary as AdminProductListingSummaryData,
    LocalizedTextData,
    ProductListingTakedownData,
    UpdateAdminProductListing,
} from "@/client";
import {
    type LISTING_AVAILABILITIES,
    type ListingAvailability,
    type ListingLifecycle,
    type ListingPrice,
    type ListingPriceEstimate,
    mapListingAvailability,
    mapListingLifecycle,
    mapListingPrice,
    mapListingPriceEstimate,
} from "@/data/internal/product/ProductListingDomain.ts";
import type { SourceTextLanguage } from "@/data/internal/common/Language.ts";
import {
    mapProductListingSource,
    type ProductListingSource,
} from "@/data/internal/product/ProductListingSource.ts";

/** Original source text in its declared language; never a translation. */
export type AdminProductListingText = {
    readonly text: string;
    readonly language: string;
};

/**
 * Authoritative administration projection of a listing, including retained withdrawn listings.
 * Prices and estimates keep their source currency; there is no display conversion.
 */
export type AdminProductListingSummary = {
    readonly productListingId: string;
    readonly productListingTitleSlugId: string;
    readonly source: ProductListingSource;
    /** Unique only within `source`. */
    readonly sourceListingId: string;
    readonly title: AdminProductListingText | null;
    readonly price: ListingPrice | null;
    readonly priceEstimateMin: ListingPriceEstimate | null;
    readonly priceEstimateMax: ListingPriceEstimate | null;
    readonly availability: ListingAvailability | null;
    readonly lifecycle: ListingLifecycle;
    readonly auctionId: string | null;
    readonly expectedVersion: number;
    readonly created: Date;
    readonly updated: Date;
};

/** Listing-owned Auction membership and lot facts; each fact may exist without an Auction ID. */
export type AdminProductListingAuction = {
    readonly auctionId: string | null;
    readonly lotNumber: string | null;
    readonly cataloguePosition: number | null;
    readonly biddingOpens: Date | null;
    readonly scheduledCloses: Date | null;
    readonly reportedClosedAt: Date | null;
};

export type AdminProductListingSaleObservation = {
    readonly observedAt: Date;
    readonly fxRateId: string;
};

/** The details carry no description: it is write-only (see `AdminProductListingPatch`). */
/** The decision that took a listing down. IDs are plain identifiers that may name deleted records. */
export type AdminProductListingTakedown = {
    readonly reason: ProductListingTakedownData["reason"];
    /** Present exactly for `CONTENT_NOTICE`. */
    readonly contentNoticeId?: string;
    readonly takenDownAt: Date;
    /** The deciding administrator's user ID. */
    readonly takenDownBy: string;
};

export type AdminProductListingDetail = AdminProductListingSummary & {
    readonly url: string;
    /** Privileged canonical image URLs in source order; never preview them automatically. */
    readonly images: readonly string[];
    readonly auction: AdminProductListingAuction | null;
    readonly saleObservation: AdminProductListingSaleObservation | null;
    /** Present exactly while the listing is taken down; it is then `WITHDRAWN`. */
    readonly takedown?: AdminProductListingTakedown;
};

export type AdminProductListingPage = {
    readonly items: readonly AdminProductListingSummary[];
    /** Opaque cursor; pass it back unchanged with the same filters, sort, order and size. */
    readonly searchAfter?: string;
};

export type AdminProductListingMutationOutcome = "CHANGED" | "UNCHANGED";

export type AdminProductListingMutationResult = {
    readonly productListingId: string;
    /** The version after the command; unchanged for an `UNCHANGED` outcome. */
    readonly expectedVersion: number;
    readonly outcome: AdminProductListingMutationOutcome;
};

export type AdminProductListingTimingPatch = {
    readonly biddingOpens?: Date | null;
    readonly scheduledCloses?: Date | null;
    readonly reportedClosedAt?: Date | null;
};

/** Omitted members keep their facts; `auctionId: null` detaches membership only. */
export type AdminProductListingAuctionPatch = {
    readonly auctionId?: string | null;
    readonly lotNumber?: string | null;
    readonly cataloguePosition?: number | null;
    readonly timing?: AdminProductListingTimingPatch;
};

/** Replacement original text; the language is the text's own, never a translation target. */
export type AdminProductListingTextPatch = {
    readonly text: string;
    readonly language: SourceTextLanguage;
};

/**
 * Editable facts only. Omission preserves, `null` clears the title, description, price, an
 * estimate or availability. URL, images and the auction object are never null; `images: []`
 * empties the collection. The description is write-only: no read returns it, so a patch can set
 * or clear it but never compares against it.
 */
export type AdminProductListingPatch = {
    readonly title?: AdminProductListingTextPatch | null;
    readonly description?: AdminProductListingTextPatch | null;
    readonly price?: ListingPrice | null;
    readonly priceEstimateMin?: ListingPriceEstimate | null;
    readonly priceEstimateMax?: ListingPriceEstimate | null;
    readonly availability?: (typeof LISTING_AVAILABILITIES)[number] | null;
    readonly url?: string;
    readonly images?: readonly string[];
    readonly auction?: AdminProductListingAuctionPatch;
};

/** Responses omit absent members; an omitted member maps to `null`. */
function mapText(text: LocalizedTextData | undefined): AdminProductListingText | null {
    return text == null ? null : { text: text.text, language: text.language };
}

function mapNullableDate(value: string | undefined): Date | null {
    return value == null ? null : new Date(value);
}

export function mapAdminProductListingSummary(
    data: AdminProductListingSummaryData,
): AdminProductListingSummary {
    return {
        productListingId: data.productListingId,
        productListingTitleSlugId: data.productListingTitleSlugId,
        source: mapProductListingSource(data.source),
        sourceListingId: data.sourceListingId,
        title: mapText(data.title),
        price: mapListingPrice(data.price) ?? null,
        priceEstimateMin: mapListingPriceEstimate(data.priceEstimateMin) ?? null,
        priceEstimateMax: mapListingPriceEstimate(data.priceEstimateMax) ?? null,
        availability: mapListingAvailability(data.availability),
        lifecycle: mapListingLifecycle(data.lifecycle),
        auctionId: data.auctionId ?? null,
        expectedVersion: data.expectedVersion,
        created: new Date(data.created),
        updated: new Date(data.updated),
    };
}

function mapAuction(
    data: AdminProductListingAuctionData | undefined,
): AdminProductListingAuction | null {
    if (data == null) return null;
    return {
        auctionId: data.auctionId ?? null,
        lotNumber: data.lotNumber ?? null,
        cataloguePosition: data.cataloguePosition ?? null,
        biddingOpens: mapNullableDate(data.timing.biddingOpens),
        scheduledCloses: mapNullableDate(data.timing.scheduledCloses),
        reportedClosedAt: mapNullableDate(data.timing.reportedClosedAt),
    };
}

export function mapAdminProductListingDetail(
    data: AdminProductListingInspection,
): AdminProductListingDetail {
    return {
        ...mapAdminProductListingSummary(data),
        url: data.url,
        images: [...data.images],
        auction: mapAuction(data.auction),
        saleObservation:
            data.saleObservation == null
                ? null
                : {
                      observedAt: new Date(data.saleObservation.observedAt),
                      fxRateId: data.saleObservation.fxRateId,
                  },
        ...(data.takedown ? { takedown: mapTakedown(data.takedown) } : {}),
    };
}

function mapTakedown(data: ProductListingTakedownData): AdminProductListingTakedown {
    return {
        reason: data.reason,
        ...(data.reason === "CONTENT_NOTICE" && data.contentNoticeId
            ? { contentNoticeId: data.contentNoticeId }
            : {}),
        takenDownAt: new Date(data.takenDownAt),
        takenDownBy: data.takenDownBy,
    };
}

/** The page reports no total; its `size` is only the returned item count. */
export function mapAdminProductListingPage(
    data: AdminProductListingPageData,
): AdminProductListingPage {
    return {
        items: data.items.map(mapAdminProductListingSummary),
        ...(data.searchAfter !== undefined && { searchAfter: data.searchAfter }),
    };
}

export function mapAdminProductListingMutation(
    data: AdminProductListingMutationData,
): AdminProductListingMutationResult {
    return {
        productListingId: data.productListingId,
        expectedVersion: data.expectedVersion,
        outcome: data.outcome,
    };
}

function mapTimingPatch(
    timing: AdminProductListingTimingPatch,
): NonNullable<NonNullable<UpdateAdminProductListing["auction"]>["timing"]> {
    const toInstant = (value: Date | null) => (value === null ? null : value.toISOString());
    return {
        ...(timing.biddingOpens !== undefined && {
            biddingOpens: toInstant(timing.biddingOpens),
        }),
        ...(timing.scheduledCloses !== undefined && {
            scheduledCloses: toInstant(timing.scheduledCloses),
        }),
        ...(timing.reportedClosedAt !== undefined && {
            reportedClosedAt: toInstant(timing.reportedClosedAt),
        }),
    };
}

function mapAuctionPatch(
    auction: AdminProductListingAuctionPatch,
): NonNullable<UpdateAdminProductListing["auction"]> {
    return {
        ...(auction.auctionId !== undefined && { auctionId: auction.auctionId }),
        ...(auction.lotNumber !== undefined && { lotNumber: auction.lotNumber }),
        ...(auction.cataloguePosition !== undefined && {
            cataloguePosition: auction.cataloguePosition,
        }),
        // An omitted or null container preserves every instant, so only changed instants are sent.
        ...(auction.timing !== undefined && { timing: mapTimingPatch(auction.timing) }),
    };
}

function mapPrice(price: ListingPrice | null): UpdateAdminProductListing["price"] {
    if (price === null) return null;
    if (price.type === "ON_REQUEST") return { type: "ON_REQUEST" };
    if (price.type === "RANGE") {
        return { type: "RANGE", currency: price.currency, min: price.min, max: price.max };
    }
    return { type: "MONETARY", currency: price.currency, amount: price.amount };
}

function mapTextPatch(text: AdminProductListingTextPatch | null) {
    return text === null ? null : { text: text.text, language: text.language };
}

function mapEstimate(estimate: ListingPriceEstimate | null) {
    return estimate === null ? null : { currency: estimate.currency, amount: estimate.amount };
}

/**
 * Builds the PATCH body member by member. Omitted members are absent from the body, so the
 * backend keeps them; the detail DTO is never round-tripped.
 */
export function mapToBackendAdminProductListingPatch(
    patch: AdminProductListingPatch,
    expectedVersion: number,
): UpdateAdminProductListing {
    return {
        expectedVersion,
        ...(patch.title !== undefined && { title: mapTextPatch(patch.title) }),
        ...(patch.description !== undefined && {
            description: mapTextPatch(patch.description),
        }),
        ...(patch.price !== undefined && { price: mapPrice(patch.price) }),
        ...(patch.priceEstimateMin !== undefined && {
            priceEstimateMin: mapEstimate(patch.priceEstimateMin),
        }),
        ...(patch.priceEstimateMax !== undefined && {
            priceEstimateMax: mapEstimate(patch.priceEstimateMax),
        }),
        ...(patch.availability !== undefined && { availability: patch.availability }),
        ...(patch.url !== undefined && { url: patch.url }),
        ...(patch.images !== undefined && { images: [...patch.images] }),
        ...(patch.auction !== undefined && { auction: mapAuctionPatch(patch.auction) }),
    };
}
