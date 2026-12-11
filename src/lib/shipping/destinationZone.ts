import { getSubdivisionCountry } from "@/data/internal/geography/GeographicCodes.ts";
import type {
    ListingShippingArea,
    ListingShippingCoverage,
    PersonalizedShippingDetail,
    ShippingDestination,
} from "@/data/internal/shipping/ListingShipping.ts";

type Match = "yes" | "no" | "maybe";

/**
 * Whether an area holds the destination, from the facts the browser has. The dispatch origin is
 * never disclosed, so DOMESTIC stays open, and postal rules are left to the backend.
 */
function areaMatch(area: ListingShippingArea, destination: ShippingDestination): Match {
    switch (area.kind) {
        case "ANYWHERE":
            return "yes";
        case "COUNTRY":
            if (!destination.country) return "maybe";
            return area.code === destination.country ? "yes" : "no";
        case "SUBDIVISION":
            if (destination.subdivision)
                return area.code === destination.subdivision ? "yes" : "no";
            if (destination.country && getSubdivisionCountry(area.code) !== destination.country) {
                return "no";
            }
            return "maybe";
        case "POSTAL":
            return destination.country && area.country !== destination.country ? "no" : "maybe";
        case "UNSUPPORTED":
            return "no";
        default:
            return "maybe";
    }
}

function zoneMatch(areas: readonly ListingShippingArea[], destination: ShippingDestination): Match {
    const matches = areas.map((area) => areaMatch(area, destination));
    if (matches.includes("yes")) return "yes";
    return matches.includes("maybe") ? "maybe" : "no";
}

/**
 * The index of the zone that applies to the viewer's search location, only when it is certain:
 * zones apply first match first, so every earlier zone must surely not hold the destination, and
 * the backend's options for it must all be services of that zone. Otherwise undefined, and the
 * provider's order stands. Only for ordering what is shown; it decides no outcome.
 */
export function destinationZoneIndex(
    coverage: ListingShippingCoverage,
    personal: PersonalizedShippingDetail | undefined,
): number | undefined {
    const options = personal?.options ?? [];
    if (!personal || options.length === 0) return undefined;
    for (const [index, zone] of coverage.zones.entries()) {
        const match = zoneMatch(zone.areas, personal.destination);
        if (match === "maybe") return undefined;
        if (match === "no") continue;
        const services = new Set(zone.services.map((service) => service.code));
        return options.every((option) => services.has(option.service)) ? index : undefined;
    }
    return undefined;
}
