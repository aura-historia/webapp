import { createFileRoute, notFound } from "@tanstack/react-router";

import { buildCareerRoleHead } from "@/features/careers/lib/careersHead.ts";
import { withRoleDates } from "@/features/careers/lib/careerRole.ts";
import { CareerRolePage } from "@/features/careers/pages/CareerRolePage.tsx";

// The role files load with the careers pages only, never with the app's entry chunk; an unknown
// slug is the not-found page.
export const Route = createFileRoute("/$lng/careers/$roleSlug")({
    loader: async ({ params: { lng, roleSlug } }) => {
        const { getCareerRole } = await import("@/features/careers/content/careerRoles.ts");
        const role = getCareerRole(roleSlug, lng);
        if (!role) throw notFound();
        return { role: withRoleDates(role, lng) };
    },
    head: ({ params, loaderData }) =>
        loaderData ? buildCareerRoleHead(loaderData.role, params.lng) : {},
    component: CareerRoleRoute,
});

function CareerRoleRoute() {
    const { lng } = Route.useParams();
    const { role } = Route.useLoaderData();
    return <CareerRolePage role={role} language={lng} />;
}
