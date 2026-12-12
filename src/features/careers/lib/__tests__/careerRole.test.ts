import { describe, expect, it } from "vitest";

import { useTimeZone } from "@/test/timeZone.ts";

import { formatRoleDay, parseCareerRole, plainRoleTitle } from "../careerRole.ts";

const VALID = `---
slug: test-role
status: open
title: Test, *Role*
kicker: Test · Kicker
summary: A summary.
datePosted: 2026-12-12
validThrough: 2027-03-31
employmentType: OTHER
workplace: onsite
applyEmail: jobs@example.com
---

## Body
`;

describe("parseCareerRole", () => {
    it("reads a valid role and fills the defaults", () => {
        const role = parseCareerRole(VALID, "test.md");
        expect(role).toMatchObject({
            slug: "test-role",
            status: "open",
            tags: [],
            postedOn: [],
            applicantCountries: [],
            body: "## Body",
        });
    });

    it("rejects unknown fields, bad values and a deadline before the posting", () => {
        expect(() => parseCareerRole(VALID.replace("slug:", "extra: x\nslug:"), "t.md")).toThrow(
            /t\.md: .*extra/,
        );
        expect(() =>
            parseCareerRole(VALID.replace("status: open", "status: paused"), "t.md"),
        ).toThrow(/status/);
        expect(() =>
            parseCareerRole(
                VALID.replace("validThrough: 2027-03-31", "validThrough: 2026-01-01"),
                "t.md",
            ),
        ).toThrow(/validThrough is before datePosted/);
        expect(() =>
            parseCareerRole(VALID.replace("workplace: onsite", "workplace: remote"), "t.md"),
        ).toThrow(/applicantCountries: a remote role names at least one applicant country/);
        expect(() =>
            parseCareerRole(
                VALID.replace("workplace: onsite", "workplace: remote\napplicantCountries: [DE]"),
                "t.md",
            ),
        ).not.toThrow();
        expect(() =>
            parseCareerRole(
                VALID.replace("validThrough: 2027-03-31", "validThrough: 2027-02-31"),
                "t.md",
            ),
        ).toThrow(/validThrough/);
        expect(() =>
            parseCareerRole(
                VALID.replace(
                    "applyEmail:",
                    "postedOn:\n  - label: X\n    url: http://x.example\napplyEmail:",
                ),
                "t.md",
            ),
        ).toThrow(/postedOn/);
    });
});

describe("plainRoleTitle", () => {
    it("drops the Markdown emphasis", () => {
        expect(plainRoleTitle("Mitgründer:in *Growth* (m/w/d)")).toBe(
            "Mitgründer:in Growth (m/w/d)",
        );
    });
});

describe("formatRoleDay", () => {
    useTimeZone("America/Los_Angeles");

    it("prints the calendar day in the language, whatever the time zone", () => {
        expect(formatRoleDay("2027-03-31", "en", "long")).toBe("31 March 2027");
        expect(formatRoleDay("2027-03-31", "en", "medium")).toBe("31 Mar 2027");
        expect(formatRoleDay("2027-01-01", "de", "medium")).toBe("01.01.2027");
    });
});
