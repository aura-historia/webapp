import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { CopyTextButton } from "@/components/common/CopyTextButton.tsx";
import { MCP_SERVER_URL } from "@/features/ai-agents/config/aiAgentsPage.data.ts";

/**
 * The server address with a Copy button, as the large raised field on the ink hero, for assistants
 * that take an address rather than our published app. The address stays selectable before hydration.
 */
export function McpAddress() {
    const { t } = useTranslation();
    const addressRef = useRef<HTMLElement>(null);

    return (
        <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-panel bg-surface-raised py-2.5 pr-2.5 pl-5 shadow-ring sm:flex-nowrap">
            <code
                ref={addressRef}
                className="min-w-0 flex-1 font-mono text-body-sm leading-normal [overflow-wrap:anywhere] text-ink sm:text-body-lg"
            >
                {MCP_SERVER_URL}
            </code>
            <CopyTextButton
                text={MCP_SERVER_URL}
                targetRef={addressRef}
                label={t("aiAgentsPage.copy.label")}
                copiedLabel={t("aiAgentsPage.copy.copiedLabel")}
            />
        </div>
    );
}
