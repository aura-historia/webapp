import { createFileRoute } from "@tanstack/react-router";
import { PartnerListingSourcesPage } from "@/features/partner/listing-source-access/pages/PartnerListingSourcesPage.tsx";
import { generatePageHeadMeta } from "@/lib/seo/pageHeadMeta.ts";

export const Route = createFileRoute("/$lng/_auth/partners/providers")({
    head: ({ params }) =>
        generatePageHeadMeta({
            pageKey: "partnerListingSources",
            language: params.lng,
            noIndex: true,
        }),
    component: PartnerListingSourcesPage,
});
