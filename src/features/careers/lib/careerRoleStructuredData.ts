import { type CareerRole, plainRoleTitle } from "@/features/careers/lib/careerRole.ts";
import { buildOrganizationNode } from "@/features/app-shell/lib/siteStructuredData.ts";

function escapeHtml(text: string): string {
    return text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

/** Inline Markdown of a role line as HTML: bold and italic kept, links reduced to their text. */
function inlineHtml(markdown: string): string {
    return escapeHtml(markdown)
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

/**
 * The role description as the simple HTML Google Jobs reads (`h2`, `p`, `ul`): the summary, then
 * the Markdown body. Only the elements role files use are converted; rules are dropped.
 */
export function roleDescriptionHtml(role: CareerRole): string {
    const html = [`<p>${inlineHtml(role.summary)}</p>`];
    let paragraph: string[] = [];
    let list: string[] = [];
    const flush = () => {
        if (paragraph.length > 0) html.push(`<p>${inlineHtml(paragraph.join(" "))}</p>`);
        if (list.length > 0)
            html.push(`<ul>${list.map((item) => `<li>${inlineHtml(item)}</li>`).join("")}</ul>`);
        paragraph = [];
        list = [];
    };

    for (const rawLine of role.body.split(/\r?\n/)) {
        const line = rawLine.trim();
        const heading = /^#{1,6}\s+(.+)$/.exec(line);
        const item = /^[-*]\s+(.+)$/.exec(line);
        if (line === "" || /^-{3,}$/.test(line)) {
            flush();
        } else if (heading) {
            flush();
            html.push(`<h2>${inlineHtml(heading[1])}</h2>`);
        } else if (item) {
            if (paragraph.length > 0) flush();
            list.push(item[1]);
        } else {
            if (list.length > 0) flush();
            paragraph.push(line);
        }
    }
    flush();
    return html.join("");
}

type CareerRoleStructuredDataInput = {
    readonly role: CareerRole;
    /** The site origin, e.g. `https://aura-historia.com`. */
    readonly siteUrl: string;
    /** The localized canonical URL of the role page. */
    readonly pageUrl: string;
};

/**
 * The JobPosting of an open role, for Google Jobs and other readers of schema.org. Every value
 * repeats what the page shows. Closed roles publish none.
 */
export function buildCareerRoleStructuredData({
    role,
    siteUrl,
    pageUrl,
}: CareerRoleStructuredDataInput) {
    if (role.status !== "open") return [];

    // Google Jobs accepts TELECOMMUTE only with the countries applicants may work from; a role open
    // to anyone, anywhere, has none to name, so it is published at its Leipzig location only.
    const telecommute = role.workplace === "remote" && role.applicantCountries.length > 0;
    const jobPosting = {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        title: plainRoleTitle(role.title),
        description: roleDescriptionHtml(role),
        url: pageUrl,
        datePosted: role.datePosted,
        validThrough: role.validThrough,
        employmentType: role.employmentType,
        directApply: false,
        hiringOrganization: buildOrganizationNode(siteUrl),
        jobLocation: {
            "@type": "Place",
            address: {
                "@type": "PostalAddress",
                addressLocality: "Leipzig",
                addressRegion: "SN",
                addressCountry: "DE",
            },
        },
        ...(telecommute ? { jobLocationType: "TELECOMMUTE" } : {}),
        ...(telecommute
            ? {
                  applicantLocationRequirements: role.applicantCountries.map((country) => ({
                      "@type": "Country",
                      name: country,
                  })),
              }
            : {}),
    };

    return [jobPosting] as const;
}
