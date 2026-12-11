import { Link } from "@tanstack/react-router";
import type { AnchorHTMLAttributes } from "react";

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
