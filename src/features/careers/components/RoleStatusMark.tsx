import { useTranslation } from "react-i18next";

import { monoLabelVariants } from "@/components/ui/mono-label.tsx";
import { StatusMark } from "@/components/ui/status-mark.tsx";
import { cn } from "@/lib/utils.ts";

/** A role's Open or Closed mark: a status dot and a mono label on a sunken chip. */
export function RoleStatusMark({ open }: { readonly open: boolean }) {
    const { t } = useTranslation();

    return (
        <StatusMark
            tone={open ? "ink" : "hollow"}
            size="sm"
            label={open ? t("careersPage.role.open") : t("careersPage.role.closed")}
            className={cn(
                "rounded-sm bg-surface-sunken px-2 py-0.5",
                monoLabelVariants({ size: "legend" }),
                open ? "text-ink" : "text-ink-muted",
            )}
        />
    );
}
