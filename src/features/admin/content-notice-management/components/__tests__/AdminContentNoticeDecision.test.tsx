import type { ReactNode } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminContentNotice } from "@/data/internal/content-notice/AdminContentNotice.ts";
import testI18n from "@/i18n/i18nForTests";
import { formatNumber } from "@/lib/utils.ts";
import { AdminContentNoticeDialog } from "../AdminContentNoticeDialog.tsx";

const mocks = vi.hoisted(() => ({
    detail: vi.fn(),
    mutateAsync: vi.fn(),
    decision: { isPending: false, error: null as Error | null },
}));

vi.mock("../../api/useAdminContentNotices.ts", () => {
    class AdminContentNoticeDecisionError extends Error {
        constructor(
            message: string,
            readonly status: number | undefined,
            readonly reason: string,
        ) {
            super(message);
        }

        get requiresReconciliation() {
            return ["alreadyDecided", "changed", "missing", "indefinite"].includes(this.reason);
        }
    }
    return {
        AdminContentNoticeDecisionError,
        AdminContentNoticeRequestError: class extends Error {},
        useAdminContentNotice: mocks.detail,
        useDecideAdminContentNotice: () => ({
            mutateAsync: mocks.mutateAsync,
            reset: vi.fn(),
            isPending: mocks.decision.isPending,
            error: mocks.decision.error,
        }),
    };
});
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@tanstack/react-router", () => ({
    Link: ({ children, className }: { children: ReactNode; className?: string }) => (
        <a href="/link" className={className}>
            {children}
        </a>
    ),
}));

const t = (key: string, options: Record<string, unknown> = {}) => testI18n.t(key, options);
const number = (value: number) => formatNumber(value, testI18n.language);
const languageName = (code: string) =>
    new Intl.DisplayNames([testI18n.language], { type: "language" }).of(code);

const open: AdminContentNotice = {
    id: "ntc_1",
    state: "SUBMITTED",
    created: new Date("2026-11-21T16:42:00Z"),
    updated: new Date("2026-11-21T16:43:00Z"),
    version: 3,
    target: { type: "LISTING_SOURCE", listingSourceId: "ls_1" },
    snapshot: { listingSourceName: "Galerie Lenbach (then)", partner: false },
    current: {
        listingSource: {
            exists: true,
            name: "Galerie Lenbach",
            slugId: "galerie-lenbach",
            ingestionMethods: ["WEB_CRAWL"],
            partner: false,
            lifecycle: "ACTIVE",
        },
    },
    role: "PROVIDER",
    reason: "PROVIDER_OPT_OUT",
    additionalUrls: [],
    submitter: { name: "Peter Lenbach", email: "peter@example.com", language: "de" },
};

function renderDialog(notice: AdminContentNotice = open) {
    mocks.detail.mockReturnValue({ data: notice, isPending: false, error: null, refetch: vi.fn() });
    render(<AdminContentNoticeDialog noticeId={notice.id} language="en" onClose={vi.fn()} />);
    return screen.getByRole("dialog");
}

