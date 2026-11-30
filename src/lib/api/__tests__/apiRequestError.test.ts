import { describe, expect, it } from "vitest";
import {
    ApiRequestError,
    apiErrorCode,
    apiErrorField,
    isIndefiniteStatus,
} from "@/lib/api/apiRequestError.ts";

class ExampleRequestError extends ApiRequestError {}

describe("ApiRequestError", () => {
    it("keeps the localized message and status, named after its subclass", () => {
        const error = new ExampleRequestError("Not found", 404);

        expect(error).toBeInstanceOf(Error);
        expect(error.message).toBe("Not found");
        expect(error.status).toBe(404);
        expect(error.name).toBe("ExampleRequestError");
    });

    it("classifies conflicts, lost access and indefinite outcomes", () => {
        expect(new ApiRequestError("", 409).isConflict).toBe(true);
        expect(new ApiRequestError("", 403).isAccessLoss).toBe(true);
        expect(new ApiRequestError("", 404).isAccessLoss).toBe(true);
        expect(new ApiRequestError("", undefined).isIndefinite).toBe(true);
        expect(new ApiRequestError("", 400).isIndefinite).toBe(false);
    });
});

describe("isIndefiniteStatus", () => {
    it("treats no response, timeouts, rate limits and server errors as unknown outcomes", () => {
        expect([undefined, 408, 429, 500, 503].map(isIndefiniteStatus)).toEqual([
            true,
            true,
            true,
            true,
            true,
        ]);
        expect([400, 404, 409].map(isIndefiniteStatus)).toEqual([false, false, false]);
    });
});

describe("apiErrorCode and apiErrorField", () => {
    it("read only the stable code and field name of a problem body", () => {
        const body = {
            error: "AUCTION_NOT_FOUND",
            detail: "secret",
            source: { field: "auctionId" },
        };

        expect(apiErrorCode(body)).toBe("AUCTION_NOT_FOUND");
        expect(apiErrorField(body)).toBe("auctionId");
        expect(apiErrorCode("nope")).toBeUndefined();
        expect(apiErrorField({ source: "x" })).toBeUndefined();
    });
});
