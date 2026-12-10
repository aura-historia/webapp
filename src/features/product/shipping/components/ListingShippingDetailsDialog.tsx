import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { POPOVER_MIN_WIDTH_QUERY } from "@/components/common/ResponsivePopover.tsx";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog.tsx";
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from "@/components/ui/drawer.tsx";
import type {
    ListingShippingDetail,
    PersonalizedShippingDetail,
} from "@/data/internal/shipping/ListingShipping.ts";
import { ListingShippingSection } from "@/features/product/shipping/components/ListingShippingSection.tsx";
import type { ShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";

const CLOSE_CLASS =
    "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted transition-colors hover:text-ink focus-ring";

/**
 * The listing's delivery and collection details, opened from "Details" under the price (boards
 * "Listing · Delivery & collection — desktop" and "— mobile"): a dialog from 768px, a bottom
 * sheet below. The page itself shows only the summary rows.
 */
export function ListingShippingDetailsDialog({
    open,
    onOpenChange,
    shipping,
    personal,
    viewer,
}: {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly shipping?: ListingShippingDetail;
    readonly personal?: PersonalizedShippingDetail;
    readonly viewer: ShippingViewer;
}) {
    const { t } = useTranslation();
    const desktop = useMediaQuery(POPOVER_MIN_WIDTH_QUERY);
    const title = t("product.shipping.section.title");
    const closeIcon = (
        <>
            <X aria-hidden="true" className="size-4" strokeWidth={1.8} />
            <span className="sr-only">{t("common.close")}</span>
        </>
    );
    const section = (
        <ListingShippingSection shipping={shipping} personal={personal} viewer={viewer} />
    );

    if (desktop) {
        return (
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent
                    showCloseButton={false}
                    aria-describedby={undefined}
                    className="flex max-h-[calc(100dvh-4rem)] w-[min(960px,calc(100%-3rem))] max-w-none flex-col gap-3 overflow-y-auto bg-transparent p-0 shadow-none sm:max-w-none"
                >
                    <DialogTitle className="sr-only">{title}</DialogTitle>
                    <div className="flex justify-end">
                        <DialogClose className={`${CLOSE_CLASS} bg-surface-raised shadow-ring`}>
                            {closeIcon}
                        </DialogClose>
                    </div>
                    {section}
                </DialogContent>
            </Dialog>
        );
    }

    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerContent
                aria-describedby={undefined}
                className="max-h-[92dvh] rounded-t-[20px] border-0 bg-surface"
            >
                <DrawerTitle className="sr-only">{title}</DrawerTitle>
                <DrawerClose className={`${CLOSE_CLASS} absolute top-1 right-2`}>
                    {closeIcon}
                </DrawerClose>
                <div className="mt-4 overflow-y-auto px-3 pb-6">{section}</div>
            </DrawerContent>
        </Drawer>
    );
}