describe("deciding a content notice", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.decision.isPending = false;
        mocks.decision.error = null;
    });

    it("offers Reject and Approve on an open notice only", () => {
        const dialog = renderDialog();
        expect(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.approve") }),
        ).toBeVisible();
        expect(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.reject") }),
        ).toBeVisible();
    });

    it("states the approval's effect on a provider and approves with the version read", async () => {
        const user = userEvent.setup();
        mocks.mutateAsync.mockResolvedValue({ state: "APPROVED" });
        const dialog = renderDialog();

        await user.click(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.approve") }),
        );
        const confirm = screen.getByRole("alertdialog");
        expect(
            within(confirm).getByText(
                t("adminContentNotices.decision.approveEffectSource", {
                    provider: "Galerie Lenbach",
                }),
            ),
        ).toBeVisible();
        expect(within(confirm).getByText(t("adminContentNotices.decision.emailed"))).toBeVisible();
        expect(
            within(confirm).getByText(t("adminCommon.confirm.version", { version: 3 })),
        ).toBeVisible();

        await user.click(
            within(confirm).getByRole("button", {
                name: t("adminContentNotices.decision.approveConfirmSource"),
            }),
        );
        expect(mocks.mutateAsync).toHaveBeenCalledWith({ outcome: "APPROVED", expectedVersion: 3 });
    });

    it("says a listing is taken down and that a notifier without e-mail is not told", async () => {
        const user = userEvent.setup();
        const dialog = renderDialog({
            ...open,
            target: { type: "PRODUCT_LISTING", listingSourceId: "ls_1", productListingId: "pl_1" },
            current: { ...open.current, productListing: { exists: true, lifecycle: "ACTIVE" } },
            submitter: { language: "fr" },
        });

        await user.click(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.approve") }),
        );
        const confirm = screen.getByRole("alertdialog");
        expect(
            within(confirm).getByText(t("adminContentNotices.decision.approveEffectListing")),
        ).toBeVisible();
        expect(
            within(confirm).getByText(t("adminContentNotices.decision.notEmailed")),
        ).toBeVisible();
    });

    it("requires a reason, names the notifier's language and sends the reason", async () => {
        const user = userEvent.setup();
        mocks.mutateAsync.mockResolvedValue({ state: "REJECTED" });
        const dialog = renderDialog();

        await user.click(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.reject") }),
        );
        const form = screen.getByRole("dialog", {
            name: t("adminContentNotices.decision.rejectTitle"),
        });
        expect(
            within(form).getByText(
                t("adminContentNotices.decision.reasonHintEmailed", {
                    language: languageName("de"),
                }),
            ),
        ).toBeVisible();

        const submit = within(form).getByRole("button", {
            name: t("adminContentNotices.decision.rejectConfirm"),
        });
        await user.click(submit);
        expect(
            await within(form).findByText(t("adminContentNotices.decision.reasonRequired")),
        ).toBeVisible();
        expect(mocks.mutateAsync).not.toHaveBeenCalled();

        await user.type(
            within(form).getByLabelText(t("adminContentNotices.decision.reasonLabel")),
            "  Keine Rechtsverletzung.  ",
        );
        await user.click(submit);
        await waitFor(() =>
            expect(mocks.mutateAsync).toHaveBeenCalledWith({
                outcome: "REJECTED",
                rejectionReason: "  Keine Rechtsverletzung.  ",
                expectedVersion: 3,
            }),
        );
    });

    it("refuses a reason over the limit", async () => {
        const user = userEvent.setup();
        const dialog = renderDialog();
        await user.click(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.reject") }),
        );
        const form = screen.getByRole("dialog", {
            name: t("adminContentNotices.decision.rejectTitle"),
        });
        const field = within(form).getByLabelText(t("adminContentNotices.decision.reasonLabel"));
        await user.click(field);
        await user.paste("x".repeat(5001));
        await user.click(
            within(form).getByRole("button", {
                name: t("adminContentNotices.decision.rejectConfirm"),
            }),
        );
        expect(
            await within(form).findByText(
                t("adminContentNotices.decision.reasonTooLong", { max: number(5000) }),
            ),
        ).toBeVisible();
        expect(mocks.mutateAsync).not.toHaveBeenCalled();
    });

    it("closes the confirmation and asks to look again after a stale version", async () => {
        const user = userEvent.setup();
        const { AdminContentNoticeDecisionError } = await import(
            "../../api/useAdminContentNotices.ts"
        );
        mocks.mutateAsync.mockRejectedValue(
            new AdminContentNoticeDecisionError("changed", 409, "changed"),
        );
        const dialog = renderDialog();

        await user.click(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.approve") }),
        );
        await user.click(
            within(screen.getByRole("alertdialog")).getByRole("button", {
                name: t("adminContentNotices.decision.approveConfirmSource"),
            }),
        );

        await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
        expect(
            within(dialog).getByText(t("adminContentNotices.decision.reloaded.changedTitle")),
        ).toBeVisible();
    });

    it("keeps the confirmation open with the error when the decision is refused", async () => {
        const user = userEvent.setup();
        const { AdminContentNoticeDecisionError } = await import(
            "../../api/useAdminContentNotices.ts"
        );
        const message = t("adminContentNotices.decision.errors.forbidden");
        mocks.mutateAsync.mockRejectedValue(
            new AdminContentNoticeDecisionError(message, 403, "forbidden"),
        );
        mocks.detail.mockReturnValue({
            data: open,
            isPending: false,
            error: null,
            refetch: vi.fn(),
        });
        const view = render(
            <AdminContentNoticeDialog noticeId="ntc_1" language="en" onClose={vi.fn()} />,
        );
        const dialog = screen.getByRole("dialog");

        await user.click(
            within(dialog).getByRole("button", { name: t("adminContentNotices.decision.approve") }),
        );
        await user.click(
            within(screen.getByRole("alertdialog")).getByRole("button", {
                name: t("adminContentNotices.decision.approveConfirmSource"),
            }),
        );

        await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalled());
        // The real hook re-renders with its error; the mocked one needs a render to show it.
        mocks.decision.error = new Error(message);
        view.rerender(
            <AdminContentNoticeDialog noticeId="ntc_1" language="en" onClose={vi.fn()} />,
        );
        const confirm = screen.getByRole("alertdialog");
        expect(within(confirm).getByText(message)).toBeVisible();
        expect(
            within(dialog).queryByText(t("adminContentNotices.decision.reloaded.changedTitle")),
        ).toBeNull();
    });

    it("shows a notice found missing on reload as gone, not as the old record", async () => {
        const { AdminContentNoticeRequestError } = await import(
            "../../api/useAdminContentNotices.ts"
        );
        const missing = Object.assign(new AdminContentNoticeRequestError("missing", 404), {
            status: 404,
        });
        mocks.detail.mockReturnValue({
            data: open,
            isPending: false,
            error: missing,
            refetch: vi.fn(),
        });
        render(<AdminContentNoticeDialog noticeId="ntc_1" language="en" onClose={vi.fn()} />);
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText(t("adminContentNotices.errors.missing"))).toBeVisible();
        expect(
            within(dialog).queryByRole("button", {
                name: t("adminContentNotices.decision.approve"),
            }),
        ).toBeNull();
    });

    it("moves focus to the Decision section once the notice is decided", async () => {
        const user = userEvent.setup();
        const decided: AdminContentNotice = {
            ...open,
            state: "APPROVED",
            version: 4,
            decision: {
                outcome: "APPROVED",
                decidedAt: new Date("2026-12-16T09:15:30Z"),
                decidedBy: "usr_admin",
                removalEffect: "REMOVED",
            },
            removal: { inForce: true },
        };
        mocks.detail.mockReturnValue({
            data: open,
            isPending: false,
            error: null,
            refetch: vi.fn(),
        });
        const view = render(
            <AdminContentNoticeDialog noticeId="ntc_1" language="en" onClose={vi.fn()} />,
        );
        mocks.mutateAsync.mockImplementation(async () => {
            // The record reloads as decided before the mutation settles.
            mocks.detail.mockReturnValue({
                data: decided,
                isPending: false,
                error: null,
                refetch: vi.fn(),
            });
            view.rerender(
                <AdminContentNoticeDialog noticeId="ntc_1" language="en" onClose={vi.fn()} />,
            );
            return { state: "APPROVED" };
        });

        await user.click(
            screen.getByRole("button", { name: t("adminContentNotices.decision.approve") }),
        );
        await user.click(
            within(screen.getByRole("alertdialog")).getByRole("button", {
                name: t("adminContentNotices.decision.approveConfirmSource"),
            }),
        );

        const heading = await screen.findByRole("heading", {
            name: t("adminContentNotices.decided.title"),
        });
        await waitFor(() => expect(heading).toHaveFocus());
    });
});

