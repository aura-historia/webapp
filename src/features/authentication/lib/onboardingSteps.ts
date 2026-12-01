/**
 * Registration steps after the email is verified. Each can be skipped on its own, and
 * "Skip setup" leaves all of them at once. The order is the flow's order.
 */
export const ONBOARDING_STEPS = ["search-filter", "user-details", "address"] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export function isOnboardingStep(step: unknown): step is OnboardingStep {
    return ONBOARDING_STEPS.includes(step as OnboardingStep);
}
