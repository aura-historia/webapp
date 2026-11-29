import { z } from "zod";
import {
    isBoundedSingleLine,
    isBoundedText,
    MAX_ADDRESS_TEXT_BYTES,
    type GeographicAssertionsInput,
} from "@/data/internal/geography/GeographicAssertions.ts";
import {
    GEOGRAPHIC_PRECISIONS,
    parseGeographicPoint,
    type GeographicPosition,
} from "@/data/internal/geography/GeographicPosition.ts";
import {
    type CorrectPartyLocationInput,
    type CreatePartyLocationInput,
    MAX_EVIDENCE_REFERENCE_BYTES,
    MAX_PARTY_LOCATION_LABEL_BYTES,
    PARTY_LOCATION_EVIDENCE_SCOPES,
    PARTY_LOCATION_ROLES,
    type PartyLocation,
    type PartyLocationEvidenceInput,
} from "@/data/internal/geography/PartyLocation.ts";

/**
 * How a location is placed: by its address, which the backend locates (exactly when a suggestion
 * was picked), or by coordinates the user enters. A location has one or the other.
 */
export const PARTY_LOCATION_LOCATE_BY = ["address", "coordinates"] as const;
export type PartyLocationLocateBy = (typeof PARTY_LOCATION_LOCATE_BY)[number];

/** Text fields hold the input verbatim; blank optional fields mean "not asserted". */
export const partyLocationFormSchema = z
    .object({
        label: z.string(),
        roles: z.array(z.enum(PARTY_LOCATION_ROLES)),
        locateBy: z.enum(PARTY_LOCATION_LOCATE_BY),
        addressText: z.string(),
        latitude: z.string(),
        longitude: z.string(),
        precision: z.union([z.literal(""), z.enum(GEOGRAPHIC_PRECISIONS)]),
        accuracyMetres: z.string(),
        evidenceReference: z.string(),
        evidenceScope: z.enum(PARTY_LOCATION_EVIDENCE_SCOPES),
        /** `YYYY-MM-DD`, interpreted as a UTC calendar day. */
        evidenceObservedOn: z.string(),
    })
    .superRefine((values, context) => {
        const issue = (path: keyof typeof values, message: string) =>
            context.addIssue({ code: "custom", path: [path], message });

        const label = values.label.trim();
        if (!label) issue("label", "partyLocations.validation.labelRequired");
        else if (!isBoundedSingleLine(label, MAX_PARTY_LOCATION_LABEL_BYTES)) {
            issue("label", "partyLocations.validation.labelInvalid");
        }

        // Only the chosen way is validated and sent; the other one's fields are ignored.
        if (values.locateBy === "address") {
            if (
                !isBlank(values.addressText) &&
                !isBoundedText(values.addressText, MAX_ADDRESS_TEXT_BYTES)
            ) {
                issue("addressText", "partyLocations.validation.addressTextTooLong");
            }
        } else if (hasPositionInput(values)) {
            const latitude = parseDecimal(values.latitude);
            const longitude = parseDecimal(values.longitude);
            if (latitude === undefined || Math.abs(latitude) > 90) {
                issue("latitude", "partyLocations.validation.latitudeInvalid");
            }
            if (longitude === undefined || Math.abs(longitude) > 180) {
                issue("longitude", "partyLocations.validation.longitudeInvalid");
            }
            if (!values.precision)
                issue("precision", "partyLocations.validation.precisionRequired");
            if (!isBlank(values.accuracyMetres)) {
                const accuracy = parseDecimal(values.accuracyMetres);
                if (accuracy === undefined || accuracy < 0) {
                    issue("accuracyMetres", "partyLocations.validation.accuracyInvalid");
                }
            }
        }

        if (isBlank(values.evidenceReference)) {
            if (values.evidenceObservedOn) {
                issue("evidenceReference", "partyLocations.validation.evidenceReferenceRequired");
            }
        } else if (!isBoundedSingleLine(values.evidenceReference, MAX_EVIDENCE_REFERENCE_BYTES)) {
            issue("evidenceReference", "partyLocations.validation.evidenceReferenceInvalid");
        }
        if (values.evidenceObservedOn && !parseUtcDay(values.evidenceObservedOn)) {
            issue("evidenceObservedOn", "partyLocations.validation.observedOnInvalid");
        }
    });

export type PartyLocationFormValues = z.infer<typeof partyLocationFormSchema>;

function isBlank(value: string) {
    return value.trim().length === 0;
}

function hasPositionInput(values: PartyLocationFormValues) {
    return (
        !isBlank(values.latitude) ||
        !isBlank(values.longitude) ||
        values.precision !== "" ||
        !isBlank(values.accuracyMetres)
    );
}

/** Plain decimal degrees or metres; a single comma is accepted as the decimal separator. */
export function parseDecimal(value: string): number | undefined {
    const normalized = value.trim().replace(/^([+-]?\d+),(\d+)$/, "$1.$2");
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(normalized)) return undefined;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : undefined;
}

function parseUtcDay(value: string): Date | undefined {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
        ? undefined
        : date;
}

/**
 * A location with a point opens on coordinates, every other one on the address. A stored
 * location can have both (recorded before the editor offered only one way); the hidden part
 * stays unchanged unless the user switches to the other way.
 */
export function initialLocateBy(location?: PartyLocation): PartyLocationLocateBy {
    return location?.position ? "coordinates" : "address";
}

