import {
    type ImgHTMLAttributes,
    type ReactNode,
    type RefCallback,
    useCallback,
    useState,
} from "react";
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

/** Handlers every `<img>` rendered from {@link useListingImage} must carry. */
type ListingImageHandlers = {
    readonly onError: () => void;
    /**
     * Catches a load that failed before React attached `onError`. A server-rendered image starts
     * loading while the HTML is parsed; if it errors before hydration, the `error` event is gone
     * and the browser's broken-image icon stays (#1497).
     */
    readonly imageRef: RefCallback<HTMLImageElement>;
};

/**
 * The sensitive-content gate for one listing image. Every listing photo goes through it, so the
 * consent rule lives in one place: a restricted image is never given a URL to load.
 */
export function useListingImage(
    image: ProductImage | undefined,
    showSensitiveContent: boolean,
): ListingImageState & ListingImageHandlers {
    const src = image?.url?.href;
    // Keyed by URL so a reused component does not carry one image's failure over to the next.
    const [failedSrc, setFailedSrc] = useState<string>();
    const onError = useCallback(() => setFailedSrc(src), [src]);
    const imageRef = useCallback(
        (img: HTMLImageElement | null) => {
            // A finished load with no pixels is a broken image (an error page served as the URL).
            if (img?.complete && img.naturalWidth === 0) setFailedSrc(src);
        },
        [src],
    );
    const handlers = { onError, imageRef };
    if (image && isRestrictedImage(image, showSensitiveContent)) {
        return { status: "restricted", ...handlers };
    }
    if (!src) return { status: "missing", ...handlers };
    if (failedSrc === src) return { status: "failed", ...handlers };
    return { status: "ready", src, ...handlers };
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
            ref={state.imageRef}
            onError={state.onError}
            className={cn("size-full object-cover", className)}
        />
    );
}
