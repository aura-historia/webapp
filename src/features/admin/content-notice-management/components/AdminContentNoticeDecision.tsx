import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { z } from "zod";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog.tsx";
import { Field, Textarea } from "@/components/ui/field.tsx";
import {
    type AdminContentNotice,
    CONTENT_NOTICE_REJECTION_REASON_MAX_LENGTH,
    rejectionReasonLength,
} from "@/data/internal/content-notice/AdminContentNotice.ts";
import { AdminConfirmDialog } from "@/features/admin/common/components/AdminConfirmDialog.tsx";
import {
    ADMIN_DIALOG_CONTENT_CLASS,
    ADMIN_INSET_CLASS,
    ADMIN_SECTION_TITLE_CLASS,
} from "@/features/admin/common/lib/adminStyles.ts";
import { useLanguageNames } from "@/features/admin/product-listing-management/components/AdminProductListingPresentation.tsx";
import { cn, formatNumber } from "@/lib/utils.ts";
import {
    AdminContentNoticeDecisionError,
    type AdminContentNoticeDecisionErrorReason,
    useDecideAdminContentNotice,
} from "../api/useAdminContentNotices.ts";

type Translate = ReturnType<typeof useTranslation>["t"];

/** The approval's effect on the target, as the confirmation states it. */
function approvalEffect(notice: AdminContentNotice, t: Translate): string {
    if (notice.target.type === "PRODUCT_LISTING") {
        return t("adminContentNotices.decision.approveEffectListing");
    }
    const source = notice.current.listingSource;
    return t("adminContentNotices.decision.approveEffectSource", {
        provider: source.exists ? source.name : notice.snapshot.listingSourceName,
    });
}

/** Whether the notifier hears of the decision: only with an e-mail address. */
function EmailNote({ children }: { readonly children: ReactNode }) {
    return (
        <p className="flex gap-2">
            <Mail
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-ink-muted"
                strokeWidth={1.7}
            />
            <span>{children}</span>
        </p>
    );
}

/**
 * The decision bar of an open notice (board "Admin · Content notices — decide"): Reject (outline)
 * and Approve (oxblood), each confirmed with the version the admin read. A conflict or an unknown
 * outcome closes the confirmation and reports through `onReconciled`; the notice is reloaded.
 */
export function AdminContentNoticeDecisionBar({
    notice,
    onReconciled,
    decidedFocus,
}: {
    readonly notice: AdminContentNotice;
    readonly onReconciled: (reason: AdminContentNoticeDecisionErrorReason | undefined) => void;
    /** Where focus goes once the notice is decided and this bar is gone: the Decision section. */
    readonly decidedFocus: () => HTMLElement | null | undefined;
}) {
    const { t } = useTranslation();
    const decide = useDecideAdminContentNotice(notice.id);
    const [open, setOpen] = useState<"approve" | "reject">();
    const [expectedVersion, setExpectedVersion] = useState(notice.version);
    const approveButton = useRef<HTMLButtonElement>(null);
    const rejectButton = useRef<HTMLButtonElement>(null);
    const hasEmail = Boolean(notice.submitter.email);

    const start = (action: "approve" | "reject") => {
        decide.reset();
        onReconciled(undefined);
        setExpectedVersion(notice.version);
        setOpen(action);
    };

    /** Settles a decision: a toast on success, the reload note after a conflict. */
    const run = async (input: Parameters<typeof decide.mutateAsync>[0]) => {
        try {
            const decided = await decide.mutateAsync(input);
            setOpen(undefined);
            toast.success(
                t(
                    decided.state === "APPROVED"
                        ? "adminContentNotices.decision.approvedToast"
                        : "adminContentNotices.decision.rejectedToast",
                ),
            );
        } catch (error) {
            if (error instanceof AdminContentNoticeDecisionError && error.requiresReconciliation) {
                setOpen(undefined);
                onReconciled(error.reason);
            }
            // Other failures stay in the open confirmation, where the admin can try again.
        }
    };

    return (
        <div
            className={cn(
                ADMIN_INSET_CLASS,
                "flex flex-wrap items-center justify-between gap-3 px-[18px] py-4",
            )}
        >
            <p className="max-w-[320px] text-body-sm text-ink-secondary">
                {t("adminContentNotices.decision.prompt")}
            </p>
            <div className="flex flex-wrap gap-2.5">
                <Button
                    ref={rejectButton}
                    variant="secondary"
                    disabled={decide.isPending}
                    onClick={() => start("reject")}
                >
                    {t("adminContentNotices.decision.reject")}
                </Button>
                <Button
                    ref={approveButton}
                    variant="danger"
                    disabled={decide.isPending}
                    onClick={() => start("approve")}
                >
                    {t("adminContentNotices.decision.approve")}
                </Button>
            </div>
            <AdminConfirmDialog
                open={open === "approve"}
                onOpenChange={(next) => {
                    if (!next) setOpen(undefined);
                }}
                title={t("adminContentNotices.decision.approveTitle")}
                version={expectedVersion}
                confirmLabel={t(
                    notice.target.type === "PRODUCT_LISTING"
                        ? "adminContentNotices.decision.approveConfirmListing"
                        : "adminContentNotices.decision.approveConfirmSource",
                )}
                pending={decide.isPending}
                error={decide.error?.message}
                onConfirm={() => void run({ outcome: "APPROVED", expectedVersion })}
                returnFocusRef={approveButton}
                fallbackFocus={decidedFocus}
            >
                <p className="text-ink">{approvalEffect(notice, t)}</p>
                <EmailNote>
                    {t(
                        hasEmail
                            ? "adminContentNotices.decision.emailed"
                            : "adminContentNotices.decision.notEmailed",
                    )}
                </EmailNote>
            </AdminConfirmDialog>
            <RejectDialog
                notice={notice}
                open={open === "reject"}
                expectedVersion={expectedVersion}
                pending={decide.isPending}
                error={decide.error?.message}
                onOpenChange={(next) => {
                    if (!next && !decide.isPending) setOpen(undefined);
                }}
                onSubmit={(rejectionReason) =>
                    run({ outcome: "REJECTED", rejectionReason, expectedVersion })
                }
                returnFocusRef={rejectButton}
                fallbackFocus={decidedFocus}
            />
        </div>
    );
}

