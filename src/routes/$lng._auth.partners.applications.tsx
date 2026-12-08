import { createFileRoute } from "@tanstack/react-router";
import { PartnerApplicationsPage } from "@/features/partner/application-management/pages/PartnerApplicationsPage.tsx";
import { validatePartnerApplicationsSearch } from "@/features/partner/application-management/lib/partnerApplicationsSearch.ts";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";

export const Route = createFileRoute("/$lng/_auth/partners/applications")({
    validateSearch: validatePartnerApplicationsSearch,
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "partnerApplications",
            language: params.lng,
            noIndex: true,
        }),
    component: PartnerApplicationsPage,
});
