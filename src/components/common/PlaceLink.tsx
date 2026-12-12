import { Link } from "@tanstack/react-router";
import type { AnchorHTMLAttributes } from "react";
import { cn } from "@/lib/utils.ts";

/**
 * A place name linked in running text (the provider page's location line, the listing page's
 * provider line): underlined ink, oxblood on hover.
 */
export const PLACE_TEXT_LINK_CLASS = cn(
    "text-ink underline decoration-line-strong underline-offset-3 transition-colors hover:text-oxblood hover:decoration-oxblood",
    "focus-ring",
);

type PlaceLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    /** The slugs after `/providers/in/`, from the country down to the place. */
    readonly segments: readonly string[];
};

/**
 * A link to a place page of the provider directory, `/{lng}/providers/in/{country}/{region}/…`. Only
 * an exact match counts as active, so a link to an ancestor place (in the breadcrumb) is not
 * marked as the current page; the router would otherwise set `aria-current="page"` on it.
 */
export function PlaceLink({ segments, ...props }: PlaceLinkProps) {
    return (
        <Link
            to="/$lng/providers/in/$"
            from="/$lng"
            params={(current) => ({ ...current, _splat: segments.join("/") })}
            activeOptions={{ exact: true }}
            {...props}
        />
    );
}
