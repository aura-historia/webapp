import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OAuthClientLogo } from "@/features/oauth/components/OAuthClientLogo.tsx";

const LOGO = "https://cdn.example/logo.png";
const OTHER_LOGO = "https://cdn.example/other.png";

describe("OAuthClientLogo", () => {
    it("shows the logo without a Referer", () => {
        render(<OAuthClientLogo src={LOGO} alt="Example logo" />);

        const logo = screen.getByAltText("Example logo");
        expect(logo).toHaveAttribute("src", LOGO);
        expect(logo).toHaveAttribute("referrerpolicy", "no-referrer");
        expect(logo).toHaveAttribute("decoding", "async");
    });

    it("shows the decorative shield and no image when there is no logo", () => {
        const { container } = render(<OAuthClientLogo src={undefined} alt="Example logo" />);

        expect(screen.queryByRole("img")).not.toBeInTheDocument();
        expect(container.querySelector("img")).not.toBeInTheDocument();
        expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    it("replaces a logo that does not load with the shield", () => {
        const { container } = render(<OAuthClientLogo src={LOGO} alt="Example logo" />);

        fireEvent.error(screen.getByAltText("Example logo"));

        expect(container.querySelector("img")).not.toBeInTheDocument();
        expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    it("keeps one logo's failure from hiding the next one, and remembers it for the first", () => {
        const { container, rerender } = render(<OAuthClientLogo src={LOGO} alt="Example logo" />);
        fireEvent.error(screen.getByAltText("Example logo"));

        rerender(<OAuthClientLogo src={OTHER_LOGO} alt="Example logo" />);
        expect(screen.getByAltText("Example logo")).toHaveAttribute("src", OTHER_LOGO);

        rerender(<OAuthClientLogo src={LOGO} alt="Example logo" />);
        expect(container.querySelector("img")).not.toBeInTheDocument();
    });
});
