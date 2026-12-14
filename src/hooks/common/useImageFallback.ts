import { type RefCallback, useCallback, useState } from "react";

export type ImageFallback = {
    /** Whether the image at `src` failed to load, so the caller shows its fallback instead. */
    readonly failed: boolean;
    /** Put on the `<img>`: a failure after hydration. */
    readonly onError: () => void;
    /**
     * Put on the `<img>`: catches a load that failed before React attached `onError`. A
     * server-rendered image starts loading while the HTML is parsed; if it errors before
     * hydration, the `error` event is gone and the browser's broken-image icon stays (#1497).
     */
    readonly imageRef: RefCallback<HTMLImageElement>;
};

/**
 * Tracks whether an external image failed to load, so a component can swap in its own fallback
 * instead of the browser's broken-image icon, including for failures before hydration.
 */
export function useImageFallback(src: string | undefined): ImageFallback {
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
    return { failed: src !== undefined && failedSrc === src, onError, imageRef };
}
