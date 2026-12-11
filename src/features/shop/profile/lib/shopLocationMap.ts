import type { GeographicPoint } from "@/data/internal/geography/GeographicPosition.ts";
import type { PublicListingSourceLocation } from "@/data/internal/shop/PublicListingSource.ts";

/** City-block zoom: the premises and the streets around them. */
export const SHOP_MAP_ZOOM = 15;

/**
 * The point the provider page shows on a map: only one the profile returns (business premises at
 * premises precision), and only when an embed key is configured.
 */
export function shopMapPoint(
    location: PublicListingSourceLocation | undefined,
    embedKey: string | undefined,
): GeographicPoint | undefined {
    return embedKey ? location?.point : undefined;
}

/** `latitude,longitude` with the precision the API sent; Google reads it as a place query. */
function pointQuery(point: GeographicPoint): string {
    return `${point.latitude},${point.longitude}`;
}

/** The Maps Embed API's place mode at the point, labelled in the page language. */
export function googleMapsEmbedUrl(
    point: GeographicPoint,
    embedKey: string,
    language: string,
): string {
    const url = new URL("https://www.google.com/maps/embed/v1/place");
    url.searchParams.set("key", embedKey);
    url.searchParams.set("q", pointQuery(point));
    url.searchParams.set("zoom", String(SHOP_MAP_ZOOM));
    url.searchParams.set("language", language);
    return url.toString();
}

/**
 * Google Maps at the point (Maps URLs, no key). A plain link: following it is the visitor's own
 * navigation to Google, so it needs no external-maps consent.
 */
export function googleMapsSearchUrl(point: GeographicPoint): string {
    const url = new URL("https://www.google.com/maps/search/");
    url.searchParams.set("api", "1");
    url.searchParams.set("query", pointQuery(point));
    return url.toString();
}
