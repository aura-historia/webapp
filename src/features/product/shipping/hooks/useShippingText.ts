import { useTranslation } from "react-i18next";
import { useSubdivisionNames } from "@/features/geography/hooks/useSubdivisionNames.ts";
import type { ShippingText } from "@/features/product/shipping/lib/shippingText.ts";

/**
 * The page language's shipping wording. Region names load only when `needsRegionNames` (a
 * coverage names a region); until then a region shows its code.
 */
export function useShippingText(needsRegionNames = false): ShippingText {
    const { t, i18n } = useTranslation();
    const { formatSubdivisionName } = useSubdivisionNames(needsRegionNames);
    return { t, language: i18n.language, subdivisionName: formatSubdivisionName };
}
