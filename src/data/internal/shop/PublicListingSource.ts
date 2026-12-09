import type { PublicListingSourceData, PublicListingSourceSearchCollectionData } from "@/client";
import {
    type CountryCode,
    getSubdivisionCountry,
    parseCountryCode,
    parseSubdivisionCode,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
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
