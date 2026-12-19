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

const PAID_NOTE =
    "Zahlungsmethode, Rechnungen und Rechnungsdaten liegen bei unserem Zahlungsanbieter.";

const handleSubscribe = vi.fn();

type AccountState =
    { readonly subscriptionType: SubscriptionType } | { readonly status: "pending" | "error" };

async function renderSection(
    state: AccountState,
    billing: { isLoading?: boolean; pendingSource?: string | null } = {},
) {
    const { useUserAccount } = await import(
        "@/features/account-management/hooks/useUserAccount.ts"
    );
    const { useStripeBilling } = await import("@/features/billing/hooks/useStripeBilling");

    const query =
        "subscriptionType" in state
            ? {
                  data: {
                      userId: "test-user-id",
                      email: "test@example.com",
                      firstName: "John",
                      lastName: "Doe",
                      language: "de",
                      currency: "EUR",
                      showUnassessedOrSensitiveContent: false,
                      role: "USER",
                      subscriptionType: state.subscriptionType,
                  },
                  isPending: false,
                  isError: false,
              }
            : {
                  data: undefined,
                  isPending: state.status === "pending",
                  isError: state.status === "error",
              };

    vi.mocked(useUserAccount).mockReturnValue(query as unknown as UseQueryResult<UserAccountData>);
    vi.mocked(useStripeBilling).mockReturnValue({
        handleSubscribe,
        isLoading: billing.isLoading ?? false,
        pendingSource: billing.pendingSource ?? null,
    });

    await act(async () => {
        renderWithRouter(<SubscriptionPlanSection />);
    });
}

/** The card with the current plan, above the plans. */
function summaryCard(): HTMLElement {
    const caption = screen.getByText("Aktuelles Abo", { selector: "span" });
    const card = caption.parentElement?.parentElement;
    if (!card) throw new Error("Missing current plan card");
    return card;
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
        await renderSection({ subscriptionType: "pro" });

        const summary = within(summaryCard());
        expect(summary.getByText("Pro")).toHaveClass("font-serif");
        expect(summary.getByText(PAID_NOTE)).toBeInTheDocument();

        await user.click(summary.getByRole("button", { name: "Abo verwalten" }));
        expect(handleSubscribe).toHaveBeenCalledWith("PRO", "YEARLY", "manage");
    });

    it("opens the portal through the Ultimate plan for an Ultimate member", async () => {
        const user = userEvent.setup();
        await renderSection({ subscriptionType: "ultimate" });

        expect(within(summaryCard()).getByText("Ultimate")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Abo verwalten" }));
        expect(handleSubscribe).toHaveBeenCalledWith("ULTIMATE", "YEARLY", "manage");
    });

    it("shows Free without a manage button, and upgrades on the paid plans", async () => {
        await renderSection({ subscriptionType: "free" });

        expect(within(summaryCard()).getByText("Kostenlos")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Abo verwalten" })).not.toBeInTheDocument();
        expect(screen.queryByText(PAID_NOTE)).not.toBeInTheDocument();

        expect(planCard("Kostenlos")).toHaveAttribute("aria-current", "true");
        expect(within(planCard("Pro")).getByRole("button", { name: "Upgrade" })).toBeEnabled();
        expect(within(planCard("Ultimate")).getByRole("button", { name: "Upgrade" })).toBeEnabled();
    });

    it("shows no plan, and no Free, while the account loads", async () => {
        await renderSection({ status: "pending" });

        const summary = summaryCard();
        expect(summary).toHaveAttribute("aria-busy", "true");
        expect(within(summary).queryByText("Kostenlos")).not.toBeInTheDocument();
        expect(summary.querySelector('[data-slot="skeleton"]')).not.toBeNull();
        expect(screen.queryByRole("button", { name: "Abo verwalten" })).not.toBeInTheDocument();
    });

    it("keeps the way to the portal when the account cannot be loaded", async () => {
        const user = userEvent.setup();
        await renderSection({ status: "error" });

        const summary = within(summaryCard());
        expect(summary.getByText("Ihr Tarif konnte nicht geladen werden.")).toBeInTheDocument();
        expect(summary.queryByText("Kostenlos")).not.toBeInTheDocument();

        await user.click(summary.getByRole("button", { name: "Abo verwalten" }));
        expect(handleSubscribe).toHaveBeenCalledWith("PRO", "YEARLY", "manage");
    });

    it("lists the plans under their own heading, the current one marked", async () => {
        await renderSection({ subscriptionType: "pro" });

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
        await renderSection({ subscriptionType: "free" });

        await user.click(screen.getByRole("button", { name: "Monatlich" }));
        await user.click(within(planCard("Ultimate")).getByRole("button", { name: "Upgrade" }));

        expect(handleSubscribe).toHaveBeenCalledWith("ULTIMATE", "MONTHLY", "plan:ultimate");
    });

    it("lets the plans wait while the portal opens, with progress on Manage only", async () => {
        await renderSection(
            { subscriptionType: "pro" },
            { isLoading: true, pendingSource: "manage" },
        );

        expect(screen.getByRole("button", { name: "Abo verwalten" })).toHaveAttribute(
            "aria-busy",
            "true",
        );
        const upgrade = within(planCard("Ultimate")).getByRole("button", { name: "Upgrade" });
        expect(upgrade).toBeDisabled();
        expect(upgrade).not.toHaveAttribute("aria-busy");
    });

    it("lets Manage wait while a plan's session opens, with progress on that plan", async () => {
        await renderSection(
            { subscriptionType: "pro" },
            { isLoading: true, pendingSource: "plan:ultimate" },
        );

        const manage = screen.getByRole("button", { name: "Abo verwalten" });
        expect(manage).toBeDisabled();
        expect(manage).not.toHaveAttribute("aria-busy");
        expect(
            within(planCard("Ultimate")).getByRole("button", { name: "Upgrade" }),
        ).toHaveAttribute("aria-busy", "true");
    });
});
