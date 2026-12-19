import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { MOVED_LANDING_FRAGMENTS } from "@/features/landing/config/landingPageFragments.ts";

function isMovedFragment(fragment: string): fragment is keyof typeof MOVED_LANDING_FRAGMENTS {
    return Object.hasOwn(MOVED_LANDING_FRAGMENTS, fragment);
}

/**
 * Sends a link to a landing section that moved to its own page (`/#pricing`) on to that page,
 * replacing the history entry. The fragment never reaches the server, so this runs after mount.
 */
export function useMovedFragmentRedirect() {
    const navigate = useNavigate({ from: "/$lng/" });

    useEffect(() => {
        const fragment = window.location.hash.slice(1);
        if (!isMovedFragment(fragment)) return;

        void navigate({ to: MOVED_LANDING_FRAGMENTS[fragment], replace: true });
    }, [navigate]);
}
