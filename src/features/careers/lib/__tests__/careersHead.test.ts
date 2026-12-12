import { describe, expect, it, vi } from "vitest";

import { getCareerRole } from "@/features/careers/content/careerRoles.ts";
import type { CareerRole } from "../careerRole.ts";
import { buildCareerRoleHead, buildCareersHead } from "../careersHead.ts";

vi.mock("@/env", () => ({ env: { VITE_APP_URL: "https://aura-historia.com" } }));

const ROLE = getCareerRole("co-founder-growth", "de") as CareerRole;

function metaContent(head: ReturnType<typeof buildCareerRoleHead>, name: string) {
    const tag = head.meta.find((entry) => "name" in entry && entry.name === name);
    return tag && "content" in tag ? tag.content : undefined;
}

describe("careers head", () => {
    it("titles the index from its translation", () => {
        const head = buildCareersHead("de");
        expect(head.meta[0]).toEqual({ title: "Karriere | Aura Historia" });
        expect(head.links?.[0]).toEqual({
            rel: "canonical",
            href: "https://aura-historia.com/de/careers",
        });
    });

    it("titles an open role from its file, with its JobPosting and hreflang", () => {
        const head = buildCareerRoleHead(ROLE, "de");
        expect(head.meta[0]).toEqual({
            title: "Mitgründer:in Growth (m/w/d) | Karriere bei Aura Historia",
        });
        expect(metaContent(head, "description")).toBe(ROLE.summary);
        expect(metaContent(head, "robots")).toBeUndefined();
        expect(head.scripts).toHaveLength(1);
        expect(head.links?.some((link) => "hrefLang" in link && link.hrefLang === "en")).toBe(true);
    });

    it("keeps a closed role out of search", () => {
        const head = buildCareerRoleHead({ ...ROLE, status: "closed" }, "de");
        expect(metaContent(head, "robots")).toBe("noindex, nofollow");
        expect(head.scripts).toEqual([]);
        expect(head.links?.some((link) => "hrefLang" in link)).toBe(false);
    });
});
