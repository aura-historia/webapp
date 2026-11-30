import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import {
    assignSourceLocationDefault,
    changeSourceLocationDefaultApplicability,
    clearSourceLocationDefault,
    getSourceLocationDefault,
    type SourceLocationDefaultData,
} from "@/client";
import { geographyQueryKeys } from "@/data/internal/geography/GeographyQueryKeys.ts";
import {
    isValidSourceLocationEvidenceReference,
    mapToBackendAssignSourceLocationDefault,
    mapToBackendChangeSourceLocationDefaultApplicability,
    mapToBackendClearSourceLocationDefault,
    mapToSourceLocationDefault,
    type SourceLocationDefault,
} from "@/data/internal/geography/SourceLocationDefault.ts";
import { OWN_LISTING_SOURCES_QUERY_KEY } from "@/features/partner/common/api/useOwnListingSources.ts";

/**
 * A granted provider whose default location is managed, with the operator Party whose active
 * locations are selectable. Both IDs are context only: the protected source-default endpoints
 * check operator-partnership membership and the exact source grant on every request.
 */
export type ProviderLocationDefaultScope = {
    readonly viewerCacheKey: string;
    readonly listingSourceId: string;
    readonly operatorPartyId: string;
};

type Operation = "read" | "assign" | "applicability" | "clear";

export type ProviderLocationDefaultErrorReason =
    | "forbidden"
    | "missing"
    | "locationUnavailable"
    | "conflict"
    | "invalid"
    | "unavailable"
    | "requestFailed";

export class ProviderLocationDefaultRequestError extends Error {
    constructor(
        message: string,
        /** Absent when no response arrived. */
        readonly status: number | undefined,
        readonly reason: ProviderLocationDefaultErrorReason,
    ) {
        super(message);
        this.name = "ProviderLocationDefaultRequestError";
    }

    /** Authority is missing or ended, or the provider is gone: hide protected content. */
    get isAccessLoss() {
        return this.reason === "forbidden" || this.reason === "missing";
    }
}

/** Reads only the stable error code; problem details are never shown. */
function errorCode(error: unknown): string | undefined {
    if (typeof error !== "object" || error === null || !("error" in error)) return undefined;
    return typeof error.error === "string" ? error.error : undefined;
}

export function providerLocationDefaultErrorReason(
    status: number | undefined,
    operation: Operation,
    code?: string,
): ProviderLocationDefaultErrorReason {
    if (status === 401 || status === 403) return "forbidden";
    // A read is rejected with 400 only for a malformed source ID.
    if (status === 404 || (status === 400 && operation === "read")) {
        // PARTY_NOT_FOUND: the chosen location does not exist or the operator does not own it.
        return code === "PARTY_NOT_FOUND" && operation !== "read"
            ? "locationUnavailable"
            : "missing";
    }
    // Stale revision, a retired selection, or applicability without an active assignment.
    if (status === 409) return "conflict";
    if (status === 400) return "invalid";
    if (status === 503) return "unavailable";
    return "requestFailed";
}

type ErrorFactory = (
    status: number | undefined,
    operation: Operation,
    error?: unknown,
) => ProviderLocationDefaultRequestError;

export function createProviderLocationDefaultErrorFactory(t: TFunction): ErrorFactory {
    return (status, operation, error) => {
        const reason = providerLocationDefaultErrorReason(status, operation, errorCode(error));
        // Problem details can echo evidence references; show only fixed localized copy.
        return new ProviderLocationDefaultRequestError(
            t(`partnerListingSources.defaultLocation.errors.${reason}`),
            status,
            reason,
        );
    };
}

function useErrorFactory() {
    const { t } = useTranslation();
    return createProviderLocationDefaultErrorFactory(t);
}

function requireDefault(
    data: SourceLocationDefaultData | undefined,
    listingSourceId: string,
    requestError: ErrorFactory,
    operation: Operation,
): SourceLocationDefault {
    if (!data || data.listingSourceId !== listingSourceId) throw requestError(500, operation);
    return mapToSourceLocationDefault(data);
}

function defaultKey(scope: ProviderLocationDefaultScope) {
    return geographyQueryKeys.sourceLocationDefault(scope.viewerCacheKey, scope.listingSourceId);
}

/**
 * The provider's default location through the protected (non-admin) route: private, `no-store`,
 * not retried. A `403` means the viewer may not manage it, which the card shows by leaving the
 * field out.
 */
export function useProviderLocationDefault(scope: ProviderLocationDefaultScope) {
    const requestError = useErrorFactory();
    return useQuery({
        queryKey: defaultKey(scope),
        retry: false,
        queryFn: async ({ signal }) => {
            const response = await getSourceLocationDefault({
                path: { listing_source_id: scope.listingSourceId },
                signal,
                cache: "no-store",
            });
            if (response.error || !response.data) {
                throw requestError(response.response?.status, "read", response.error);
            }
            return requireDefault(response.data, scope.listingSourceId, requestError, "read");
        },
    });
}

