import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/$lng/careers")({
    component: Outlet,
});
