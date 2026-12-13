import { createFileRoute } from "@tanstack/react-router";

import { buildCareersHead } from "@/features/careers/lib/careersHead.ts";
import { withRoleDates } from "@/features/careers/lib/careerRole.ts";
import { CareersPage } from "@/features/careers/pages/CareersPage.tsx";

export const Route = createFileRoute("/$lng/careers/")({
    // The role files load with the careers pages only, never with the app's entry chunk.
    loader: async ({ params: { lng } }) => {
        const { listOpenCareerRoles } = await import("@/features/careers/content/careerRoles.ts");
        return { roles: listOpenCareerRoles(lng).map((role) => withRoleDates(role, lng)) };
    },
    head: ({ params }) => buildCareersHead(params.lng),
    component: CareersIndexRoute,
});

function CareersIndexRoute() {
    const { lng } = Route.useParams();
    const { roles } = Route.useLoaderData();
    return <CareersPage language={lng} roles={roles} />;
}
