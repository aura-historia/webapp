import { createContext, useContext } from "react";

type AuthStepFocus = {
    /** True once the reader has moved from one step to another inside the flow. */
    readonly stepChanged: boolean;
    /** Call when an action opens another step, before it renders. */
    readonly markStepChange: () => void;
};

/**
 * Whether a step header that mounts now opens a step the reader moved to (sign-in to registration,
 * the reset code, the next onboarding step). Such a header takes focus: the control that led there
 * has unmounted, and focus would otherwise fall back to the page. The step a page opens with leaves
 * focus alone, so the skip link stays the first Tab stop.
 */
export const AuthStepFocusContext = createContext<AuthStepFocus | null>(null);

/** Marks the next header to mount as a step the reader moved to; a no-op outside the flow. */
export function useMarkAuthStepChange(): () => void {
    return useContext(AuthStepFocusContext)?.markStepChange ?? noop;
}

function noop() {}
