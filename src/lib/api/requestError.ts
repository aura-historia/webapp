import type { ApiError } from "@/client";
import { type ApiErrorData, mapToInternalApiError } from "@/data/internal/hooks/ApiError.ts";

/**
 * The `Error` a query or mutation throws for a failed request: the translated message for the
 * problem body's stable code (`useApiError().getErrorMessage`), never the body's details.
 */
export function requestError(
    getErrorMessage: (error: ApiErrorData) => string,
    apiError: ApiError | null | undefined,
): Error {
    return new Error(getErrorMessage(mapToInternalApiError(apiError)));
}
