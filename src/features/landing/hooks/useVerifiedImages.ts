import { useEffect, useRef, useState } from "react";

/** The shortest side an image needs to fill a wall card sharply on a high-density screen. */
export const MIN_WALL_IMAGE_SIDE = 400;
/** Width-to-height ratios outside this range crop badly into a 4 : 5 card. */
const MIN_RATIO = 0.55;
const MAX_RATIO = 1.9;

export type ImageCheck = "ok" | "rejected";

/** Whether a loaded image is large enough and shaped to fill a wall card. */
export function fitsWallCard(width: number, height: number): boolean {
    if (Math.min(width, height) < MIN_WALL_IMAGE_SIDE) return false;
    const ratio = width / height;
    return ratio >= MIN_RATIO && ratio <= MAX_RATIO;
}

/**
 * Loads each URL once, as the browser would for the card itself (the provider's server, the
 * page's referrer policy), and reports whether it is fit for the wall: loaded, at least
 * `MIN_WALL_IMAGE_SIDE` on its short side, and a croppable ratio. An image a provider refuses
 * fails to load and is rejected; nothing works around it. The card then shows the same URL from
 * the browser cache.
 */
export function useVerifiedImages(urls: readonly string[]): ReadonlyMap<string, ImageCheck> {
    const [checks, setChecks] = useState<ReadonlyMap<string, ImageCheck>>(() => new Map());
    // Every URL is loaded once per mount, however often the list is passed again.
    const started = useRef(new Set<string>());
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    useEffect(() => {
        const record = (url: string, check: ImageCheck) => {
            if (!mounted.current) return;
            setChecks((current) => {
                if (current.has(url)) return current;
                const next = new Map(current);
                next.set(url, check);
                return next;
            });
        };
        for (const url of urls) {
            if (started.current.has(url)) continue;
            started.current.add(url);
            const image = new Image();
            image.decoding = "async";
            image.onload = () =>
                record(
                    url,
                    fitsWallCard(image.naturalWidth, image.naturalHeight) ? "ok" : "rejected",
                );
            image.onerror = () => record(url, "rejected");
            image.src = url;
        }
    }, [urls]);

    return checks;
}
