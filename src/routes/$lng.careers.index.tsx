import { createFileRoute } from "@tanstack/react-router";

import { buildCareersHead } from "@/features/careers/lib/careersHead.ts";
import { CareersPage } from "@/features/careers/pages/CareersPage.tsx";

export const Route = createFileRoute("/$lng/careers/")({
    head: ({ params }) => buildCareersHead(params.lng),
    component: CareersIndexRoute,
});

function CareersIndexRoute() {
    const { lng } = Route.useParams();
    return <CareersPage language={lng} />;
}
