import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils.ts";

interface CareersPrivacyNoteProps {
    readonly language: string;
    readonly className?: string;
}

/** "How we handle applications: Privacy Policy", linking the policy's applications section. */
export function CareersPrivacyNote({ language, className }: CareersPrivacyNoteProps) {
    const { t } = useTranslation();

    return (
        <p className={cn("text-ink-muted", className)}>
            {t("careersPage.privacyLead")}{" "}
            <Link
                to="/$lng/privacy"
                params={{ lng: language }}
                hash="section-9"
                className={cn(
                    "text-ink-secondary underline decoration-line-strong underline-offset-3 hover:decoration-current",
                    "focus-ring",
                )}
            >
                {t("careersPage.privacyLink")}
            </Link>
        </p>
    );
}
