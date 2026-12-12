import type { LanguageData, PersonalizedProductListingDetailsData } from "@/client";
import {
    isListingTextTranslated,
    mapListingDisplayText,
} from "@/data/internal/product/ListingText.ts";
import type { ProductImage } from "@/data/internal/product/ProductImageData.ts";
import {
    mapProductListingSource,
    type ProductListingSource,
} from "@/data/internal/product/ProductListingSource.ts";
import {
    type DetailListingUserState,
    mapDetailListingUserState,
} from "@/data/internal/product/UserProductData.ts";
import {
    type ListingShippingDetail,
    mapToListingShippingDetail,
} from "@/data/internal/shipping/ListingShipping.ts";
import {
    mapListingAvailability,
    mapListingAuction,
    mapListingContentPolicy,
    mapListingDetailValuation,
    formatListingPrice,
    mapListingImages,
    mapListingLifecycle,
    mapListingLot,
    mapListingPricingAmounts,
    mapListingViewLink,
    type ListingAvailability,
    type ListingAuctionSummary,
    type ListingContentPolicy,
    type ListingLifecycle,
    type ListingLotFacts,
    type ListingPrice,
    type ListingPriceValuation,
    type ListingPricing,
    type ListingViewLink,
} from "@/data/internal/product/ProductListingDomain.ts";
import {
    mapToListingGeography,
    type ListingGeography,
} from "@/data/internal/geography/ListingGeography.ts";
import { parseHttpUrl } from "@/lib/httpUrl.ts";

export type ProductListingDetail = {
    readonly productListingId: string;
    readonly productListingTitleSlugId?: string;
    readonly title?: string;
    /** Language of the shown title (`localized.language`), which can differ from the page's. */
    readonly titleLanguage?: LanguageData;
    /** Whether the shown title is a machine translation of the source's text. */
    readonly translated: boolean;
    readonly source: ProductListingSource;
    readonly sourceListingId: string;
    readonly pricing: ListingPricing;
    readonly price?: ListingPrice | null;
    readonly displayPrice?: string;
    readonly priceValuation: ListingPriceValuation["type"];
    readonly valuation: ListingPriceValuation;
    readonly availability: ListingAvailability | null;
    readonly lifecycle: ListingLifecycle;
    readonly url?: URL;
    readonly viewLink?: ListingViewLink;
    readonly images: readonly ProductImage[];
    readonly contentPolicy: ListingContentPolicy | null | undefined;
    readonly auction: ListingAuctionSummary | null;
    readonly lot: ListingLotFacts | null;
    readonly created: Date;
    readonly updated: Date;
    readonly userState?: DetailListingUserState | null;
    /**
     * Public, destination-independent shipping with the effective advertised terms. Absent when
     * nothing is asserted, which is never a no-shipping assertion.
     */
    readonly shipping?: ListingShippingDetail;
    /**
     * Where the provider advertises the listing's inventory (country and subdivision only, never a
     * point). It describes the provider, not the object or a collection site. Absent when unknown.
     */
    readonly geography?: ListingGeography;
};

/**
 * Converts the personalized listing DTO (by ID or slug, and the watchlist PATCH response) at the
 * API boundary for detail presentation.
 */
export function mapToProductListingDetail(
    apiData: PersonalizedProductListingDetailsData,
    locale: string,
): ProductListingDetail {
    const item = apiData.item;
    const displayPricing = mapListingPricingAmounts(item.pricing.display);
    const pricing: ListingPricing = {
        source: mapListingPricingAmounts(item.pricing.source),
        display: displayPricing,
        valuation: mapListingDetailValuation(item.pricing.valuation),
    };
    const displayPrice = displayPricing.price;
    const shipping = mapToListingShippingDetail(item.shipping);
    const geography = mapToListingGeography(item.geography);

    return {
        productListingId: item.productListingId,
        productListingTitleSlugId: item.productListingTitleSlugId,
        title: mapListingDisplayText(item.title),
        titleLanguage: item.title?.localized.language,
        translated: isListingTextTranslated(item.title),
        source: mapProductListingSource(item.source),
        sourceListingId: item.sourceListingId,
        pricing,
        price: displayPrice,
        displayPrice: formatListingPrice(displayPrice, locale),
        priceValuation: pricing.valuation.type,
        valuation: pricing.valuation,
        availability: mapListingAvailability(item.availability),
        lifecycle: mapListingLifecycle(item.lifecycle),
        url: parseHttpUrl(item.url),
        viewLink: mapListingViewLink(item.viewLink),
        images: mapListingImages(item.images, item.contentPolicy),
        contentPolicy: mapListingContentPolicy(item.contentPolicy),
        auction: mapListingAuction(item.auction),
        lot: mapListingLot(item.lot),
        created: new Date(item.created),
        updated: new Date(item.updated),
        userState: mapDetailListingUserState(apiData.userState),
        ...(shipping ? { shipping } : {}),
        ...(geography ? { geography } : {}),
    };
}
