import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProviderLogo } from "../ProviderLogo.tsx";

const LOGO = "https://allach-porzellan.de/logo.jpg";

describe("ProviderLogo", () => {
    afterEach(() => vi.restoreAllMocks());

    it("shows the image without sending a referrer, which hosts block for hotlinking (#1522)", () => {
        const { container } = render(<ProviderLogo src={LOGO} name="Allach" />);

        const img = container.querySelector("img");
        expect(img).toHaveAttribute("src", LOGO);
        expect(img).toHaveAttribute("alt", "");
        expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
        expect(screen.queryByTestId("provider-logo-initial")).not.toBeInTheDocument();
    });

    it("shows the initial without an image", () => {
        render(<ProviderLogo src={undefined} name="  ébéniste Paris" />);

        expect(screen.getByTestId("provider-logo-initial")).toHaveTextContent(/^É$/);
    });

    it("falls back to the initial when the image fails to load", () => {
        const { container } = render(<ProviderLogo src={LOGO} name="Allach" />);

        const img = container.querySelector("img");
        if (!img) throw new Error("no image");
        fireEvent.error(img);

        expect(screen.getByTestId("provider-logo-initial")).toHaveTextContent("A");
        expect(container.querySelector("img")).not.toBeInTheDocument();
    });

    it("falls back for a load that failed before hydration attached onError", () => {
        vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
        vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);

        const { container } = render(<ProviderLogo src={LOGO} name="Allach" />);

        expect(screen.getByTestId("provider-logo-initial")).toBeInTheDocument();
        expect(container.querySelector("img")).not.toBeInTheDocument();
    });

    it("shows a new image after the previous one failed", () => {
        const { container, rerender } = render(<ProviderLogo src={LOGO} name="Allach" />);
        const img = container.querySelector("img");
        if (!img) throw new Error("no image");
        fireEvent.error(img);

        rerender(<ProviderLogo src="https://example.com/other.jpg" name="Other" />);

        expect(container.querySelector("img")).toHaveAttribute(
            "src",
            "https://example.com/other.jpg",
        );
    });
});