/** Stores the returned state unless a refetch already loaded a newer revision. */
function storeDefault(
    queryClient: QueryClient,
    scope: ProviderLocationDefaultScope,
    sourceDefault: SourceLocationDefault,
) {
    queryClient.setQueryData<SourceLocationDefault>(defaultKey(scope), (cached) =>
        cached && cached.revision > sourceDefault.revision ? cached : sourceDefault,
    );
}

/**
 * Every failure but validation refetches authoritative state without touching drafts: the default
 * (stale revision) and the operator's locations (an inactive or foreign site). Lost authority
 * resets the default so protected content is not shown again; a missing provider also refreshes
 * the granted providers.
 */
function handleMutationError(
    queryClient: QueryClient,
    scope: ProviderLocationDefaultScope,
    error: Error,
) {
    if (!(error instanceof ProviderLocationDefaultRequestError) || error.reason === "invalid") {
        return;
    }
    if (error.isAccessLoss) {
        void queryClient.resetQueries({ queryKey: defaultKey(scope) });
        if (error.reason === "missing") {
            void queryClient.invalidateQueries({ queryKey: OWN_LISTING_SOURCES_QUERY_KEY });
        }
        return;
    }
    void queryClient.invalidateQueries({ queryKey: defaultKey(scope) });
    void queryClient.invalidateQueries({
        queryKey: geographyQueryKeys.partyLocationScope(
            scope.viewerCacheKey,
            scope.operatorPartyId,
        ),
    });
}

function hasInvalidEvidence(...references: readonly (string | null | undefined)[]) {
    return references.some(
        (reference) =>
            typeof reference === "string" && !isValidSourceLocationEvidenceReference(reference),
    );
}

export type AssignProviderLocationDefaultInput = {
    readonly expectedRevision: number;
    readonly partyLocationId: string;
    readonly businessAssociation?: string;
    readonly advertisedInventory?: string;
};

/** Assigns or replaces the location and both statements atomically; never retried. */
export function useAssignProviderLocationDefault(scope: ProviderLocationDefaultScope) {
    const queryClient = useQueryClient();
    const requestError = useErrorFactory();
    return useMutation({
        mutationFn: async (input: AssignProviderLocationDefaultInput) => {
            if (hasInvalidEvidence(input.businessAssociation, input.advertisedInventory)) {
                throw requestError(400, "assign");
            }
            const response = await assignSourceLocationDefault({
                path: { listing_source_id: scope.listingSourceId },
                body: mapToBackendAssignSourceLocationDefault(input),
                cache: "no-store",
            });
            if (response.error || !response.data) {
                throw requestError(response.response?.status, "assign", response.error);
            }
            return requireDefault(response.data, scope.listingSourceId, requestError, "assign");
        },
        onSuccess: (sourceDefault) => storeDefault(queryClient, scope, sourceDefault),
        onError: (error) => handleMutationError(queryClient, scope, error),
    });
}

export type ChangeProviderLocationDefaultApplicabilityInput = {
    readonly expectedRevision: number;
    /** Omitted retains the statement; `null` removes it; text sets its evidence reference. */
    readonly businessAssociation?: string | null;
    readonly advertisedInventory?: string | null;
};

/** Changes the statements on the existing, active reference without changing its location. */
export function useChangeProviderLocationDefaultApplicability(scope: ProviderLocationDefaultScope) {
    const queryClient = useQueryClient();
    const requestError = useErrorFactory();
    return useMutation({
        mutationFn: async (input: ChangeProviderLocationDefaultApplicabilityInput) => {
            if (hasInvalidEvidence(input.businessAssociation, input.advertisedInventory)) {
                throw requestError(400, "applicability");
            }
            const response = await changeSourceLocationDefaultApplicability({
                path: { listing_source_id: scope.listingSourceId },
                body: mapToBackendChangeSourceLocationDefaultApplicability(input),
                cache: "no-store",
            });
            if (response.error || !response.data) {
                throw requestError(response.response?.status, "applicability", response.error);
            }
            return requireDefault(
                response.data,
                scope.listingSourceId,
                requestError,
                "applicability",
            );
        },
        onSuccess: (sourceDefault) => storeDefault(queryClient, scope, sourceDefault),
        onError: (error) => handleMutationError(queryClient, scope, error),
    });
}

/** Clears the reference, including a retired one, at the revision the confirmation showed. */
export function useClearProviderLocationDefault(scope: ProviderLocationDefaultScope) {
    const queryClient = useQueryClient();
    const requestError = useErrorFactory();
    return useMutation({
        mutationFn: async (expectedRevision: number) => {
            const response = await clearSourceLocationDefault({
                path: { listing_source_id: scope.listingSourceId },
                body: mapToBackendClearSourceLocationDefault(expectedRevision),
                cache: "no-store",
            });
            if (response.error || !response.data) {
                throw requestError(response.response?.status, "clear", response.error);
            }
            return requireDefault(response.data, scope.listingSourceId, requestError, "clear");
        },
        onSuccess: (sourceDefault) => storeDefault(queryClient, scope, sourceDefault),
        onError: (error) => handleMutationError(queryClient, scope, error),
    });
}
