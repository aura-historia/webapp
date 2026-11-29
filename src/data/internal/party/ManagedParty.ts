import type { ManagedPartiesPageData, ManagedPartyData } from "@/client";

export const MANAGED_PARTY_ACCESS = [
    "PARTNERSHIP_MEMBER",
    "LOCATION_GRANT",
] as const satisfies readonly ManagedPartyData["access"][number][];
/** Why the caller may currently manage a Party's locations. */
export type ManagedPartyAccess = (typeof MANAGED_PARTY_ACCESS)[number];

/**
 * A Party whose locations the signed-in user may manage (`GET /v1/me/parties`). Navigation context
 * only: the protected location endpoints decide authority on every read and write.
 */
export interface ManagedParty {
    readonly partyId: string;
    readonly name: string;
    /** Known bases in API order; unknown values are left out. */
    readonly access: readonly ManagedPartyAccess[];
}

export interface ManagedPartyPage {
    readonly items: readonly ManagedParty[];
    /** Opaque actor-bound continuation, sent unchanged as `after`; absent on the last page. */
    readonly next?: string;
}

/** A Party TypeID (`pty_` and 26 base32 characters), the only Party context accepted in a link. */
export function isPartyId(value: unknown): value is string {
    return typeof value === "string" && /^pty_[0-9a-hjkmnp-tv-z]{26}$/.test(value);
}

export function mapToManagedParty(data: ManagedPartyData): ManagedParty {
    return {
        partyId: data.partyId,
        name: data.name,
        access: MANAGED_PARTY_ACCESS.filter((access) => data.access.includes(access)),
    };
}

export function mapToManagedPartyPage(data: ManagedPartiesPageData): ManagedPartyPage {
    return {
        items: data.items.filter((item) => isPartyId(item.partyId)).map(mapToManagedParty),
        ...(data.next ? { next: data.next } : {}),
    };
}

/** Pages in order, each Party once (a live keyset page can repeat a Party that moved). */
export function combineManagedPartyPages(pages: readonly ManagedPartyPage[]): ManagedParty[] {
    const seen = new Set<string>();
    return pages
        .flatMap((page) => page.items)
        .filter((party) => {
            if (seen.has(party.partyId)) return false;
            seen.add(party.partyId);
            return true;
        });
}
