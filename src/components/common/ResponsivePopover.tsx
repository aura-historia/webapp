import type { ComponentProps, ReactNode } from "react";

import { Drawer, DrawerContent, DrawerTrigger } from "@/components/ui/drawer.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";

/** From this width a pop-up floats beside its trigger; below it, it is a bottom sheet. */
export const POPOVER_MIN_WIDTH_QUERY = "(min-width: 768px)";

export type ResponsivePopoverMode = "popover" | "sheet";

/** A frame's props, plus the `data-theme` that keeps a portalled surface light on a dark page. */
type FrameProps<T> = Omit<T, "children"> & { readonly "data-theme"?: "light" | "dark" };

type ResponsivePopoverProps = {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    /** The control that opens it; rendered as the trigger in both modes. */
    readonly trigger: ReactNode;
    /** The content, told whether it is in the popover or the sheet (title, padding, focus). */
    readonly children: (mode: ResponsivePopoverMode) => ReactNode;
    /** Props for the popover frame (align, sideOffset, className, aria-labelledby, …). */
    readonly popoverProps?: FrameProps<ComponentProps<typeof PopoverContent>>;
    /** Props for the sheet frame (className, overlayClassName, aria-describedby, …). */
    readonly sheetProps?: FrameProps<ComponentProps<typeof DrawerContent>>;
    /** Forces a mode where the layout, not the viewport, decides (a compact results header). */
    readonly mode?: ResponsivePopoverMode;
};

/**
 * A pop-up that floats beside its trigger from 768px and becomes a bottom sheet below, as the
 * design guidelines ask of every popover, picker and info panel. Both close on Escape and a click
 * outside, and return focus to the trigger.
 */
export function ResponsivePopover({
    open,
    onOpenChange,
    trigger,
    children,
    popoverProps,
    sheetProps,
    mode,
}: ResponsivePopoverProps) {
    const desktop = useMediaQuery(POPOVER_MIN_WIDTH_QUERY);

    if ((mode ?? (desktop ? "popover" : "sheet")) === "popover") {
        return (
            <Popover open={open} onOpenChange={onOpenChange}>
                <PopoverTrigger asChild>{trigger}</PopoverTrigger>
                <PopoverContent collisionPadding={16} {...popoverProps}>
                    {children("popover")}
                </PopoverContent>
            </Popover>
        );
    }

    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerTrigger asChild>{trigger}</DrawerTrigger>
            <DrawerContent {...sheetProps}>{children("sheet")}</DrawerContent>
        </Drawer>
    );
}
