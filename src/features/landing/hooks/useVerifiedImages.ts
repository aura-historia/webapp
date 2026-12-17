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

/** An image that has not loaded by then counts as refused, so one slow host cannot hold the wall. */
export const IMAGE_CHECK_TIMEOUT_MS = 5000;
/** Results that arrive within this window are reported together, in one update. */
export const IMAGE_CHECK_BATCH_MS = 100;

type ActiveCheck = { readonly abort: () => void };

/**
 * Loads each URL once, as the browser would for the card itself (the provider's server, the
 * page's referrer policy), and reports whether it is fit for the wall: loaded, at least
 * `MIN_WALL_IMAGE_SIDE` on its short side, and a croppable ratio. An image a provider refuses
 * fails to load and is rejected; nothing works around it. The card then shows the same URL from
 * the browser cache.
 *
 * URLs are checked in the order given, at most `concurrency` at a time and at low fetch priority,
 * so the page's own requests go first. An image that takes longer than `IMAGE_CHECK_TIMEOUT_MS`
 * is rejected; loads still running when the component unmounts are cancelled.
 */
export function useVerifiedImages(
    urls: readonly string[],
    concurrency = 4,
): ReadonlyMap<string, ImageCheck> {
    const [checks, setChecks] = useState<ReadonlyMap<string, ImageCheck>>(() => new Map());
    // Every URL is checked once per mount, however often the list is passed again.
    const queued = useRef(new Set<string>());
    const waiting = useRef<string[]>([]);
    const active = useRef(new Map<string, ActiveCheck>());
    const results = useRef(new Map<string, ImageCheck>());
    const batch = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const alive = useRef(false);
    const limit = useRef(concurrency);
    limit.current = concurrency;

    // One stable set of steps that only touches refs, so the effects below can share it.
    const [runner] = useState(() => {
        const flush = () => {
            clearTimeout(batch.current);
            batch.current = undefined;
            if (results.current.size === 0) return;
            const arrived = results.current;
            results.current = new Map();
            setChecks((current) => {
                const next = new Map(current);
                for (const [url, check] of arrived) if (!next.has(url)) next.set(url, check);
                return next;
            });
        };
        const record = (url: string, check: ImageCheck) => {
            results.current.set(url, check);
            batch.current ??= setTimeout(flush, IMAGE_CHECK_BATCH_MS);
        };
        const start = (url: string) => {
            const image = new Image();
            image.decoding = "async";
            (image as HTMLImageElement & { fetchPriority?: string }).fetchPriority = "low";
            const release = () => {
                clearTimeout(timeout);
                image.onload = null;
                image.onerror = null;
            };
            const finish = (check: ImageCheck) => {
                if (!active.current.delete(url)) return;
                release();
                record(url, check);
                pump();
            };
            const timeout = setTimeout(() => finish("rejected"), IMAGE_CHECK_TIMEOUT_MS);
            image.onload = () =>
                finish(fitsWallCard(image.naturalWidth, image.naturalHeight) ? "ok" : "rejected");
            image.onerror = () => finish("rejected");
            active.current.set(url, {
                abort: () => {
                    release();
                    // Stops the download.
                    image.src = "";
                },
            });
            image.src = url;
        };
        const pump = () => {
            while (alive.current && active.current.size < limit.current) {
                const url = waiting.current.shift();
                if (url === undefined) return;
                start(url);
            }
        };
        const stop = () => {
            // Unfinished checks go back to the front of the queue, should the component mount again.
            const unfinished = [...active.current.keys()];
            for (const check of active.current.values()) check.abort();
            active.current.clear();
            waiting.current.unshift(...unfinished);
            flush();
        };
        return { pump, stop };
    });

    useEffect(() => {
        alive.current = true;
        runner.pump();
        return () => {
            alive.current = false;
            runner.stop();
        };
    }, [runner]);

    useEffect(() => {
        for (const url of urls) {
            if (queued.current.has(url)) continue;
            queued.current.add(url);
            waiting.current.push(url);
        }
        runner.pump();
    }, [urls, runner]);

    return checks;
}
