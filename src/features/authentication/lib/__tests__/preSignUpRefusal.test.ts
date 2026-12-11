import { describe, expect, it } from "vitest";
import { getPreSignUpRefusal } from "@/features/authentication/lib/preSignUpRefusal.ts";

describe("getPreSignUpRefusal", () => {
    it.each([
        [
            "PreSignUp failed with error email address must use only ASCII characters before the @.",
            "localPartNotAscii",
        ],
        ["PreSignUp failed with error email address is invalid.", "invalid"],
        [
            "PreSignUp failed with error email address domain must be in punycode form. ",
            "domainNotPunycode",
        ],
    ] as const)("reads %j", (message, refusal) => {
        expect(getPreSignUpRefusal(message)).toBe(refusal);
    });

    it("returns null for any other message", () => {
        expect(getPreSignUpRefusal("PreSignUp failed with error something else.")).toBeNull();
        expect(getPreSignUpRefusal("")).toBeNull();
        expect(getPreSignUpRefusal(undefined)).toBeNull();
    });
});