describe("a decided content notice", () => {
    beforeEach(() => vi.clearAllMocks());

    it("shows an approval with who decided, the e-mail and the removal's progress", () => {
        const dialog = renderDialog({
            ...open,
            state: "APPROVED",
            version: 4,
            decision: {
                outcome: "APPROVED",
                decidedAt: new Date("2026-12-16T09:15:30Z"),
                decidedBy: "usr_admin",
                removalEffect: "REMOVED",
            },
            decisionEmail: { status: "PENDING", attempts: 0 },
            removal: {
                inForce: true,
                listingJob: {
                    action: "WITHDRAW_LISTINGS",
                    state: "RUNNING",
                    processed: 1240,
                    changed: 1200,
                    total: 3400,
                    failedAttempts: 0,
                    scheduledAt: new Date("2026-12-16T09:15:30Z"),
                },
            },
        });

        expect(
            within(dialog).queryByRole("button", {
                name: t("adminContentNotices.decision.approve"),
            }),
        ).toBeNull();
        const section = within(dialog).getByRole("region", {
            name: t("adminContentNotices.decided.title"),
        });
        expect(within(section).getByText("usr_admin")).toBeVisible();
        expect(within(section).getByText(t("adminContentNotices.receipt.pending"))).toBeVisible();
        expect(
            within(section).getByText(t("adminContentNotices.decided.inForceSource")),
        ).toBeVisible();
        expect(
            within(section).getByText(t("adminContentNotices.decided.effects.removed")),
        ).toBeVisible();
        expect(
            within(section).getByText(
                t("adminCommon.listingJob.running", {
                    action: t("adminCommon.listingJob.actions.WITHDRAW_LISTINGS"),
                    processed: number(1240),
                    total: number(3400),
                }),
            ),
        ).toBeVisible();
    });

    it("shows a rejection with its reason and a failed decision e-mail", () => {
        const dialog = renderDialog({
            ...open,
            state: "REJECTED",
            decision: {
                outcome: "REJECTED",
                decidedAt: new Date("2026-12-16T09:15:30Z"),
                decidedBy: "usr_admin",
                rejectionReason: "Keine Rechtsverletzung.",
            },
            decisionEmail: { status: "FAILED", attempts: 3 },
        });

        const section = within(dialog).getByRole("region", {
            name: t("adminContentNotices.decided.title"),
        });
        expect(within(section).getByText("Keine Rechtsverletzung.")).toHaveAttribute("lang", "de");
        expect(within(section).getByText(t("adminContentNotices.receipt.failed"))).toBeVisible();
        expect(within(section).queryByText(t("adminContentNotices.decided.removal"))).toBeNull();
    });
});
