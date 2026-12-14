import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fitsWallCard, useVerifiedImages } from "../useVerifiedImages.ts";

/** Stands in for the browser's image loading: each test decides what every URL answers. */
class FakeImage {
    static created: FakeImage[] = [];
    decoding = "auto";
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

function image(url: string): FakeImage {
    const found = FakeImage.created.find((candidate) => candidate.src === url);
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
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("reports each image once it has loaded or failed", () => {
        const urls = [
            "https://a.example/1.jpg",
            "https://a.example/2.jpg",
            "https://a.example/3.jpg",
        ];
        const { result } = renderHook(() => useVerifiedImages(urls));

        expect(result.current.size).toBe(0);
        act(() => image(urls[0]).load(800, 1000));
        act(() => image(urls[1]).load(120, 120));
        act(() => image(urls[2]).fail());

        expect(result.current.get(urls[0])).toBe("ok");
        expect(result.current.get(urls[1])).toBe("rejected");
        expect(result.current.get(urls[2])).toBe("rejected");
    });

    it("loads every URL only once, however often the list is passed again", () => {
        const first = ["https://a.example/1.jpg"];
        const { rerender } = renderHook(({ urls }) => useVerifiedImages(urls), {
            initialProps: { urls: first },
        });

        rerender({ urls: [...first] });
        rerender({ urls: [...first, "https://a.example/2.jpg"] });

        expect(FakeImage.created.map((created) => created.src)).toEqual([
            "https://a.example/1.jpg",
            "https://a.example/2.jpg",
        ]);
    });
});
