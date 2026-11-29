import type { TFunction } from "i18next";
import type { GeographicPosition } from "@/data/internal/geography/GeographicPosition.ts";
import type { PartyLocation } from "@/data/internal/geography/PartyLocation.ts";
import { formatCoordinates, formatCountryName } from "@/features/geography/lib/formatGeography.ts";

/**
 * Country name, subdivision code and postal code as stored, or `undefined` when none was
 * recorded. The editor no longer asks for them; locations recorded earlier can still carry them.
 */
export function formatPartyLocationRegion(
    location: PartyLocation,
    language: string,
): string | undefined {
    const geography = location.geography;
    const parts = [
        geography?.country && formatCountryName(geography.country, language),
        geography?.subdivision,
        geography?.postalCode,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : undefined;
}

/** "48.1394° N, 11.5843° E · Premises, ±25 m". */
export function formatPartyLocationPoint(
    position: GeographicPosition,
    language: string,
    t: TFunction,
): string {
    const accuracy =
        position.accuracyMetres === undefined
            ? undefined
            : `±${new Intl.NumberFormat(language, {
                  style: "unit",
                  unit: "meter",
                  maximumFractionDigits: 1,
              }).format(position.accuracyMetres)}`;
    return [
        formatCoordinates(position.point, language, t),
        [t(`partyLocations.precisions.${position.precision}`), accuracy].filter(Boolean).join(", "),
    ].join(" · ");
}

/** One line for lists: the address on one line, else the point, else the stored region. */
export function formatPartyLocationPlace(
    location: PartyLocation,
    language: string,
    t: TFunction,
): string {
    const address = location.geography?.addressText
        ?.split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .join(", ");
    if (address) return address;
    if (location.position) return formatPartyLocationPoint(location.position, language, t);
    return formatPartyLocationRegion(location, language) ?? t("partyLocations.fields.noGeography");
}
