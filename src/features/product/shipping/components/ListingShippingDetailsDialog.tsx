import { useTranslation } from "react-i18next";
import { POPOVER_MIN_WIDTH_QUERY } from "@/components/common/ResponsivePopover.tsx";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog.tsx";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer.tsx";
import type {
    ListingShippingDetail,
    PersonalizedShippingDetail,
} from "@/data/internal/shipping/ListingShipping.ts";
import { ListingShippingSection } from "@/features/product/shipping/components/ListingShippingSection.tsx";
import type { ShippingViewer } from "@/features/product/shipping/hooks/useShippingViewer.ts";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";

const TITLE_CLASS = "text-left font-serif text-title-md font-normal";

/**
 * The listing's delivery and collection details, opened from "Details" under the price (boards
 * "Listing · Delivery & collection — desktop" and "— mobile"): a dialog from 768px, a bottom
 * sheet below, both the house popups with their own close. The page shows only the summary rows.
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
    const props = { shipping, personal, viewer };

    if (desktop) {
        return (
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent
                    aria-describedby={undefined}
                    className="max-h-[calc(100dvh-4rem)] overflow-y-auto p-7 sm:max-w-[960px] sm:p-8"
                >
                    <ListingShippingSection
                        {...props}
                        title={<DialogTitle className={TITLE_CLASS}>{title}</DialogTitle>}
                        headerClassName="pr-10"
                    />
                </DialogContent>
            </Dialog>
        );
    }

    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerContent
                aria-describedby={undefined}
                className="max-h-[92dvh] rounded-t-[20px] border-0 bg-surface-raised shadow-menu"
            >
                <div className="overflow-y-auto px-5 pt-3 pb-6">
                    <ListingShippingSection
                        {...props}
                        title={<DrawerTitle className={TITLE_CLASS}>{title}</DrawerTitle>}
                    />
                </div>
            </DrawerContent>
        </Drawer>
    );
}
