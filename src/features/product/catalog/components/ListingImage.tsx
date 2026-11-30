import { type ImgHTMLAttributes, type ReactNode, useState } from "react";
import { isRestrictedImage, type ProductImage } from "@/data/internal/product/ProductImageData.ts";
import { cn } from "@/lib/utils.ts";

/**
 * Why a listing image is not shown: `restricted` withholds sensitive or unassessed content (the
 * viewer has not opted in, or the API sent no URL); `missing` has no image; `failed` did not load.
 */
export type ListingImageFallback = "restricted" | "missing" | "failed";

type ListingImageState =
    | { readonly status: ListingImageFallback; readonly src?: undefined }
    | { readonly status: "ready"; readonly src: string };

/**
 * The sensitive-content gate for one listing image. Every listing photo goes through it, so the
 * consent rule lives in one place: a restricted image is never given a URL to load.
 */
export function useListingImage(
    image: ProductImage | undefined,
    showSensitiveContent: boolean,
): ListingImageState & { readonly onError: () => void } {
    const [failed, setFailed] = useState(false);
    const onError = () => setFailed(true);
    if (image && isRestrictedImage(image, showSensitiveContent)) {
        return { status: "restricted", onError };
    }
    const src = image?.url?.href;
    if (!src) return { status: "missing", onError };
    if (failed) return { status: "failed", onError };
    return { status: "ready", src, onError };
}

type ListingImageProps = Pick<
    ImgHTMLAttributes<HTMLImageElement>,
    "loading" | "decoding" | "fetchPriority" | "referrerPolicy"
> & {
    readonly image: ProductImage | undefined;
    readonly showSensitiveContent: boolean;
    /** Empty when the image is decorative next to the listing's title. */
    readonly alt: string;
    readonly className?: string;
    /** What to show instead of the photo, by reason. */
    readonly renderFallback: (reason: ListingImageFallback) => ReactNode;
};

/** A listing photo behind the sensitive-content gate, cropped to fill its frame. */
export function ListingImage({
    image,
    showSensitiveContent,
    alt,
    className,
    renderFallback,
    loading = "lazy",
    decoding = "async",
    ...imgProps
}: ListingImageProps) {
    const state = useListingImage(image, showSensitiveContent);
    if (state.status !== "ready") return renderFallback(state.status);
    return (
        <img
            src={state.src}
            alt={alt}
            loading={loading}
            decoding={decoding}
            {...imgProps}
            onError={state.onError}
            className={cn("size-full object-cover", className)}
        />
    );
}
