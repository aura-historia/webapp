import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { POPOVER_MIN_WIDTH_QUERY } from "@/components/common/ResponsivePopover.tsx";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog.tsx";
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from "@/components/ui/drawer.tsx";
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
                // The drawer's own bottom-sheet classes win over unprefixed ones.
                className="bg-surface-raised shadow-menu data-[vaul-drawer-direction=bottom]:max-h-[92dvh] data-[vaul-drawer-direction=bottom]:rounded-t-[20px] data-[vaul-drawer-direction=bottom]:border-0"
            >
                <div className="overflow-y-auto px-5 pt-3 pb-6">
                    <ListingShippingSection
                        {...props}
                        title={
                            <div className="flex items-center justify-between gap-2">
                                <DrawerTitle className={TITLE_CLASS}>{title}</DrawerTitle>
                                <DrawerClose
                                    aria-label={t("common.close")}
                                    className="-mr-2.5 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-surface-sunken focus-ring"
                                >
                                    <X
                                        aria-hidden="true"
                                        strokeWidth={1.8}
                                        className="size-[18px]"
                                    />
                                </DrawerClose>
                            </div>
                        }
                    />
                </div>
            </DrawerContent>
        </Drawer>
    );
}
