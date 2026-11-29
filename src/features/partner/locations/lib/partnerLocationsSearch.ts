import { isPartyId } from "@/data/internal/party/ManagedParty.ts";

/**
 * `?organization=pty_…` opens one organization's locations, so a link names it. The ID is context
 * only; the location endpoints decide access.
 */
export type PartnerLocationsSearch = {
    readonly organization?: string;
};

export function validatePartnerLocationsSearch(
    search: Record<string, unknown>,
): PartnerLocationsSearch {
    return isPartyId(search.organization) ? { organization: search.organization } : {};
}
