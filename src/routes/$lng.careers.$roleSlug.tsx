import { createFileRoute, notFound } from "@tanstack/react-router";

import { getCareerRole } from "@/features/careers/content/careerRoles.ts";
import { buildCareerRoleHead } from "@/features/careers/lib/careersHead.ts";
import { CareerRolePage } from "@/features/careers/pages/CareerRolePage.tsx";

// Roles are Markdown files bundled with the app, so the loader only looks the slug up; an unknown
// slug is the not-found page.
export const Route = createFileRoute("/$lng/careers/$roleSlug")({
    loader: ({ params: { lng, roleSlug } }) => {
        const role = getCareerRole(roleSlug, lng);
        if (!role) throw notFound();
        return { role };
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
