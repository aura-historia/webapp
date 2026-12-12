import type { ApiError } from "@/client";
import { type ApiErrorData, mapToInternalApiError } from "@/data/internal/hooks/ApiError.ts";

/**
 * A failed request with the problem body's status and stable code, so a caller can react to a
 * specific failure. The message is the translated copy for the code, never the body's details.
 */
export class ApiProblemError extends Error {
    constructor(
        message: string,
        readonly status: number,
        readonly code: string,
    ) {
        super(message);
        this.name = "ApiProblemError";
    }
}

/**
 * The `Error` a query or mutation throws for a failed request: the translated message for the
 * problem body's stable code (`useApiError().getErrorMessage`), never the body's details.
 */
export function requestError(
    getErrorMessage: (error: ApiErrorData) => string,
    apiError: ApiError | null | undefined,
): ApiProblemError {
    const error = mapToInternalApiError(apiError);
    return new ApiProblemError(getErrorMessage(error), error.status, error.error);
}
