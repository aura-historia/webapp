import type { ImgHTMLAttributes } from "react";
import { useImageFallback } from "@/hooks/common/useImageFallback.ts";
import { cn } from "@/lib/utils.ts";

type ProviderLogoProps = Pick<ImgHTMLAttributes<HTMLImageElement>, "loading"> & {
    /** The provider's image address, or `undefined` when it has none. */
    readonly src: string | undefined;
    /** The provider's name; its first letter stands in when there is no image or it fails. */
    readonly name: string;
    /** Type size and colour of the initial; the tile around it belongs to the caller. */
    readonly initialClassName?: string;
};

/** First letter of the name, shown on the image ground when the provider has no image. */
function initialOf(name: string): string {
    return Array.from(name.trim())[0]?.toUpperCase() ?? "";
}

/**
 * A provider's image, filling the caller's tile, or its serif initial when it has none or the image
 * does not load, so a dead address never leaves the browser's broken-image icon (#1522).
 *
 * The image lives on the provider's own host and is requested with the site's default referrer
 * policy. A host that blocks hotlinking answers with an error page, and the initial shows instead.
 * Never set `no-referrer` here: it gets past that protection, which copyright treats as
 * circumvention (#1427, `docs/web-platform-guidelines.md`).
 */
export function ProviderLogo({ src, name, initialClassName, loading = "lazy" }: ProviderLogoProps) {
    const { failed, onError, imageRef } = useImageFallback(src);

    if (!src || failed) {
        return (
            <span
                aria-hidden="true"
                data-testid="provider-logo-initial"
                className={cn("text-box-cap font-serif text-ink-muted", initialClassName)}
            >
                {initialOf(name)}
            </span>
        );
    }

    return (
        <img
            ref={imageRef}
            src={src}
            alt=""
            loading={loading}
            decoding="async"
            onError={onError}
            className="size-full object-contain"
        />
    );
}
