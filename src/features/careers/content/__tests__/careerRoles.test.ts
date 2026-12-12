import { describe, expect, it } from "vitest";

import { SUPPORTED_LANGUAGES } from "@/i18n/languages.ts";
import { PRIVACY_LOCALE_MAP } from "@/features/legal/content/privacy/privacy-asset-map.ts";
import { STATIC_PAGES } from "@/lib/seo/staticPages.ts";
import { getHeadingAnchor } from "@/lib/markdown/headingAnchor.ts";
import { formatRoleDay, type CareerRole } from "@/features/careers/lib/careerRole.ts";
import {
    CAREER_ROLES,
    getCareerRole,
    listOpenCareerRoles,
    openRolesNewestFirst,
} from "../careerRoles.ts";

const LANGUAGES = SUPPORTED_LANGUAGES.map(({ code }) => code);

/** Fields that are facts, not copy: every language of a role must agree on them. */
const SHARED_FIELDS = [
    "slug",
    "status",
    "datePosted",
    "validThrough",
    "employmentType",
    "workplace",
    "applicantCountries",
    "applyEmail",
] as const;

const ROLES = [...CAREER_ROLES.entries()];

describe("career roles", () => {
    it("has at least one role", () => {
        expect(ROLES.length).toBeGreaterThan(0);
    });

    it.each(ROLES)("%s is written in every language", (_slug, byLanguage) => {
        expect(Object.keys(byLanguage).sort()).toEqual([...LANGUAGES].sort());
    });

    it.each(ROLES)("%s states the same facts in every language", (_slug, byLanguage) => {
        const english = byLanguage.en;
        for (const role of Object.values(byLanguage)) {
            for (const field of SHARED_FIELDS) {
                expect(role[field], `${role.slug} ${field}`).toEqual(english[field]);
            }
            expect(role.postedOn.map((board) => board.url)).toEqual(
                english.postedOn.map((board) => board.url),
            );
            expect(role.tags).toHaveLength(english.tags.length);
        }
    });

    it.each(ROLES)("%s has the same sections in every language", (_slug, byLanguage) => {
        const headings = (body: string) =>
            body.split("\n").filter((line) => line.startsWith("## "));
        const count = headings(byLanguage.en.body).length;
        for (const role of Object.values(byLanguage)) {
            expect(headings(role.body)).toHaveLength(count);
        }
    });

    it.each(ROLES)("%s is prerendered, and indexed only while open", (slug, byLanguage) => {
        const page = STATIC_PAGES.find((entry) => entry.path === `/careers/${slug}`);
        expect(page, `add /careers/${slug} to STATIC_PAGES`).toBeDefined();
        expect(page?.indexable).toBe(byLanguage.en.status === "open");
    });

    it("prerenders the index", () => {
        expect(STATIC_PAGES).toContainEqual({ path: "/careers", indexable: true });
    });

    it("lists no careers page for a role that does not exist", () => {
        const slugs = STATIC_PAGES.filter(({ path }) => path.startsWith("/careers/")).map(
            ({ path }) => path.slice("/careers/".length),
        );
        expect(slugs.sort()).toEqual(ROLES.map(([slug]) => slug).sort());
    });

    it("links each language's privacy policy to its applications section", () => {
        const applicationsHeading: Record<string, string> = {
            de: "## 9. Bewerbungen",
            en: "## 9. Applications",
            es: "## 9. Candidaturas",
            fr: "## 9. Candidatures",
            it: "## 9. Candidature",
        };
        for (const [, byLanguage] of ROLES) {
            for (const [language, role] of Object.entries(byLanguage)) {
                expect(role.body).toContain(`(/${language}/privacy#section-9)`);
                const heading = PRIVACY_LOCALE_MAP[language]
                    .split("\n")
                    .find((line) => line.startsWith("## 9. "));
                expect(heading, language).toBe(applicationsHeading[language]);
                expect(getHeadingAnchor(heading?.slice(3) ?? "").id).toBe("section-9");
            }
        }
    });

    it.each(ROLES)("%s states its deadline in the text as in validThrough", (_slug, byLanguage) => {
        for (const [language, role] of Object.entries(byLanguage)) {
            const dates = [
                formatRoleDay(role.validThrough, language, "long"),
                formatRoleDay(role.validThrough, language, "medium"),
            ];
            expect(
                dates.some((date) => role.body.includes(date)),
                `${role.slug}-${language}: ${dates.join(" or ")}`,
            ).toBe(true);
        }
    });
});

describe("getCareerRole", () => {
    it("returns the role in the language, English for a missing language, nothing for a wrong slug", () => {
        expect(getCareerRole("co-founder-growth", "de")?.title).toContain("(m/w/d)");
        expect(getCareerRole("co-founder-growth", "xx")?.title).toBe("Co-founder, *Growth*");
        expect(getCareerRole("no-such-role", "en")).toBeUndefined();
    });
});

describe("openRolesNewestFirst", () => {
    const base = getCareerRole("co-founder-growth", "en") as CareerRole;
    const role = (slug: string, datePosted: string, status: "open" | "closed" = "open") => ({
        ...base,
        slug,
        datePosted,
        status,
    });

    it("drops closed and missing roles and puts the newest first, then by slug", () => {
        const roles = openRolesNewestFirst([
            role("older", "2026-01-01"),
            undefined,
            role("closed", "2027-01-01", "closed"),
            role("newest-b", "2026-06-01"),
            role("newest-a", "2026-06-01"),
        ]);
        expect(roles.map((entry) => entry.slug)).toEqual(["newest-a", "newest-b", "older"]);
    });

    it("is what the index lists", () => {
        expect(listOpenCareerRoles("en").map((entry) => entry.slug)).toEqual(["co-founder-growth"]);
    });
});
