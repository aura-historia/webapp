import type {
    AuctionSummaryData,
    ContentPolicyData,
    ListingAvailabilityData,
    ListingLifecycleData,
    ProductListingLotData,
    ProductListingImageData,
    ProductListingPriceData,
    ProductListingPricingData,
    ProductListingPricingValuationData,
    ProductListingSummaryPriceValuationData,
    ViewLinkData,
} from "@/client";
import type { Currency } from "@/data/internal/common/Currency.ts";
import type {
    ProductImage,
    SensitiveContentCategory,
} from "@/data/internal/product/ProductImageData.ts";
import { formatPrice, formatPriceRange } from "@/data/internal/price/Price.ts";
import { parseHttpUrl } from "@/lib/httpUrl.ts";

export const LISTING_AVAILABILITIES = [
    "AVAILABLE",
    "IN_STOCK",
    "LIMITED_AVAILABILITY",
    "BACK_ORDER",
    "MADE_TO_ORDER",
    "PRE_ORDER",
    "PRE_SALE",
    "UNAVAILABLE",
    "RESERVED",
    "OUT_OF_STOCK",
    "SOLD_OUT",
] as const;

export type ListingAvailability = (typeof LISTING_AVAILABILITIES)[number] | "UNKNOWN";
export type ListingLifecycle = "ACTIVE" | "WITHDRAWN" | "UNKNOWN";

export type MonetaryListingPrice = {
    readonly type: "MONETARY";
    /** Amount in minor currency units. */
    readonly amount: number;
    readonly currency: Currency;
};

/** An asking price between two amounts of one currency; `min` is below `max`. */
export type RangeListingPrice = {
    readonly type: "RANGE";
    /** Lower bound in minor currency units. */
    readonly min: number;
    /** Upper bound in minor currency units. */
    readonly max: number;
    readonly currency: Currency;
};

export type OnRequestListingPrice = {
    readonly type: "ON_REQUEST";
};

export type ListingPrice = MonetaryListingPrice | RangeListingPrice | OnRequestListingPrice;
export type PriceValuationType = "CURRENT" | "SALE_OBSERVATION";

/**
 * The amount or range of a price in the given locale; `undefined` for a price on request or no
 * price, which callers label themselves.
 */
export function formatListingPrice(
    price: ListingPrice | null | undefined,
    locale: string,
): string | undefined {
    if (price?.type === "MONETARY") {
        return formatPrice({ amount: price.amount, currency: price.currency }, locale);
    }
    if (price?.type === "RANGE") return formatPriceRange(price, locale);
    return undefined;
}

export type ListingPriceValuation =
    | {
          readonly type: "CURRENT";
          readonly fxRateId: string;
          readonly capturedAt: Date;
      }
    | {
          readonly type: "SALE_OBSERVATION";
          readonly fxRateId: string;
          readonly observedAt: Date;
          readonly capturedAt?: Date;
      };

export type ListingPriceEstimate = {
    readonly amount: number;
    readonly currency: Currency;
};

export type ListingPricingAmounts = {
    readonly price?: ListingPrice | null;
    readonly priceEstimateMin?: ListingPriceEstimate | null;
    readonly priceEstimateMax?: ListingPriceEstimate | null;
};

export type ListingPricing = {
    readonly source: ListingPricingAmounts;
    readonly display: ListingPricingAmounts;
    readonly valuation: ListingPriceValuation;
};

export type ListingContentPolicy =
    | { readonly decision: "ALLOWED" }
    | { readonly decision: "REQUIRES_CONSENT"; readonly category: SensitiveContentCategory };

export type ListingAuctionSchedule = {
    readonly biddingOpens: Date | null;
    readonly liveStarts: Date | null;
    readonly lotsBeginClosing: Date | null;
    readonly scheduledEnd: Date | null;
};

export type ListingAuctionSummary = {
    readonly auctionId: string;
    readonly name?: { readonly text: string; readonly language: string } | null;
    readonly format?: "LIVE" | "TIMED" | null;
    readonly reportedStatus?:
        | "SCHEDULED"
        | "IN_PROGRESS"
        | "ENDED"
        | "POSTPONED"
        | "CANCELLED"
        | null;
    readonly schedule: ListingAuctionSchedule;
};

export type ListingLotFacts = {
    readonly lotNumber: string | null;
    readonly cataloguePosition: number | null;
    readonly biddingOpens: Date | null;
    readonly scheduledCloses: Date | null;
    readonly reportedClosedAt: Date | null;
};

/** A provider URL for an `href` or `src`; any scheme other than `http:` or `https:` is dropped. */
export function mapListingUrl(value: string): URL | undefined {
    return parseHttpUrl(value);
}

/** The provider link to send people to, and whether it is an affiliate link that must be disclosed. */
export type ListingViewLink = {
    readonly url: URL;
    readonly affiliate: boolean;
};

/** Tolerates a response without `viewLink`, such as one from a backend that still sends `viewUrl`. */
export function mapListingViewLink(value: ViewLinkData | undefined): ListingViewLink | undefined {
    if (!value) return undefined;
    const url = mapListingUrl(value.url);
    return url ? { url, affiliate: value.affiliate } : undefined;
}

function mapImageContentType(
    contentPolicy: ContentPolicyData | null | undefined,
): ProductImage["prohibitedContentType"] {
    if (contentPolicy?.decision === "REQUIRES_CONSENT") return contentPolicy.category;
    if (contentPolicy?.decision === "ALLOWED") return "NONE";
    return "UNKNOWN";
}

