import {
    getSubdivisionCountry,
    type SubdivisionCode,
} from "@/data/internal/geography/GeographicCodes.ts";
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
function exactMatch(area: string, destination: string | undefined): Match {
    if (!destination) return "maybe";
    return area === destination ? "yes" : "no";
}

function subdivisionMatch(area: SubdivisionCode, destination: ShippingDestination): Match {
    if (destination.subdivision) return exactMatch(area, destination.subdivision);
    // Without the destination's subdivision, only another country rules the area out.
    const otherCountry =
        destination.country !== undefined && getSubdivisionCountry(area) !== destination.country;
    return otherCountry ? "no" : "maybe";
}

/**
 * Whether an area holds the destination, from the facts the browser has. The dispatch origin is
 * never disclosed, so DOMESTIC stays open, and postal rules are left to the backend.
 */
function areaMatch(area: ListingShippingArea, destination: ShippingDestination): Match {
    switch (area.kind) {
        case "ANYWHERE":
            return "yes";
        case "COUNTRY":
            return exactMatch(area.code, destination.country);
        case "SUBDIVISION":
            return subdivisionMatch(area.code, destination);
        case "POSTAL":
            return exactMatch(area.country, destination.country) === "no" ? "no" : "maybe";
        case "UNSUPPORTED":
            return "no";
        default:
            return "maybe";
    }
}

function zoneMatch(areas: readonly ListingShippingArea[], destination: ShippingDestination): Match {
    const matches = new Set(areas.map((area) => areaMatch(area, destination)));
    if (matches.has("yes")) return "yes";
    return matches.has("maybe") ? "maybe" : "no";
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
