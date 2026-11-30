/**
 * The base of every request error a feature hook throws. Its message is fixed, localized copy that
 * the hook chooses from the status: API problem bodies can echo submitted values, so they are never
 * shown or kept. Subclasses add a feature's operation or reason.
 */
export class ApiRequestError extends Error {
    constructor(
        message: string,
        /** Absent when no response arrived. */
        readonly status: number | undefined,
    ) {
        super(message);
        this.name = new.target.name;
    }

    /** A stale revision or a conflicting write: refetch, never retry blindly. */
    get isConflict() {
        return this.status === 409;
    }

    /** Authorization was missing or removed, or the record is gone. */
    get isAccessLoss() {
        return this.status === 401 || this.status === 403 || this.status === 404;
    }

    /** No definite outcome: a write may have been committed. Refresh before submitting again. */
    get isIndefinite() {
        return isIndefiniteStatus(this.status);
    }
}

/** No response, a timeout, rate limiting or a server error: the outcome is unknown. */
export function isIndefiniteStatus(status: number | undefined) {
    return status === undefined || status === 408 || status === 429 || status >= 500;
}

/** Reads only the stable error code of a problem body; its details are never shown. */
export function apiErrorCode(error: unknown): string | undefined {
    if (typeof error !== "object" || error === null || !("error" in error)) return undefined;
    return typeof error.error === "string" ? error.error : undefined;
}

/** Reads only the stable problem field name; the rejected value is never shown. */
export function apiErrorField(error: unknown): string | undefined {
    if (typeof error !== "object" || error === null || !("source" in error)) return undefined;
    const source = error.source;
    if (typeof source !== "object" || source === null || !("field" in source)) return undefined;
    return typeof source.field === "string" ? source.field : undefined;
}
