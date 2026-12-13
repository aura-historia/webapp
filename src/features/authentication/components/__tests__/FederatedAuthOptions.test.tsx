import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSignInWithRedirect = vi.hoisted(() => vi.fn());

vi.mock("aws-amplify/auth", () => ({
    signInWithRedirect: mockSignInWithRedirect,
}));

import { FederatedAuthOptions } from "@/features/authentication/components/FederatedAuthOptions.tsx";
import { parseFederatedAuthState } from "@/features/authentication/lib/federatedAuthState.ts";
import { renderWithRouter } from "@/test/utils.tsx";

describe("FederatedAuthOptions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSignInWithRedirect.mockResolvedValue(undefined);
    });

    it("starts Cognito Google redirect with the validated signup context", async () => {
        const user = userEvent.setup();
        await act(async () => {
            renderWithRouter(
                <FederatedAuthOptions
                    intent="sign-up"
                    locale="fr"
                    redirect="/de/me/watchlist?sort=recent"
                />,
            );
        });

        await user.click(screen.getByRole("button", { name: "Mit Google fortfahren" }));

        await waitFor(() => {
            expect(mockSignInWithRedirect).toHaveBeenCalledTimes(1);
        });
        const [options] = mockSignInWithRedirect.mock.calls[0];
        expect(options.provider).toBe("Google");
        expect(parseFederatedAuthState(options.customState)).toEqual({
            version: 1,
            intent: "sign-up",
            locale: "fr",
            redirectPath: "/de/me/watchlist?sort=recent",
        });
        expect(screen.getByText("oder mit E-Mail")).toBeInTheDocument();
    });

    it("renders Facebook with its localized accessible label", async () => {
        await act(async () => {
            renderWithRouter(<FederatedAuthOptions intent="sign-in" locale="de" />);
        });

        expect(screen.getByRole("button", { name: "Mit Google fortfahren" })).toBeInTheDocument();
        const facebookButton = screen.getByRole("button", { name: "Mit Facebook fortfahren" });
        expect(facebookButton).toBeInTheDocument();
        expect(facebookButton.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    it("starts Cognito Facebook redirect with the validated signup context", async () => {
        const user = userEvent.setup();
        await act(async () => {
            renderWithRouter(
                <FederatedAuthOptions
                    intent="sign-up"
                    locale="fr"
                    redirect="/de/me/watchlist?sort=recent"
                />,
            );
        });

        await user.click(screen.getByRole("button", { name: "Mit Facebook fortfahren" }));

        await waitFor(() => {
            expect(mockSignInWithRedirect).toHaveBeenCalledTimes(1);
        });
        const [options] = mockSignInWithRedirect.mock.calls[0];
        expect(options.provider).toBe("Facebook");
        expect(parseFederatedAuthState(options.customState)).toEqual({
            version: 1,
            intent: "sign-up",
            locale: "fr",
            redirectPath: "/de/me/watchlist?sort=recent",
        });
    });

    it("shows the spinner and disables provider options while redirect starts", async () => {
        let resolveRedirect: (() => void) | undefined;
        mockSignInWithRedirect.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    resolveRedirect = resolve;
                }),
        );

        const user = userEvent.setup();
        await act(async () => {
            renderWithRouter(<FederatedAuthOptions intent="sign-in" locale="de" />);
        });

        const button = screen.getByRole("button", { name: "Mit Google fortfahren" });
        const facebookButton = screen.getByRole("button", {
            name: "Mit Facebook fortfahren",
        });
        await user.click(button);

        expect(button).toBeDisabled();
        expect(facebookButton).toBeDisabled();
        // The spinner is decorative; the busy button carries the state.
        expect(button).toHaveAttribute("aria-busy", "true");
        await user.click(facebookButton);
        expect(mockSignInWithRedirect).toHaveBeenCalledTimes(1);

        await act(async () => resolveRedirect?.());
        expect(button).toBeEnabled();
        expect(facebookButton).toBeEnabled();
    });

    it("explains instead of starting a redirect that would lose an over-long destination", async () => {
        const user = userEvent.setup();
        await act(async () => {
            renderWithRouter(
                <FederatedAuthOptions
                    intent="sign-in"
                    locale="de"
                    redirect={`/de/oauth/authorize?client_id=oc_test&state=${"e".repeat(2100)}`}
                />,
            );
        });

        await user.click(screen.getByRole("button", { name: "Mit Google fortfahren" }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Diese Anfrage ist zu lang, um mit dieser Anmeldeoption fortzufahren. Bitte melden Sie sich stattdessen mit Ihrer E-Mail-Adresse an.",
        );
        expect(mockSignInWithRedirect).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Mit Facebook fortfahren" })).toBeEnabled();
    });

    it("shows a localized generic error if the redirect cannot start", async () => {
        mockSignInWithRedirect.mockRejectedValue(new Error("sensitive sdk detail"));
        const user = userEvent.setup();

        await act(async () => {
            renderWithRouter(<FederatedAuthOptions intent="sign-in" locale="de" />);
        });

        await user.click(screen.getByRole("button", { name: "Mit Google fortfahren" }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut oder melden Sie sich mit Ihrer E-Mail-Adresse an.",
        );
        expect(screen.queryByText("sensitive sdk detail")).not.toBeInTheDocument();
    });

    it("explains a refused address the sign-up came back with, until a provider is tried again", async () => {
        const user = userEvent.setup();
        await act(async () => {
            renderWithRouter(<FederatedAuthOptions intent="sign-up" locale="de" />, {
                initialEntries: ["/de/test?refused=localPartNotAscii"],
            });
        });

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(
            "Die von Ihrem Anmeldedienst übermittelte E-Mail-Adresse enthält vor dem @ Zeichen wie ü, é, ß oder nicht-lateinische Buchstaben",
        );

        await user.click(screen.getByRole("button", { name: "Mit Google fortfahren" }));

        await waitFor(() => {
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });
    });

    it("explains an invalid address from the sign-in provider", async () => {
        await act(async () => {
            renderWithRouter(<FederatedAuthOptions intent="sign-up" locale="de" />, {
                initialEntries: ["/de/test?refused=invalid"],
            });
        });

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Die von Ihrem Anmeldedienst übermittelte E-Mail-Adresse ist ungültig.",
        );
    });

    it("explains a disposable address from the sign-in provider", async () => {
        await act(async () => {
            renderWithRouter(<FederatedAuthOptions intent="sign-up" locale="de" />, {
                initialEntries: ["/de/test?refused=disposableEmail"],
            });
        });

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Die von Ihrem Anmeldedienst übermittelte E-Mail-Adresse ist eine Wegwerf-Adresse und kann nicht verwendet werden.",
        );
    });

    it("ignores a refusal it does not know", async () => {
        await act(async () => {
            renderWithRouter(<FederatedAuthOptions intent="sign-up" locale="de" />, {
                initialEntries: ["/de/test?refused=somethingElse"],
            });
        });

        await screen.findByRole("button", { name: "Mit Google fortfahren" });
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
});