function rejectSchema(t: Translate, max: string) {
    return z.object({
        reason: z
            .string()
            .refine((value) => rejectionReasonLength(value) > 0, {
                message: t("adminContentNotices.decision.reasonRequired"),
            })
            .refine(
                (value) =>
                    rejectionReasonLength(value) <= CONTENT_NOTICE_REJECTION_REASON_MAX_LENGTH,
                {
                    message: t("adminContentNotices.decision.reasonTooLong", { max }),
                },
            ),
    });
}

type RejectValues = { readonly reason: string };

/**
 * Reject with a reason (board "Admin · Content notices — decide"): the reason is required, sent
 * to the notifier word for word in their language, and counted as the API counts it. It stays in
 * this form: never in logs, analytics or the URL.
 */
function RejectDialog({
    notice,
    open,
    expectedVersion,
    pending,
    error,
    onOpenChange,
    onSubmit,
    returnFocusRef,
    fallbackFocus,
}: {
    readonly notice: AdminContentNotice;
    readonly open: boolean;
    readonly expectedVersion: number;
    readonly pending: boolean;
    readonly error?: string;
    readonly onOpenChange: (open: boolean) => void;
    readonly onSubmit: (reason: string) => Promise<void>;
    readonly returnFocusRef: RefObject<HTMLButtonElement | null>;
    readonly fallbackFocus: () => HTMLElement | null | undefined;
}) {
    const { t, i18n } = useTranslation();
    const languageName = useLanguageNames();
    const max = formatNumber(CONTENT_NOTICE_REJECTION_REASON_MAX_LENGTH, i18n.language);
    const form = useForm<RejectValues>({
        resolver: zodResolver(rejectSchema(t, max)),
        defaultValues: { reason: "" },
    });
    const reason = useWatch({ control: form.control, name: "reason" });
    const length = rejectionReasonLength(reason ?? "");
    const language = languageName(notice.submitter.language);
    const hasEmail = Boolean(notice.submitter.email);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className={cn(ADMIN_DIALOG_CONTENT_CLASS, "gap-5 p-6 sm:max-w-[520px] sm:p-7")}
                closeLabel={t("adminCommon.cancel")}
                // A stray click outside must not throw away a typed reason; Escape and Cancel still close.
                onInteractOutside={(event) => {
                    if (reason?.trim()) event.preventDefault();
                }}
                onCloseAutoFocus={(event) => {
                    // A closed form forgets the reason, however it closed: it is personal data.
                    form.reset({ reason: "" });
                    const trigger = returnFocusRef.current;
                    const target = trigger?.isConnected ? trigger : fallbackFocus();
                    if (!target?.isConnected) return;
                    event.preventDefault();
                    target.focus();
                }}
            >
                <form
                    noValidate
                    className="flex flex-col gap-5"
                    onSubmit={form.handleSubmit(({ reason: value }) => onSubmit(value))}
                >
                    <div className="flex flex-col gap-2">
                        <DialogTitle className={ADMIN_SECTION_TITLE_CLASS}>
                            {t("adminContentNotices.decision.rejectTitle")}
                        </DialogTitle>
                        <DialogDescription className="text-body-sm text-ink-secondary">
                            {t("adminContentNotices.decision.rejectEffect")}
                        </DialogDescription>
                    </div>
                    <Field
                        label={t("adminContentNotices.decision.reasonLabel")}
                        hint={
                            <span className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                                <span>
                                    {t(
                                        hasEmail
                                            ? "adminContentNotices.decision.reasonHintEmailed"
                                            : "adminContentNotices.decision.reasonHint",
                                        { language },
                                    )}
                                </span>
                                <span className="tabular-nums">
                                    {t("adminContentNotices.decision.reasonCount", {
                                        value: formatNumber(length, i18n.language),
                                        max,
                                    })}
                                </span>
                            </span>
                        }
                        error={form.formState.errors.reason?.message}
                        required
                    >
                        <Textarea
                            rows={6}
                            lang={notice.submitter.language}
                            autoComplete="off"
                            {...form.register("reason")}
                        />
                    </Field>
                    <div className="text-body-sm text-ink-secondary">
                        <EmailNote>
                            {t(
                                hasEmail
                                    ? "adminContentNotices.decision.emailedWithReason"
                                    : "adminContentNotices.decision.notEmailed",
                            )}
                        </EmailNote>
                    </div>
                    <p className="font-mono text-meta text-ink-muted">
                        {t("adminCommon.confirm.version", { version: expectedVersion })}
                    </p>
                    {error && (
                        <p role="alert" className="text-meta text-oxblood">
                            {error}
                        </p>
                    )}
                    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            disabled={pending}
                            onClick={() => onOpenChange(false)}
                            className={buttonVariants({ variant: "secondary" })}
                        >
                            {t("adminCommon.cancel")}
                        </button>
                        <Button type="submit" variant="primary" pending={pending}>
                            {t("adminContentNotices.decision.rejectConfirm")}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
