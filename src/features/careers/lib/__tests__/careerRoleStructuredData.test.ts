import { describe, expect, it } from "vitest";

import { getCareerRole } from "@/features/careers/content/careerRoles.ts";
import type { CareerRole } from "../careerRole.ts";
import { buildCareerRoleStructuredData, roleDescriptionHtml } from "../careerRoleStructuredData.ts";

const ROLE = getCareerRole("co-founder-growth", "en") as CareerRole;
const INPUT = {
    role: ROLE,
    siteUrl: "https://aura-historia.com",
    pageUrl: "https://aura-historia.com/en/careers/co-founder-growth",
};

describe("buildCareerRoleStructuredData", () => {
    it("publishes a JobPosting for an open role", () => {
        const [posting] = buildCareerRoleStructuredData(INPUT);
        expect(posting).toMatchObject({
            "@type": "JobPosting",
            title: "Co-founder, Growth",
            url: INPUT.pageUrl,
            datePosted: "2026-12-12",
            validThrough: "2027-03-31",
            employmentType: "OTHER",
            directApply: false,
            hiringOrganization: { "@type": "Organization", name: "Aura Historia" },
            jobLocation: { address: { addressLocality: "Leipzig", addressCountry: "DE" } },
        });
    });

    it("leaves telecommuting out for a remote role open anywhere, which names no country", () => {
        const [posting] = buildCareerRoleStructuredData(INPUT);
        expect(ROLE.applicantCountries).toEqual([]);
        expect(posting).not.toHaveProperty("jobLocationType");
        expect(posting).not.toHaveProperty("applicantLocationRequirements");
    });

    it("marks a remote role limited to named countries as telecommuting", () => {
        const [posting] = buildCareerRoleStructuredData({
            ...INPUT,
            role: { ...ROLE, applicantCountries: ["DE", "AT"] },
        });
        expect(posting).toMatchObject({
            jobLocationType: "TELECOMMUTE",
            applicantLocationRequirements: [
                { "@type": "Country", name: "DE" },
                { "@type": "Country", name: "AT" },
            ],
        });
    });

    it("publishes nothing for a closed role", () => {
        expect(
            buildCareerRoleStructuredData({ ...INPUT, role: { ...ROLE, status: "closed" } }),
        ).toEqual([]);
    });

    it.each(["onsite", "hybrid"] as const)(
        "leaves telecommuting out for a %s role",
        (workplace) => {
            const [posting] = buildCareerRoleStructuredData({
                ...INPUT,
                role: { ...ROLE, workplace, applicantCountries: ["DE"] },
            });
            expect(posting).not.toHaveProperty("jobLocationType");
            expect(posting).not.toHaveProperty("applicantLocationRequirements");
            expect(posting).toHaveProperty("jobLocation");
        },
    );
});

describe("roleDescriptionHtml", () => {
    it("turns the summary and body into escaped h2, p and ul elements", () => {
        const html = roleDescriptionHtml({
            ...ROLE,
            summary: "Lead <b>",
            body: "## Do\n\n- **One** thing\n- [Two](https://x.example)\n\n---\n\nA *line*\nand more.",
        });
        expect(html).toBe(
            "<p>Lead &lt;b&gt;</p><h2>Do</h2><ul><li><strong>One</strong> thing</li><li>Two</li></ul><p>A <em>line</em> and more.</p>",
        );
    });
});