export function mapListingImages(
    images: readonly ProductListingImageData[],
    contentPolicy: ContentPolicyData | null | undefined,
): readonly ProductImage[] {
    const prohibitedContentType = mapImageContentType(contentPolicy);
    return images.map((image) => ({
        url: image.url ? mapListingUrl(image.url) : undefined,
        prohibitedContentType,
    }));
}

/** Maps a collection read's single `image`, which the API omits when the listing has none. */
export function mapListingImage(
    image: ProductListingImageData | undefined,
    contentPolicy: ContentPolicyData | null | undefined,
): ProductImage | undefined {
    return image ? mapListingImages([image], contentPolicy)[0] : undefined;
}

function mapDate(value: string): Date {
    return new Date(value);
}

/** Responses omit absent members; an omitted member maps to `null`. */
function mapNullableDate(value: string | null | undefined): Date | null {
    return value == null ? null : mapDate(value);
}

export function mapListingAvailability(
    availability: ListingAvailabilityData | null | undefined,
): ListingAvailability | null {
    if (availability == null) return null;
    return (LISTING_AVAILABILITIES as readonly string[]).includes(availability)
        ? availability
        : "UNKNOWN";
}

export function mapListingLifecycle(lifecycle: ListingLifecycleData): ListingLifecycle {
    return lifecycle === "ACTIVE" || lifecycle === "WITHDRAWN" ? lifecycle : "UNKNOWN";
}

/**
 * Maps a source or display price by its kind. A kind this app does not know maps to `null`, the
 * unknown price, rather than being read as an amount it does not have.
 */
export function mapListingPrice(
    price: ProductListingPriceData | null | undefined,
): ListingPrice | null | undefined {
    if (price == null) return price;
    switch (price.type) {
        case "MONETARY":
            return { type: "MONETARY", amount: price.amount, currency: price.currency };
        case "RANGE":
            return { type: "RANGE", min: price.min, max: price.max, currency: price.currency };
        case "ON_REQUEST":
            return { type: "ON_REQUEST" };
        default:
            return null;
    }
}

export function mapListingPriceEstimate(
    price: { readonly amount: number; readonly currency: Currency } | null | undefined,
): ListingPriceEstimate | null | undefined {
    if (price == null) return price;
    return { amount: price.amount, currency: price.currency };
}

export function mapListingSummaryValuation(
    valuation: ProductListingSummaryPriceValuationData,
): ListingPriceValuation {
    if (valuation.type === "CURRENT") {
        return {
            type: "CURRENT",
            fxRateId: valuation.fxRateId,
            capturedAt: mapDate(valuation.capturedAt),
        };
    }
    return {
        type: "SALE_OBSERVATION",
        fxRateId: valuation.fxRateId,
        observedAt: mapDate(valuation.observedAt),
    };
}

export function mapListingDetailValuation(
    valuation: ProductListingPricingValuationData,
): ListingPriceValuation {
    if (valuation.type === "CURRENT") {
        return {
            type: "CURRENT",
            fxRateId: valuation.fxRateId,
            capturedAt: mapDate(valuation.capturedAt),
        };
    }
    return {
        type: "SALE_OBSERVATION",
        fxRateId: valuation.fxRateId,
        capturedAt: mapDate(valuation.capturedAt),
        observedAt: mapDate(valuation.observedAt),
    };
}

export function mapListingPricingAmounts(
    pricing: ProductListingPricingData,
): ListingPricingAmounts {
    return {
        price: mapListingPrice(pricing.price),
        priceEstimateMin: mapListingPriceEstimate(pricing.priceEstimateMin),
        priceEstimateMax: mapListingPriceEstimate(pricing.priceEstimateMax),
    };
}

export function mapListingContentPolicy(
    policy: ContentPolicyData | null | undefined,
): ListingContentPolicy | null | undefined {
    if (policy == null) return policy;
    if (policy.decision === "ALLOWED") return { decision: "ALLOWED" };
    return { decision: "REQUIRES_CONSENT", category: policy.category };
}

export function mapListingAuction(
    auction: AuctionSummaryData | null | undefined,
): ListingAuctionSummary | null {
    if (auction == null) return null;
    return {
        auctionId: auction.auctionId,
        name: auction.name
            ? { text: auction.name.text, language: auction.name.language }
            : auction.name,
        format: auction.format,
        reportedStatus: auction.reportedStatus,
        schedule: {
            biddingOpens: mapNullableDate(auction.schedule.biddingOpens),
            liveStarts: mapNullableDate(auction.schedule.liveStarts),
            lotsBeginClosing: mapNullableDate(auction.schedule.lotsBeginClosing),
            scheduledEnd: mapNullableDate(auction.schedule.scheduledEnd),
        },
    };
}

export function mapListingLot(
    lot: ProductListingLotData | null | undefined,
): ListingLotFacts | null {
    if (lot == null) return null;
    return {
        lotNumber: lot.lotNumber ?? null,
        cataloguePosition: lot.cataloguePosition ?? null,
        biddingOpens: mapNullableDate(lot.biddingOpens),
        scheduledCloses: mapNullableDate(lot.scheduledCloses),
        reportedClosedAt: mapNullableDate(lot.reportedClosedAt),
    };
}
