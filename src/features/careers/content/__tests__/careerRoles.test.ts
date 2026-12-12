import { describe, expect, it } from "vitest";

import { SUPPORTED_LANGUAGES } from "@/i18n/languages.ts";
import { PRIVACY_LOCALE_MAP } from "@/features/legal/content/privacy/privacy-asset-map.ts";
import { STATIC_PAGES } from "@/lib/seo/staticPages.ts";
import { getHeadingAnchor } from "@/lib/markdown/headingAnchor.ts";
import { CAREER_ROLES, getCareerRole, listOpenCareerRoles } from "../careerRoles.ts";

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
        for (const [, byLanguage] of ROLES) {
            for (const [language, role] of Object.entries(byLanguage)) {
                expect(role.body).toContain(`(/${language}/privacy#section-9)`);
                const section9 = PRIVACY_LOCALE_MAP[language]
                    .split("\n")
                    .find((line) => line.startsWith("## 9. "));
                expect(section9 && getHeadingAnchor(section9.slice(3)).id).toBe("section-9");
            }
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

describe("listOpenCareerRoles", () => {
    it("lists open roles only, newest first", () => {
        const roles = listOpenCareerRoles("en");
        expect(roles.every((role) => role.status === "open")).toBe(true);
        const dates = roles.map((role) => role.datePosted);
        expect(dates).toEqual([...dates].sort().reverse());
    });
});
