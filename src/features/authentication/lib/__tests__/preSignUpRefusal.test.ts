import { describe, expect, it } from "vitest";
import {
    getPreSignUpRefusal,
    isAddressRefusal,
    isAddressRefusalError,
} from "@/features/authentication/lib/preSignUpRefusal.ts";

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
        [
            "PreSignUp failed with error Disposable email addresses are not accepted.",
            "disposableEmail",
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

describe("isAddressRefusal", () => {
    it("accepts only the refusals the user resolves with another address", () => {
        expect(isAddressRefusal("localPartNotAscii")).toBe(true);
        expect(isAddressRefusal("invalid")).toBe(true);
        expect(isAddressRefusal("disposableEmail")).toBe(true);
        expect(isAddressRefusal("domainNotPunycode")).toBe(false);
        expect(isAddressRefusal(undefined)).toBe(false);
        expect(isAddressRefusal("toString")).toBe(false);
    });
});

describe("isAddressRefusalError", () => {
    function lambdaError(message: string, name = "UserLambdaValidationException") {
        const error = new Error(message);
        error.name = name;
        return error;
    }

    it("recognises an address refusal from Cognito", () => {
        expect(
            isAddressRefusalError(
                lambdaError("PreSignUp failed with error email address is invalid."),
            ),
        ).toBe(true);
    });

    it("recognises a disposable address refused by Cognito", () => {
        expect(
            isAddressRefusalError(
                lambdaError(
                    "PreSignUp failed with error disposable email addresses are not accepted.",
                ),
            ),
        ).toBe(true);
    });

    it("ignores other refusals and other errors", () => {
        expect(
            isAddressRefusalError(
                lambdaError(
                    "PreSignUp failed with error email address domain must be in punycode form.",
                ),
            ),
        ).toBe(false);
        expect(
            isAddressRefusalError(
                lambdaError("email address is invalid", "InvalidParameterException"),
            ),
        ).toBe(false);
        expect(isAddressRefusalError("email address is invalid")).toBe(false);
    });
});
