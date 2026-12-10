import { Link } from "@tanstack/react-router";
import type { AnchorHTMLAttributes } from "react";

type PlaceLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    /** The slugs after `/providers/`, from the country down to the place. */
    readonly segments: readonly string[];
};

/** A link to a place page of the provider directory, `/{lng}/providers/{country}/{region}/…`. */
export function PlaceLink({ segments, ...props }: PlaceLinkProps) {
    return (
        <Link
            to="/$lng/providers/$"
            from="/$lng"
            params={(current) => ({ ...current, _splat: segments.join("/") })}
            {...props}
        />
    );
}
