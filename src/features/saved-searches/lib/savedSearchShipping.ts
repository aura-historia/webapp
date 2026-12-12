import { ApiProblemError } from "@/lib/api/requestError.ts";
import {
    type CountryCode,
    getSubdivisionCountry,
} from "@/data/internal/geography/GeographicCodes.ts";
import type { BrowsingDestination, UserAddress } from "@/data/internal/geography/UserAddress.ts";
import {
    type ShippingDestinationAcceptance,
    type ShippingSearch,
    UNSUPPORTED_SHIPPING_SEARCH,
    type UnsupportedShippingSearch,
} from "@/data/internal/shipping/ShippingSearch.ts";

/** How the search-filter wizard was opened. */
export type SavedSearchWizardMode = "create" | "edit" | "duplicate";

/** The shipping predicate a saved search stores, or `UNSUPPORTED` when the app cannot read it. */
export type StoredShipping = ShippingSearch | UnsupportedShippingSearch;

/**
 * An account destination offered as a delivery country: an owned address with a stated country,
 * or the search location's country. Choosing one saves only its country, guarded by `acceptance`.
 */
export type ShippingDestinationChoice = {
    /** Stable option key, e.g. `address:<id>` or `preference`. */
    readonly key: string;
    readonly label: string;
    readonly country: CountryCode;
    /** The account's search location (the preferred address or the country preference). */
    readonly searchLocation: boolean;
    readonly acceptance: ShippingDestinationAcceptance;
};

/**
 * The country the user stated for an address: its asserted country, else the country of its
 * asserted region. A provider-derived country never counts, so an address without either is not
 * offered.
 */
function assertedCountry(address: UserAddress): CountryCode | undefined {
    const { country, subdivision } = address.geography;
    if (country) return country;
    return subdivision ? getSubdivisionCountry(subdivision) : undefined;
}

/**
 * The account destinations to offer under "Any country", the search location first. An address
 * selected as the search location is offered as that address; a country preference as itself.
 */
export function shippingDestinationChoices(
    addresses: readonly UserAddress[],
    destination: BrowsingDestination | undefined,
    searchLocationLabel: string,
): ShippingDestinationChoice[] {
    const choices: ShippingDestinationChoice[] = [];
    if (destination?.kind === "COUNTRY_POSTAL") {
        choices.push({
            key: "preference",
            label: searchLocationLabel,
            country: destination.country,
            searchLocation: true,
            acceptance: { kind: "PREFERENCE" },
        });
    }
    for (const address of addresses) {
        const country = assertedCountry(address);
        if (!country) continue;
        choices.push({
            key: `address:${address.addressId}`,
            label: address.label,
            country,
            searchLocation: address.preferred,
            acceptance: { kind: "ADDRESS", addressId: address.addressId },
        });
    }
    return choices.sort((a, b) => Number(b.searchLocation) - Number(a.searchLocation));
}

/**
 * What saving the wizard sends for shipping:
 * - untouched: an edit omits `shipping` (the predicate stays exactly as saved) and a duplicate
 *   copies a readable predicate verbatim, never an acceptance;
 * - removed: an edit clears it with `null`, a new filter sends none;
 * - changed: the whole predicate is replaced, with the acceptance of a chosen account destination.
 */
export type ShippingChange =
    | { readonly kind: "keep" }
    | {
          readonly kind: "set";
          readonly shipping: ShippingSearch | null;
          readonly acceptance?: ShippingDestinationAcceptance;
      };

export function resolveShippingChange({
    mode,
    stored,
    value,
    touched,
    acceptance,
}: {
    readonly mode: SavedSearchWizardMode;
    readonly stored: StoredShipping | undefined;
    readonly value: ShippingSearch | undefined;
    readonly touched: boolean;
    readonly acceptance?: ShippingDestinationAcceptance;
}): ShippingChange {
    if (!touched) {
        if (mode === "duplicate" && stored && stored !== UNSUPPORTED_SHIPPING_SEARCH) {
            return { kind: "set", shipping: stored };
        }
        return { kind: "keep" };
    }
    if (!value) return mode === "edit" ? { kind: "set", shipping: null } : { kind: "keep" };
    return { kind: "set", shipping: value, ...(acceptance ? { acceptance } : {}) };
}

/**
 * The predicate the saved filter will hold after saving, for the summary and the preview:
 * `undefined` when it has none, `UNSUPPORTED` when it keeps one the app cannot show or send.
 */
export function effectiveShipping(
    change: ShippingChange,
    stored: StoredShipping | undefined,
    mode: SavedSearchWizardMode,
): StoredShipping | undefined {
    if (change.kind === "set") return change.shipping ?? undefined;
    return mode === "edit" ? stored : undefined;
}

/** The predicate the wizard's controls start from: the stored one, unless it cannot be read. */
export function initialShippingValue(
    stored: StoredShipping | undefined,
    mode: SavedSearchWizardMode,
): ShippingSearch | undefined {
    if (mode === "create" || stored === UNSUPPORTED_SHIPPING_SEARCH) return undefined;
    return stored;
}

/**
 * Whether a failed save rejected the chosen account destination: a missing or mismatching
 * country (`BAD_BODY_VALUE`), an address that is gone, or no permission to use it. Only meaningful
 * when the save sent an acceptance; plan and quota refusals are not destination problems.
 */
export function isShippingDestinationRejection(error: unknown): boolean {
    if (!(error instanceof ApiProblemError)) return false;
    if (error.code === "BAD_BODY_VALUE" || error.status === 404) return true;
    return (
        error.status === 403 &&
        error.code !== "SEARCH_FILTER_RESTRICTED_FEATURE" &&
        error.code !== "SEARCH_FILTER_QUOTA_EXCEEDED"
    );
}
