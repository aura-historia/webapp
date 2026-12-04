import type { PublicListingSourceData } from "@/client";
import { parseHttpUrl } from "@/lib/httpUrl.ts";

/** Public, allowlisted presentation fields for an indexed listing source. */
export type PublicListingSource = {
    readonly listingSourceId: string;
    readonly slugId: string;
    readonly name: string;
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

export function mapPublicListingSource(data: PublicListingSourceData): PublicListingSource {
    return {
        listingSourceId: data.listingSourceId,
        slugId: data.listingSourceSlugId,
        name: data.name,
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
