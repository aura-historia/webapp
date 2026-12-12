import { env } from "@/env";
import type { CareerRole } from "@/features/careers/lib/careerRole.ts";
import { plainRoleTitle } from "@/features/careers/lib/careerRole.ts";
import { buildCareerRoleStructuredData } from "@/features/careers/lib/careerRoleStructuredData.ts";
import i18n from "@/i18n/i18n.ts";
import { localizeUrl } from "@/i18n/routing.ts";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";
import { jsonLdScript } from "@/lib/seo/jsonLd.ts";

export const CAREERS_CANONICAL_URL = `${env.VITE_APP_URL}/careers`;

/** The careers index head, in `language`, the URL's language (`params.lng`). */
export function buildCareersHead(language: string) {
    return generatePageHeadMeta({ pageKey: "careers", language, url: CAREERS_CANONICAL_URL });
}

/**
 * A role page's head: the role title and summary from its Markdown file, and its JobPosting while
 * it is open. A closed role keeps its page but leaves search results.
 */
export function buildCareerRoleHead(role: CareerRole, language: string) {
    const canonicalUrl = `${CAREERS_CANONICAL_URL}/${role.slug}`;
    const open = role.status === "open";

    return {
        ...generatePageHeadMeta({
            pageKey: "careers",
            language,
            url: canonicalUrl,
            title: i18n.getFixedT(language)("meta.careerRole.title", {
                title: plainRoleTitle(role.title),
            }),
            description: role.summary,
            noIndex: !open,
        }),
        scripts: buildCareerRoleStructuredData({
            role,
            siteUrl: env.VITE_APP_URL,
            pageUrl: localizeUrl(canonicalUrl, language),
        }).map(jsonLdScript),
    };
}
