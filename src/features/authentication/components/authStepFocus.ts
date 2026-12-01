import { createContext, type RefObject } from "react";

/**
 * Whether the auth flow has finished its first render. Headers that mount after that open a new
 * step (sign-in to registration, the reset code, the next onboarding step), so they take focus:
 * the control that led there has unmounted, and focus would otherwise fall back to the page.
 */
export const AuthStepFocusContext = createContext<RefObject<boolean> | null>(null);
