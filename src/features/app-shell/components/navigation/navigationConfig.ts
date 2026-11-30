import { LANDING_PAGE_FRAGMENTS } from "@/features/landing/config/landingPageFragments.ts";

export type SiteSectionId = "discover" | "platform" | "dealers" | "pricing" | "faq";

export type SiteSectionLink =
    | {
          readonly id: SiteSectionId;
          readonly translationKey: string;
          readonly kind: "landing";
          readonly fragment: string;
      }
    | {
          readonly id: SiteSectionId;
          readonly translationKey: string;
          readonly kind: "route";
          readonly to: "/$lng/partner-program";
      };

/** The site sections of the marketing header and the phone menu. */
export const SITE_SECTION_LINKS: readonly SiteSectionLink[] = [
    {
        id: "discover",
        translationKey: "header.sections.discover",
        kind: "landing",
        fragment: LANDING_PAGE_FRAGMENTS.recentlyAdded,
    },
    {
        id: "platform",
        translationKey: "header.sections.platform",
        kind: "landing",
        fragment: LANDING_PAGE_FRAGMENTS.platform,
    },
    {
        id: "dealers",
        translationKey: "header.sections.dealers",
        kind: "landing",
        fragment: LANDING_PAGE_FRAGMENTS.dealers,
    },
    {
        id: "pricing",
        translationKey: "header.sections.pricing",
        kind: "landing",
        fragment: LANDING_PAGE_FRAGMENTS.pricing,
    },
    {
        id: "faq",
        translationKey: "header.sections.faq",
        kind: "landing",
        fragment: LANDING_PAGE_FRAGMENTS.faq,
    },
];

export function getActiveSiteSection(routePathname: string): SiteSectionId | undefined {
    if (routePathname === "/partner-program" || routePathname.startsWith("/partner-program/")) {
        return "dealers";
    }

    return undefined;
}
