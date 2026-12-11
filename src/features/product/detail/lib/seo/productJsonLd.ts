import type { ProductListingDetail } from "@/data/internal/product/ProductListingDetail.ts";
import type {
    ListingAvailability,
    ListingPrice,
} from "@/data/internal/product/ProductListingDomain.ts";
import { BANNER_IMAGE_URL } from "@/lib/seo/seoConstants.ts";
import { toMajorCurrencyAmount } from "@/data/internal/price/Price.ts";

/** Google rejects a `sku` longer than this ("invalid string length"). */
const SKU_MAX_LENGTH = 50;

type SellerJsonLd = {
    "@type": "Organization";
    name: string;
    url?: string;
};

type OfferFieldsJsonLd = {
    priceCurrency: string;
    availability?: string;
    url?: string;
    seller: SellerJsonLd;
};

type OfferJsonLd =
    | (OfferFieldsJsonLd & { "@type": "Offer"; price: number })
    /** An asking price stated as a range: its bounds as `lowPrice` and `highPrice`. */
    | (OfferFieldsJsonLd & { "@type": "AggregateOffer"; lowPrice: number; highPrice: number });

export type ProductJsonLd = {
    "@context": "https://schema.org/";
    "@type": "Product";
    name?: string;
    image?: string[];
    url?: string;
    productID: string;
    sku?: string;
    offers?: OfferJsonLd;
    dateCreated?: string;
    dateModified?: string;
};

export type ProductJsonLdOptions = {
    /** The localized canonical URL of the listing page. */
    readonly canonicalUrl?: string;
    /** The localized URL of the source's profile page, which the listing page links to. */
    readonly sellerUrl?: string;
};

const SCHEMA_AVAILABILITY: Partial<Record<ListingAvailability, string>> = {
    AVAILABLE: "https://schema.org/InStock",
    IN_STOCK: "https://schema.org/InStock",
    LIMITED_AVAILABILITY: "https://schema.org/LimitedAvailability",
    BACK_ORDER: "https://schema.org/BackOrder",
    MADE_TO_ORDER: "https://schema.org/MadeToOrder",
    PRE_ORDER: "https://schema.org/PreOrder",
    UNAVAILABLE: "https://schema.org/OutOfStock",
    OUT_OF_STOCK: "https://schema.org/OutOfStock",
    SOLD_OUT: "https://schema.org/SoldOut",
};

/**
 * The seller's own identifier for the listing, as `sku`: the merchant-specific identifier schema.org
 * and Google expect. Left out when it is blank or longer than Google accepts.
 */
function toSku(sourceListingId: string): string | undefined {
    const sku = sourceListingId.trim();
    return sku.length > 0 && sku.length <= SKU_MAX_LENGTH ? sku : undefined;
}

const SOLD_OUT = "https://schema.org/SoldOut";
const DISCONTINUED = "https://schema.org/Discontinued";

/**
 * The availability that goes with the listing's price, or `undefined` when the price is not an
 * offer we can state truthfully. A sale observation is the price the object sold at; a withdrawn
 * listing keeps its last asking price, no longer offered. A listing whose state is unknown has no
 * offer.
 */
function offerAvailability(product: ProductListingDetail): string | null | undefined {
    if (product.valuation.type === "SALE_OBSERVATION") return SOLD_OUT;
    if (product.lifecycle === "WITHDRAWN") return DISCONTINUED;
    if (product.lifecycle !== "ACTIVE") return undefined;
    // An active listing's own availability; `null` when the source does not report one.
    return (product.availability && SCHEMA_AVAILABILITY[product.availability]) ?? null;
}

type OfferPrice =
    | { "@type": "Offer"; price: number }
    | { "@type": "AggregateOffer"; lowPrice: number; highPrice: number };

/**
 * The price part of the offer: one amount as an Offer, a range as an AggregateOffer with its
 * bounds. Price on request, a missing price and a zero amount or lower bound have none.
 */
function toOfferPrice(price: ListingPrice | null | undefined): OfferPrice | undefined {
    if (price?.type === "MONETARY" && price.amount > 0) {
        return { "@type": "Offer", price: toMajorCurrencyAmount(price.amount, price.currency) };
    }
    if (price?.type === "RANGE" && price.min > 0) {
        return {
            "@type": "AggregateOffer",
            lowPrice: toMajorCurrencyAmount(price.min, price.currency),
            highPrice: toMajorCurrencyAmount(price.max, price.currency),
        };
    }
    return undefined;
}

/**
 * The listing's price as an offer sold by its source: the current asking price, the price it sold
 * at, or a withdrawn listing's last asking price. An asking-price range becomes an AggregateOffer
 * with `lowPrice` and `highPrice`. Price on request, a missing price and a zero price have none.
 */
function toOffer(
    product: ProductListingDetail,
    { canonicalUrl, sellerUrl }: ProductJsonLdOptions,
): OfferJsonLd | undefined {
    const listingPrice = product.pricing.display.price;
    const offerPrice = toOfferPrice(listingPrice);
    if (!listingPrice || listingPrice.type === "ON_REQUEST" || !offerPrice) return undefined;

    const availability = offerAvailability(product);
    if (availability === undefined) return undefined;

    const seller: SellerJsonLd = { "@type": "Organization", name: product.source.name };
    if (sellerUrl) seller.url = sellerUrl;

    const offer: OfferJsonLd = {
        ...offerPrice,
        priceCurrency: listingPrice.currency,
        // The page that shows the offer; the dealer's own listing is one click further. Structured
        // data never names an affiliate link.
        url:
            canonicalUrl ??
            (product.viewLink?.affiliate ? undefined : product.viewLink?.url.href) ??
            product.url?.href,
        seller,
    };
    if (availability) offer.availability = availability;
    return offer;
}

/**
 * JSON-LD for a listing page: always a Product, with an Offer whenever the listing has a price we
 * can state (see `toOffer`). A listing priced on request has no offer; Google then reports the
 * Product as an invalid product snippet, which is accurate and does not affect ranking.
 *
 * The offer carries no shipping or return policy: return policies are not part of the listing
 * data, and shipping stays out of structured data (advertised rates are per item, lot or
 * shipment, not a delivery price for one order; the viewer's assessment is private).
 */
export function generateProductJsonLd(
    product: ProductListingDetail,
    options: ProductJsonLdOptions = {},
): ProductJsonLd {
    const { canonicalUrl } = options;
    const jsonLd: ProductJsonLd = {
        "@context": "https://schema.org/",
        "@type": "Product",
        productID: product.productListingId,
    };
    if (product.title) jsonLd.name = product.title;

    const validImages = product.images.flatMap((image) =>
        image.prohibitedContentType === "NONE" && image.url ? [image.url.href] : [],
    );
    jsonLd.image = validImages.length > 0 ? validImages : [BANNER_IMAGE_URL];

    if (canonicalUrl) jsonLd.url = canonicalUrl;
    const sku = toSku(product.sourceListingId);
    if (sku) jsonLd.sku = sku;

    const offer = toOffer(product, options);
    if (offer) jsonLd.offers = offer;

    jsonLd.dateCreated = product.created.toISOString();
    jsonLd.dateModified = product.updated.toISOString();
    return jsonLd;
}
