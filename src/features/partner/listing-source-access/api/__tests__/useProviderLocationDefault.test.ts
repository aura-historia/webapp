import { describe, expect, it } from "vitest";
import { providerLocationDefaultErrorReason } from "../useProviderLocationDefault.ts";

describe("providerLocationDefaultErrorReason", () => {
    it("treats missing authority and a missing provider as access loss", () => {
        expect(providerLocationDefaultErrorReason(401, "read")).toBe("forbidden");
        expect(providerLocationDefaultErrorReason(403, "assign")).toBe("forbidden");
        expect(providerLocationDefaultErrorReason(404, "read", "PARTY_NOT_FOUND")).toBe("missing");
        expect(providerLocationDefaultErrorReason(400, "read")).toBe("missing");
    });

    it("reports a missing or foreign location only for commands", () => {
        expect(providerLocationDefaultErrorReason(404, "assign", "PARTY_NOT_FOUND")).toBe(
            "locationUnavailable",
        );
        expect(providerLocationDefaultErrorReason(404, "assign", "LISTING_SOURCE_NOT_FOUND")).toBe(
            "missing",
        );
    });

    it("maps conflicts, validation and outages to fixed reasons", () => {
        expect(providerLocationDefaultErrorReason(409, "clear")).toBe("conflict");
        expect(providerLocationDefaultErrorReason(400, "applicability")).toBe("invalid");
        expect(providerLocationDefaultErrorReason(503, "assign")).toBe("unavailable");
        expect(providerLocationDefaultErrorReason(undefined, "assign")).toBe("requestFailed");
        expect(providerLocationDefaultErrorReason(500, "read")).toBe("requestFailed");
    });
});
