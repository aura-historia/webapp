import { type ReactNode, useContext, useEffect, useRef } from "react";
import { Trans } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { AuthStepFocusContext } from "@/features/authentication/components/authStepFocus.ts";

type AuthFormHeaderProps = {
    /** Mono eyebrow above the headline; it is uppercased. */
    readonly eyebrow: string;
    /** Translation key of the serif headline; its closing phrase is wrapped in `<em>`. */
    readonly titleKey: string;
    readonly lead: ReactNode;
};

/**
 * Eyebrow, serif headline and lead that open every step of the auth flow. A header that opens a
 * later step takes focus on its headline, so keyboard and screen-reader users start at the top of
 * the new step.
 */
export function AuthFormHeader({ eyebrow, titleKey, lead }: AuthFormHeaderProps) {
    // Read once, as the header mounts: a header already on screen never takes focus later.
    const stepChanged = useContext(AuthStepFocusContext)?.stepChanged ?? false;
    const openedByStepChange = useRef(stepChanged);
    const headingRef = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        if (openedByStepChange.current) headingRef.current?.focus();
    }, []);

    return (
        <header className="flex flex-col gap-3">
            <p className="font-mono text-eyebrow text-brass-ink uppercase">{eyebrow}</p>
            <h1
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-24 outline-none font-serif text-[38px] leading-[1.04] font-normal tracking-[-0.02em] text-ink sm:text-[46px] [&_em]:italic"
            >
                <Trans i18nKey={titleKey} components={HEADLINE_COMPONENTS} />
            </h1>
            <p className="text-body text-ink-secondary wrap-anywhere">{lead}</p>
        </header>
    );
}
