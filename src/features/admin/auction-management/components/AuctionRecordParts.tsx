import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AdminAuctionRequestError } from "../api/useAdminAuctions.ts";
import { buttonVariants } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";

/** Cancel (back to the directory) and the submit button, under a hairline. */
export function AuctionFormActions({
    language,
    pending,
    label,
    pendingLabel,
}: {
    readonly language: string;
    readonly pending: boolean;
    readonly label: string;
    readonly pendingLabel: string;
}) {
    const { t } = useTranslation();
    return (
        <div className="flex flex-wrap justify-end gap-2.5 border-t border-line pt-5 [&>*]:flex-1 sm:[&>*]:flex-none">
            <Link
                to="/$lng/admin/auctions"
                params={{ lng: language }}
                className={buttonVariants({ variant: "secondary" })}
            >
                {t("adminCommon.cancel")}
            </Link>
            <button
                type="submit"
                disabled={pending}
                aria-busy={pending}
                className={buttonVariants({ variant: "primary" })}
            >
                {pending && <Spinner className="size-[15px]" />}
                {pending ? pendingLabel : label}
            </button>
        </div>
    );
}

/** A request failure in place, with fixed status-based copy (never the response body). */
export function AuctionRequestAlert({ error }: { readonly error: Error }) {
    const { t } = useTranslation();
    return (
        <InlineAlert>
            {error instanceof AdminAuctionRequestError
                ? error.message
                : t("adminAuctions.errors.requestFailed")}
        </InlineAlert>
    );
}
