import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    fitsWallCard,
    IMAGE_CHECK_BATCH_MS,
    IMAGE_CHECK_TIMEOUT_MS,
    type ImageGroup,
    useVerifiedImages,
} from "../useVerifiedImages.ts";

/** Stands in for the browser's image loading: each test decides what every URL answers. */
class FakeImage {
    static created: FakeImage[] = [];
    decoding = "auto";
    fetchPriority = "auto";
    naturalWidth = 0;
    naturalHeight = 0;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    src = "";

    constructor() {
        FakeImage.created.push(this);
    }

    load(width: number, height: number) {
        this.naturalWidth = width;
        this.naturalHeight = height;
        this.onload?.();
    }

    fail() {
        this.onerror?.();
    }
}

/** One group whose every candidate is wanted. */
function all(urls: readonly string[]): ImageGroup[] {
    return [{ urls, wanted: urls.length }];
}

function image(url: string): FakeImage {
    const found = FakeImage.created.findLast((candidate) => candidate.src === url);
    if (!found) throw new Error(`No image loaded for ${url}`);
    return found;
}

describe("fitsWallCard", () => {
    it("takes images at least 400px on their short side with a croppable ratio", () => {
        expect(fitsWallCard(800, 1000)).toBe(true);
        expect(fitsWallCard(400, 400)).toBe(true);
        expect(fitsWallCard(399, 800)).toBe(false);
        expect(fitsWallCard(2000, 500)).toBe(false);
        expect(fitsWallCard(400, 1000)).toBe(false);
    });
});

describe("useVerifiedImages", () => {
    beforeEach(() => {
        FakeImage.created = [];
        vi.stubGlobal("Image", FakeImage);
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    /** Lets the batch of results that arrived so far reach the component. */
    function report() {
        act(() => vi.advanceTimersByTime(IMAGE_CHECK_BATCH_MS));
    }

    function urls(count: number) {
        return Array.from({ length: count }, (_, index) => `https://a.example/${index}.jpg`);
    }

    it("reports each image once it has loaded or failed", () => {
        const urls = [
            "https://a.example/1.jpg",
            "https://a.example/2.jpg",
            "https://a.example/3.jpg",
        ];
        const { result } = renderHook(() => useVerifiedImages(all(urls)));

        expect(result.current.size).toBe(0);
        act(() => image(urls[0]).load(800, 1000));
        act(() => image(urls[1]).load(120, 120));
        act(() => image(urls[2]).fail());
        // One update for the three results.
        expect(result.current.size).toBe(0);
        report();

        expect(result.current.get(urls[0])).toBe("ok");
        expect(result.current.get(urls[1])).toBe("rejected");
        expect(result.current.get(urls[2])).toBe("rejected");
    });

    it("loads every URL only once, however often the list is passed again", () => {
        const first = ["https://a.example/1.jpg"];
        const { rerender } = renderHook(({ urls }) => useVerifiedImages(all(urls)), {
            initialProps: { urls: first },
        });

        rerender({ urls: [...first] });
        rerender({ urls: [...first, "https://a.example/2.jpg"] });

        expect(FakeImage.created.map((created) => created.src)).toEqual([
            "https://a.example/1.jpg",
            "https://a.example/2.jpg",
        ]);
    });

    it("checks at most the given number of images at a time, at low priority, in order", () => {
        const list = urls(6);
        renderHook(() => useVerifiedImages(all(list), 2));

        expect(FakeImage.created.map((created) => created.src)).toEqual(list.slice(0, 2));
        expect(FakeImage.created.every((created) => created.fetchPriority === "low")).toBe(true);

        act(() => image(list[0]).load(800, 1000));
        expect(FakeImage.created.map((created) => created.src)).toEqual([
            list[0],
            list[1],
            list[2],
        ]);
    });

    it("rejects an image that has not loaded in time, and moves on", () => {
        const list = urls(2);
        const { result } = renderHook(() => useVerifiedImages(all(list), 1));

        act(() => vi.advanceTimersByTime(IMAGE_CHECK_TIMEOUT_MS));
        report();

        expect(result.current.get(list[0])).toBe("rejected");
        expect(image(list[1])).toBeDefined();
        // A late answer from the slow host changes nothing.
        act(() => FakeImage.created[0].onload?.());
        report();
        expect(result.current.get(list[0])).toBe("rejected");
    });

    it("cancels the loads still running when it unmounts", () => {
        const list = urls(2);
        const { unmount } = renderHook(() => useVerifiedImages(all(list), 2));
        const running = [...FakeImage.created];

        unmount();

        for (const created of running) {
            expect(created.src).toBe("");
            expect(created.onload).toBeNull();
            expect(created.onerror).toBeNull();
        }
    });

    it("loads only as many candidates as must fit, and the next one for each refused", () => {
        const list = urls(6);
        renderHook(() => useVerifiedImages([{ urls: list, wanted: 2 }], 4));

        expect(FakeImage.created.map((created) => created.src)).toEqual(list.slice(0, 2));
        act(() => image(list[0]).load(800, 1000));
        expect(FakeImage.created).toHaveLength(2);

        act(() => image(list[1]).fail());
        expect(FakeImage.created.map((created) => created.src)).toEqual(list.slice(0, 3));
        act(() => image(list[2]).load(800, 1000));
        expect(FakeImage.created).toHaveLength(3);
    });

    it("serves the groups in order, and checks a URL shared by two groups once", () => {
        const first = urls(2);
        const second = ["https://b.example/0.jpg", first[0]];
        renderHook(() =>
            useVerifiedImages(
                [
                    { urls: first, wanted: 2 },
                    { urls: second, wanted: 2 },
                ],
                4,
            ),
        );

        expect(FakeImage.created.map((created) => created.src)).toEqual([
            ...first,
            "https://b.example/0.jpg",
        ]);
    });
});
