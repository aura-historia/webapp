import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PRIMARY_BUTTON_CLASS } from "@/features/content-notice/lib/contentNoticeStyles.ts";
import type { ContentNoticeTarget } from "@/features/content-notice/lib/contentNoticeTarget.ts";
import { cn } from "@/lib/utils.ts";
import { BACK_LINK_CLASS } from "@/components/common/PageHeader.tsx";

/** "Back to the listing / provider": a quiet link above the header, or the confirmation's main action. */
export function ContentNoticeBackLink({
    target,
    variant,
}: {
    readonly target: ContentNoticeTarget;
    readonly variant: "link" | "button";
}) {
    const { t } = useTranslation();
    const className =
        variant === "button" ? PRIMARY_BUTTON_CLASS : cn(BACK_LINK_CLASS, "-mt-3 mb-2");
    const content = (
        <>
            <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.8} />
            {t(
                target.kind === "listing"
                    ? "contentNotice.backToListing"
                    : "contentNotice.backToProvider",
            )}
        </>
    );

    return target.kind === "listing" ? (
        <Link
            to="/$lng/products/$productListingTitleSlugId"
            from="/$lng"
            params={(current) => ({
                ...current,
                productListingTitleSlugId: target.productListingTitleSlugId,
            })}
            className={className}
        >
            {content}
        </Link>
    ) : (
        <Link
            to="/$lng/providers/$shopSlugId"
            from="/$lng"
            params={(current) => ({ ...current, shopSlugId: target.providerSlugId })}
            className={className}
        >
            {content}
        </Link>
    );
}
