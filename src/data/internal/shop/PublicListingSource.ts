import type {
    PublicListingSourceData,
    PublicListingSourceLocationData,
    PublicListingSourceProfileData,
    PublicListingSourceSearchCollectionData,
} from "@/client";
import {
    type CountryCode,
    getSubdivisionCountry,
    parseCountryCode,
    parseSubdivisionCode,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
import {
    type GeographyAttribution,
    mapToGeographyAttribution,
} from "@/data/internal/geography/GeographyAttribution.ts";
import {
    type GeographicPoint,
    mapToGeographicPoint,
} from "@/data/internal/geography/GeographicPosition.ts";
import {
    PARTY_LOCATION_ROLES,
    type PartyLocationRole,
} from "@/data/internal/geography/PartyLocation.ts";
import {
    type ListingSourceType,
    parseListingSourceType,
} from "@/data/internal/listing-source/ListingSourceType.ts";
import { parseHttpUrl } from "@/lib/httpUrl.ts";

/** Public, allowlisted presentation fields for an indexed listing source. */
export type PublicListingSource = {
    readonly listingSourceId: string;
    readonly slugId: string;
    readonly name: string;
    /** Omitted when the API sends a type this client does not know. */
    readonly type?: ListingSourceType;
    /**
     * Where the source is located, from its location default, exactly as the directory's
     * `country` and `subdivision` filters locate it. Each is omitted when unknown or not a code of
     * the pinned ISO release; a subdivision can be known without its country.
     */
    readonly country?: CountryCode;
    readonly subdivision?: SubdivisionCode;
    readonly operatorName: string;
    /** Whether the operator has an active Aura Historia partnership. */
    readonly partner: boolean;
    readonly image?: string;
    /** The source's own address. Use it where the canonical address is meant, never as an outbound link. */
    readonly url?: string;
    /**
     * The link to send visitors to: the source's affiliate link, or `url` with Aura's UTM
     * parameters, and whether it is an affiliate link. The backend derives it and sends it exactly
     * when `url` is present.
     */
    readonly viewLink?: PublicListingSourceViewLink;
    /**
     * Where the provider is located: only the exact slug lookup (the provider page) returns it.
     * Absent on search cards and whenever the profile has no public location.
     */
    readonly location?: PublicListingSourceLocation;
};

/**
 * The one site the source's location default selects, as the profile returns it: never address
 * text or the site's label. `point` is present only for business premises located at premises
 * precision, so a warehouse, registered or correspondence address never reaches a map.
 */
export type PublicListingSourceLocation = {
    /** Sent, or the country of the subdivision sent; a location without either is dropped. */
    readonly country: CountryCode;
    readonly subdivision?: SubdivisionCode;
    /** The site's public roles in a fixed order (business premises, warehouse, registered, correspondence). */
    readonly roles: readonly PartyLocationRole[];
    readonly point?: GeographicPoint;
    /** Present when a returned value was derived by geocoding; show it next to that geography. */
    readonly attribution?: GeographyAttribution;
};

export type PublicListingSourceViewLink = {
    readonly url: string;
    readonly affiliate: boolean;
};

/** One page of `searchPublicListingSources`. */
export type PublicListingSourcePage = {
    readonly sources: readonly PublicListingSource[];
    /** Exact number of matching sources on all pages, counted with this page's items. */
    readonly total: number;
    /** Opaque continuation for the same query and filters; absent on the last page. */
    readonly searchAfter?: string;
};

export class InvalidPublicListingSourcePageError extends Error {}

export function mapPublicListingSourcePage(
    data: PublicListingSourceSearchCollectionData,
): PublicListingSourcePage {
    if (!Number.isSafeInteger(data.total) || data.total < 0) {
        throw new InvalidPublicListingSourcePageError("Invalid public listing source total");
    }
    return {
        sources: data.items.map(mapPublicListingSource),
        total: data.total,
        searchAfter: data.searchAfter || undefined,
    };
}

export function mapPublicListingSource(data: PublicListingSourceData): PublicListingSource {
    const country = parseCountryCode(data.country);
    const subdivision = parseSubdivisionCode(data.subdivision);
    return {
        listingSourceId: data.listingSourceId,
        slugId: data.listingSourceSlugId,
        name: data.name,
        type: parseListingSourceType(data.type),
        country,
        // A subdivision of another country than the one sent contradicts it and is dropped.
        subdivision:
            subdivision && (!country || getSubdivisionCountry(subdivision) === country)
                ? subdivision
                : undefined,
        operatorName: data.operator.name,
        partner: data.operator.partner,
        image: httpUrlOrUndefined(data.image),
        url: httpUrlOrUndefined(data.url),
        viewLink: mapViewLink(data.viewLink),
    };
}

/** A provider page's profile: the public card plus the provider's location, when known. */
export function mapPublicListingSourceProfile(
    data: PublicListingSourceProfileData,
): PublicListingSource {
    const source = mapPublicListingSource(data);
    const location = mapPublicListingSourceLocation(data.location);
    return location ? { ...source, location } : source;
}

/**
 * Maps the profile's location, dropping what this client cannot use: unknown roles, codes outside
 * the pinned ISO release, a subdivision of another country, and a point that is not on business
 * premises at premises precision (the backend never sends one; the page must not pin it either).
 * A location with neither a country nor a subdivision (a site known only by its roles) is dropped
 * as a whole.
 */
export function mapPublicListingSourceLocation(
    data: PublicListingSourceLocationData | undefined,
): PublicListingSourceLocation | undefined {
    if (!data) return undefined;
    const subdivision = parseSubdivisionCode(data.subdivision);
    const country =
        parseCountryCode(data.country) ??
        (subdivision ? getSubdivisionCountry(subdivision) : undefined);
    if (!country) return undefined;
    // A subdivision of another country than the one sent contradicts it and is dropped.
    const consistentSubdivision =
        subdivision && getSubdivisionCountry(subdivision) === country ? subdivision : undefined;

    const roles = PARTY_LOCATION_ROLES.filter((role) => data.roles.includes(role));
    const point =
        data.precision === "PREMISES" && roles.includes("BUSINESS_PREMISES")
            ? mapToGeographicPoint(data.point)
            : undefined;
    const attribution = mapToGeographyAttribution(data.attribution);
    return {
        country,
        ...(consistentSubdivision && { subdivision: consistentSubdivision }),
        roles,
        ...(point && { point }),
        ...(attribution && { attribution }),
    };
}

/** Keeps the provider's string as sent when it is an `http:` or `https:` URL. */
function httpUrlOrUndefined(value: string | null | undefined): string | undefined {
    return value && parseHttpUrl(value) ? value : undefined;
}

function mapViewLink(
    value: PublicListingSourceData["viewLink"],
): PublicListingSourceViewLink | undefined {
    const url = httpUrlOrUndefined(value?.url);
    return value && url ? { url, affiliate: value.affiliate } : undefined;
}
