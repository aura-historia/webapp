import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ProductImage } from "@/data/internal/product/ProductImageData.ts";
import { ListingImage } from "../ListingImage.tsx";

const image = (patch: Partial<ProductImage> = {}): ProductImage =>
    ({
        url: new URL("https://cdn.example.com/vase.jpg"),
        prohibitedContentType: "NONE",
        ...patch,
    }) as ProductImage;

const fallback = (reason: string) => <span>fallback:{reason}</span>;

describe("ListingImage", () => {
    it("shows an assessed image", () => {
        render(
            <ListingImage
                image={image()}
                showSensitiveContent={false}
                alt="Vase"
                renderFallback={fallback}
            />,
        );

        expect(screen.getByRole("img", { name: "Vase" })).toHaveAttribute(
            "src",
            "https://cdn.example.com/vase.jpg",
        );
    });

    it("withholds sensitive content until the viewer has opted in, without loading it", () => {
        const sensitive = image({ prohibitedContentType: "NUDITY" } as Partial<ProductImage>);
        const { rerender } = render(
            <ListingImage
                image={sensitive}
                showSensitiveContent={false}
                alt="Vase"
                renderFallback={fallback}
            />,
        );
        expect(screen.getByText("fallback:restricted")).toBeInTheDocument();
        expect(screen.queryByRole("img")).not.toBeInTheDocument();

        rerender(
            <ListingImage
                image={sensitive}
                showSensitiveContent
                alt="Vase"
                renderFallback={fallback}
            />,
        );
        expect(screen.getByRole("img", { name: "Vase" })).toBeInTheDocument();
    });

    it("treats an image without a URL as withheld, and no image as missing", () => {
        const { rerender } = render(
            <ListingImage
                image={image({ url: undefined })}
                showSensitiveContent
                alt=""
                renderFallback={fallback}
            />,
        );
        expect(screen.getByText("fallback:restricted")).toBeInTheDocument();

        rerender(
            <ListingImage
                image={undefined}
                showSensitiveContent
                alt=""
                renderFallback={fallback}
            />,
        );
        expect(screen.getByText("fallback:missing")).toBeInTheDocument();
    });

    it("falls back when the image fails to load", () => {
        const { container } = render(
            <ListingImage
                image={image()}
                showSensitiveContent={false}
                alt=""
                renderFallback={fallback}
            />,
        );

        const img = container.querySelector("img");
        if (!img) throw new Error("no image");
        fireEvent.error(img);

        expect(screen.getByText("fallback:failed")).toBeInTheDocument();
    });
});
