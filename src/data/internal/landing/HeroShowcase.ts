import type { PersonalizedProductListingSummaryData } from "@/client";
import type { Currency } from "@/data/internal/common/Currency.ts";
import { type CountryCode, parseCountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { parseHttpUrl } from "@/lib/httpUrl.ts";

/**
 * The landing hero's catalogue wall: for each example query the typewriter types, the listings
 * the wall answers with. Only listing data travels here; the images stay on the provider's
 * server and are loaded from there by the browser (see `docs/design-guidelines.md`, "Landing page").
 */
export type HeroShowcaseListing = {
    readonly productListingId: string;
    readonly productListingTitleSlugId: string;
    readonly title: string;
    readonly providerName: string;
    /** Whether the provider is an Aura Historia partner: the card then carries the Partner badge. */
    readonly partner: boolean;
    /** The provider's country, when the backend could place the listing. */
    readonly country?: CountryCode;
    readonly price: { readonly amount: number; readonly currency: Currency };
    /** The provider's own image URL, or a smaller rendition the provider's CDN serves. */
    readonly imageUrl: string;
};

export type HeroShowcaseStep = {
    readonly query: string;
    readonly listings: readonly HeroShowcaseListing[];
};

export type HeroShowcase = {
    readonly steps: readonly HeroShowcaseStep[];
};

/** How many listings one query may offer the wall, before the browser checks the images. */
export const HERO_SHOWCASE_MAX_LISTINGS = 30;
/** At most this many listings of one provider per query, so one dealer cannot fill the wall. */
export const HERO_SHOWCASE_MAX_PER_PROVIDER = 3;
/** A query with fewer usable listings than this is left out of the sequence. */
export const HERO_SHOWCASE_MIN_LISTINGS = 8;
/**
 * Width requested from a provider CDN that resizes on request (Shopify). Wide enough that a 16:9
 * photo, cropped into the portrait card, keeps the `MIN_WALL_IMAGE_SIDE` its height needs.
 */
export const PROVIDER_THUMBNAIL_WIDTH = 900;

/**
 * Asks a provider CDN that resizes on request for a smaller rendition. Only Shopify's CDN is
 * known to do this through a URL parameter (`width`); every other URL is returned unchanged.
 * The image is still served by the provider: nothing is copied or resized by Aura Historia.
 */
export function providerThumbnailUrl(url: URL): string {
    const isShopify =
        url.hostname === "cdn.shopify.com" ||
        (url.pathname.startsWith("/cdn/shop/") && url.pathname.length > "/cdn/shop/".length);
    if (!isShopify) return url.href;
    const resized = new URL(url.href);
    resized.searchParams.set("width", String(PROVIDER_THUMBNAIL_WIDTH));
    return resized.href;
}

function sameLanguage(textLanguage: string, language: string): boolean {
    return textLanguage.split("-")[0].toLowerCase() === language.split("-")[0].toLowerCase();
}

/**
 * Picks the listings the wall may show from one search page, in the search's order: a public
 * listing page, an HTTPS image, a stated price, an explicitly allowed content assessment, a title
 * in the page language, at most `HERO_SHOWCASE_MAX_PER_PROVIDER` per provider and no image twice.
 */
export function selectHeroShowcaseListings(
    items: readonly PersonalizedProductListingSummaryData[],
    language: string,
): HeroShowcaseListing[] {
    const perProvider = new Map<string, number>();
    const seenImages = new Set<string>();
    const listings: HeroShowcaseListing[] = [];

    for (const { item } of items) {
        if (listings.length >= HERO_SHOWCASE_MAX_LISTINGS) break;
        if (item.contentPolicy?.decision !== "ALLOWED") continue;
        if (!item.productListingTitleSlugId) continue;
        const price = item.displayPrice;
        if (price?.type !== "MONETARY") continue;
        const title = item.title?.localized;
        if (!title?.text.trim() || !sameLanguage(title.language, language)) continue;
        const image = parseHttpUrl(item.image?.url);
        if (image?.protocol !== "https:") continue;
        const imageUrl = providerThumbnailUrl(image);
        if (seenImages.has(imageUrl)) continue;
        const providerId = item.source.listingSourceId;
        const count = perProvider.get(providerId) ?? 0;
        if (count >= HERO_SHOWCASE_MAX_PER_PROVIDER) continue;

        perProvider.set(providerId, count + 1);
        seenImages.add(imageUrl);
        listings.push({
            productListingId: item.productListingId,
            productListingTitleSlugId: item.productListingTitleSlugId,
            title: title.text.trim(),
            providerName: item.source.name,
            partner: item.source.operator?.partner === true,
            country: parseCountryCode(item.geography?.country),
            price: { amount: price.amount, currency: price.currency },
            imageUrl,
        });
    }

    return listings;
}