export function toPartyLocationFormValues(location?: PartyLocation): PartyLocationFormValues {
    const position = location?.position;
    const evidence = location?.evidence;
    return {
        label: location?.label ?? "",
        roles: [...(location?.roles ?? [])],
        locateBy: initialLocateBy(location),
        addressText: location?.geography?.addressText ?? "",
        latitude: position ? String(position.point.latitude) : "",
        longitude: position ? String(position.point.longitude) : "",
        precision: position?.precision ?? "",
        accuracyMetres:
            position?.accuracyMetres === undefined ? "" : String(position.accuracyMetres),
        evidenceReference: evidence?.reference ?? "",
        evidenceScope: evidence?.scope ?? "SITE_DESCRIPTION",
        evidenceObservedOn: evidence?.observedAt?.toISOString().slice(0, 10) ?? "",
    };
}

/** Relocation starts a new location: only the label and business roles carry over. */
export function toRelocationFormValues(location: PartyLocation): PartyLocationFormValues {
    return { ...toPartyLocationFormValues(), label: location.label, roles: [...location.roles] };
}

/** The address as entered; the backend derives country, region and point from it. */
function toGeography(values: PartyLocationFormValues): GeographicAssertionsInput | undefined {
    if (values.locateBy !== "address" || isBlank(values.addressText)) return undefined;
    return { addressText: values.addressText };
}

function toPosition(values: PartyLocationFormValues): GeographicPosition | undefined {
    if (values.locateBy !== "coordinates" || !hasPositionInput(values) || !values.precision) {
        return undefined;
    }
    const point = parseGeographicPoint(
        parseDecimal(values.latitude),
        parseDecimal(values.longitude),
    );
    if (!point) return undefined;
    const accuracyMetres = isBlank(values.accuracyMetres)
        ? undefined
        : parseDecimal(values.accuracyMetres);
    return {
        point,
        precision: values.precision,
        ...(accuracyMetres === undefined ? {} : { accuracyMetres }),
    };
}

function toEvidence(values: PartyLocationFormValues): PartyLocationEvidenceInput | undefined {
    if (isBlank(values.evidenceReference)) return undefined;
    const observedAt = parseUtcDay(values.evidenceObservedOn);
    return {
        reference: values.evidenceReference,
        scope: values.evidenceScope,
        ...(observedAt ? { observedAt } : {}),
    };
}

function sortedRoles(values: PartyLocationFormValues) {
    return PARTY_LOCATION_ROLES.filter((role) => values.roles.includes(role));
}

/**
 * `placeId` is the picked suggestion, passed only while the address text is still its label; it
 * is sent only with an address.
 */
export function buildCreatePartyLocationInput(
    values: PartyLocationFormValues,
    relocates?: CreatePartyLocationInput["relocates"],
    placeId?: string,
): CreatePartyLocationInput {
    const geography = toGeography(values);
    const position = toPosition(values);
    const evidence = toEvidence(values);
    return {
        label: values.label.trim(),
        roles: sortedRoles(values),
        ...(geography ? { geography } : {}),
        ...(position ? { position } : {}),
        ...(evidence ? { evidence } : {}),
        ...(relocates ? { relocates } : {}),
        ...(geography && placeId ? { placeId } : {}),
    };
}

const same = (left: unknown, right: unknown) =>
    JSON.stringify(left ?? null) === JSON.stringify(right ?? null);

/**
 * The address and point parts of a correction. In the chosen way, a changed value is sent (`null`
 * when cleared); a new pick is sent with the address even when the text is unchanged. Switching
 * to the other way clears what the location had in the way left behind, so it never keeps both.
 * Otherwise the hidden part is omitted, which keeps it as stored: an address with a country,
 * region or postal code recorded earlier keeps them until the address itself changes.
 */
function correctedPlace(
    values: PartyLocationFormValues,
    original: PartyLocation,
    placeId: string | undefined,
): Pick<CorrectPartyLocationInput, "geography" | "position" | "placeId"> {
    const switched = values.locateBy !== initialLocateBy(original);
    if (values.locateBy === "address") {
        const geography = toGeography(values);
        const changed =
            (geography?.addressText ?? "") !== (original.geography?.addressText ?? "") ||
            (geography !== undefined && placeId !== undefined);
        return {
            ...(changed && (geography || original.geography)
                ? { geography: geography ?? null }
                : {}),
            ...(switched && original.position ? { position: null } : {}),
            ...(changed && geography && placeId ? { placeId } : {}),
        };
    }
    const position = toPosition(values);
    const stored = toPosition({ ...toPartyLocationFormValues(original), locateBy: "coordinates" });
    return {
        ...(same(position, stored) ? {} : { position: position ?? null }),
        ...(switched && original.geography ? { geography: null } : {}),
    };
}

/**
 * Same-location correction containing only the groups the draft changed relative to `original`,
 * the location as it was when editing began. Unchanged groups are omitted so concurrent edits and
 * values this app cannot display stay intact; a cleared group is sent as `null`. Returns
 * `undefined` when nothing changed.
 */
export function buildCorrectPartyLocationInput(
    values: PartyLocationFormValues,
    original: PartyLocation,
    expectedRevision: number,
    placeId?: string,
): CorrectPartyLocationInput | undefined {
    const before = toPartyLocationFormValues(original);
    const label = values.label.trim();
    const roles = sortedRoles(values);
    const evidence = toEvidence(values);

    const input: CorrectPartyLocationInput = {
        expectedRevision,
        ...(label === before.label.trim() ? {} : { label }),
        ...(same(roles, sortedRoles(before)) ? {} : { roles }),
        ...correctedPlace(values, original, placeId),
        ...(same(evidence, toEvidence(before)) ? {} : { evidence: evidence ?? null }),
    };
    return Object.keys(input).length > 1 ? input : undefined;
}
