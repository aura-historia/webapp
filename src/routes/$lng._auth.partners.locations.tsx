import { createFileRoute } from "@tanstack/react-router";
import { validatePartnerLocationsSearch } from "@/features/partner/locations/lib/partnerLocationsSearch.ts";
import { PartnerLocationsPage } from "@/features/partner/locations/pages/PartnerLocationsPage.tsx";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";

export const Route = createFileRoute("/$lng/_auth/partners/locations")({
    validateSearch: validatePartnerLocationsSearch,
    head: () =>
        generatePageHeadMeta({
            pageKey: "partnerLocations",
            noIndex: true,
        }),
    component: PartnerLocationsPage,
});
