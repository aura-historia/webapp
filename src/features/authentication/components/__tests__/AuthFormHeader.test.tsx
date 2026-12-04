import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthFormHeader } from "../AuthFormHeader";
import { AuthStepFocusContext } from "../authStepFocus";

function renderHeader(stepChanged: boolean) {
    return render(
        <AuthStepFocusContext.Provider value={{ stepChanged, markStepChange: () => {} }}>
            <AuthFormHeader eyebrow="Step" titleKey="auth.signIn.title" lead="Lead" />
        </AuthStepFocusContext.Provider>,
    );
}

describe("AuthFormHeader", () => {
    it("leaves focus alone on the step the flow opens with", () => {
        renderHeader(false);
        expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
    });

    it("focuses the headline of a step opened later in the flow", () => {
        renderHeader(true);
        expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    });
});
