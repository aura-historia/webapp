import { Link } from "@tanstack/react-router";
import { Store } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { SHOP_PAGE_CLASS } from "@/features/shop/profile/lib/shopStyles.ts";
import { buttonVariants } from "@/components/ui/button.tsx";
import { StatePanel } from "@/components/common/StatePanel.tsx";

/** Shown for a provider slug that does not resolve: unknown, or no longer listed. */
export function ShopNotFound() {
    const { t } = useTranslation();

    return (
        <div className={SHOP_PAGE_CLASS}>
            <StatePanel
                icon={Store}
                title={<Trans i18nKey="shop.notFound.headline" components={HEADLINE_COMPONENTS} />}
                description={t("shop.notFound.description")}
            >
                <Link
                    to="/$lng/search/shops"
                    params={true}
                    from="/$lng"
                    search={{ q: "" }}
                    className={buttonVariants({ variant: "primary" })}
                >
                    {t("shop.notFound.cta")}
                </Link>
            </StatePanel>
        </div>
    );
}
