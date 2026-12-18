import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UseQueryResult } from "@tanstack/react-query";
import { SubscriptionPlanSection } from "../SubscriptionPlanSection.tsx";
import type { SubscriptionType } from "@/data/internal/account/SubscriptionType.ts";
import type { UserAccountData } from "@/data/internal/account/UserAccountData.ts";
import { renderWithRouter } from "@/test/utils.tsx";

vi.mock("@/features/account-management/hooks/useUserAccount.ts");
vi.mock("@/features/billing/hooks/useStripeBilling");
vi.mock("@/features/authentication/hooks/useResolvedAuth", () => ({
    useResolvedAuth: () => ({
        user: { userId: "test-user-id", username: "test@example.com" },
        isAuthenticated: true,
        isLoading: false,
        isResolved: true,
        signOut: vi.fn(),
    }),
}));

const handleSubscribe = vi.fn();

async function renderSection(subscriptionType: SubscriptionType) {
    const { useUserAccount } = await import(
        "@/features/account-management/hooks/useUserAccount.ts"
    );
    const { useStripeBilling } = await import("@/features/billing/hooks/useStripeBilling");

    vi.mocked(useUserAccount).mockReturnValue({
        data: {
            userId: "test-user-id",
            email: "test@example.com",
            firstName: "John",
            lastName: "Doe",
            language: "de",
            currency: "EUR",
            showUnassessedOrSensitiveContent: false,
            role: "USER",
            subscriptionType,
        },
        isLoading: false,
        isPending: false,
        isError: false,
        error: null,
    } as unknown as UseQueryResult<UserAccountData>);
    vi.mocked(useStripeBilling).mockReturnValue({ handleSubscribe, isLoading: false });

    await act(async () => {
        renderWithRouter(<SubscriptionPlanSection />);
    });
}

/** The plan card labelled by the plan's name. */
function planCard(name: string): HTMLElement {
    const heading = screen.getByRole("heading", { level: 4, name });
    const card = heading.closest("article");
    if (!card) throw new Error(`Missing card for ${name}`);
    return card;
}

describe("SubscriptionPlanSection", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("shows a paid plan with the way to the payment provider's portal", async () => {
        const user = userEvent.setup();
        await renderSection("pro");

        expect(screen.getByText("Aktuelles Abo", { selector: "span" })).toBeInTheDocument();
        expect(
            screen.getByText(
                "Zahlungsmethode, Rechnungen und Rechnungsdaten liegen bei unserem Zahlungsanbieter.",
            ),
        ).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Abo verwalten" }));
        expect(handleSubscribe).toHaveBeenCalledWith("PRO", "YEARLY");
    });

    it("opens the portal through the Ultimate plan for an Ultimate member", async () => {
        const user = userEvent.setup();
        await renderSection("ultimate");

        await user.click(screen.getByRole("button", { name: "Abo verwalten" }));
        expect(handleSubscribe).toHaveBeenCalledWith("ULTIMATE", "YEARLY");
    });

    it("shows Free without a manage button, and upgrades on the paid plans", async () => {
        await renderSection("free");

        expect(screen.queryByRole("button", { name: "Abo verwalten" })).not.toBeInTheDocument();
        expect(
            screen.queryByText(
                "Zahlungsmethode, Rechnungen und Rechnungsdaten liegen bei unserem Zahlungsanbieter.",
            ),
        ).not.toBeInTheDocument();

        expect(planCard("Kostenlos")).toHaveAttribute("aria-current", "true");
        expect(within(planCard("Pro")).getByRole("button", { name: "Upgrade" })).toBeEnabled();
        expect(within(planCard("Ultimate")).getByRole("button", { name: "Upgrade" })).toBeEnabled();
    });

    it("lists the plans under their own heading, the current one marked", async () => {
        await renderSection("pro");

        expect(screen.getByRole("heading", { level: 3, name: "Tarife" })).toBeInTheDocument();
        expect(screen.getAllByRole("article")).toHaveLength(3);
        expect(planCard("Pro")).toHaveAttribute("aria-current", "true");
        expect(within(planCard("Pro")).getByText("Aktuelles Abo")).toBeInTheDocument();
        expect(
            within(planCard("Kostenlos")).getByRole("button", { name: "Abo wechseln" }),
        ).toBeInTheDocument();
        expect(
            within(planCard("Ultimate")).getByRole("button", { name: "Upgrade" }),
        ).toBeInTheDocument();
        // The account shows no sales badge.
        expect(screen.queryByText("Am beliebtesten")).not.toBeInTheDocument();
    });

    it("checks a Free member out for the plan and interval shown", async () => {
        const user = userEvent.setup();
        await renderSection("free");

        await user.click(screen.getByRole("button", { name: "Monatlich" }));
        await user.click(within(planCard("Ultimate")).getByRole("button", { name: "Upgrade" }));

        expect(handleSubscribe).toHaveBeenCalledWith("ULTIMATE", "MONTHLY");
    });
});
