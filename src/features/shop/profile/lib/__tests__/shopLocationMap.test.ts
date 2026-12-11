import { describe, expect, it } from "vitest";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import { googleMapsEmbedUrl, googleMapsSearchUrl, shopMapPoint } from "../shopLocationMap.ts";

const POINT = { latitude: 48.13725, longitude: 11.5754 };

describe("shopMapPoint", () => {
    const location = { country: "DE" as CountryCode, roles: [], point: POINT };

    it("shows the profile's point only when an embed key is configured", () => {
        expect(shopMapPoint(location, "key")).toEqual(POINT);
        expect(shopMapPoint(location, undefined)).toBeUndefined();
        expect(shopMapPoint({ ...location, point: undefined }, "key")).toBeUndefined();
        expect(shopMapPoint(undefined, "key")).toBeUndefined();
    });
});

describe("googleMapsEmbedUrl", () => {
    it("places the point with the key, zoom and page language", () => {
        const url = new URL(googleMapsEmbedUrl(POINT, "browser-key", "de"));

        expect(url.origin + url.pathname).toBe("https://www.google.com/maps/embed/v1/place");
        expect(Object.fromEntries(url.searchParams)).toEqual({
            key: "browser-key",
            q: "48.13725,11.5754",
            zoom: "15",
            language: "de",
        });
    });
});

describe("googleMapsSearchUrl", () => {
    it("opens Google Maps at the point without a key", () => {
        expect(googleMapsSearchUrl(POINT)).toBe(
            "https://www.google.com/maps/search/?api=1&query=48.13725%2C11.5754",
        );
    });
});
