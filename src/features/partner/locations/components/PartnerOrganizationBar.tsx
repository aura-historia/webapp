import { Building2, Check, ChevronDown, Plus, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import type { ManagedParty, ManagedPartyAccess } from "@/data/internal/party/ManagedParty.ts";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";
import { cn } from "@/lib/utils.ts";
import type { ManagedParties } from "../api/useManagedParties.ts";
import { buttonVariants } from "@/components/ui/button.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";

const ACCESS_MARK: Record<ManagedPartyAccess, string> = {
    PARTNERSHIP_MEMBER: "bg-ink",
    LOCATION_GRANT: "shadow-[inset_0_0_0_1.5px_var(--ink)]",
};

/**
 * The organization whose locations are shown (board "Partner dashboard · Locations"): name, the
 * viewer's access, Switch organization when there is more than one, and Add location. A linked
 * organization missing from the list shows its ID instead of a name.
 */
export function PartnerOrganizationBar({
    partyId,
    party,
    managed,
    canSwitch,
    onSwitch,
    onAdd,
    addDisabled,
}: {
    readonly partyId: string;
    /** Absent when the list does not include the linked organization. */
    readonly party?: ManagedParty;
    readonly managed: ManagedParties;
    readonly canSwitch: boolean;
    readonly onSwitch: (partyId: string) => void;
    readonly onAdd: () => void;
    readonly addDisabled: boolean;
}) {
    const { t } = useTranslation();

    return (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-panel bg-surface-raised p-5 shadow-ring sm:px-6 sm:py-[22px]">
            <div className="flex min-w-0 flex-[1_1_320px] items-center gap-4">
                <span
                    aria-hidden="true"
                    className="inline-flex size-13 shrink-0 items-center justify-center rounded-thumb bg-image-ground font-serif text-2xl text-ink-secondary shadow-ring"
                >
                    {party ? (
                        party.name.trim().charAt(0).toUpperCase()
                    ) : (
                        <Building2 className="size-5 text-ink-muted" strokeWidth={1.7} />
                    )}
                </span>
                <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="font-mono text-legend text-brass-ink uppercase">
                        {t("partnerLocations.organization")}
                    </span>
                    {party ? (
                        <h2 className="font-serif text-2xl leading-[1.15] font-normal break-words sm:text-[28px]">
                            {party.name}
                        </h2>
                    ) : (
                        <>
                            <h2 className="font-serif text-2xl leading-[1.15] font-normal text-ink-secondary italic">
                                {t("partnerLocations.nameUnavailable")}
                            </h2>
                            <code className="font-mono text-xs break-all text-ink-secondary">
                                {partyId}
                            </code>
                        </>
                    )}
                    {party && party.access.length > 0 && (
                        <ul
                            aria-label={t("partnerLocations.accessLabel")}
                            className="flex flex-wrap gap-1.5"
                        >
                            {party.access.map((access) => (
                                <li
                                    key={access}
                                    className="inline-flex items-center gap-1.5 rounded-sm bg-surface-sunken px-2.5 py-0.5 text-xs text-ink"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            "size-[7px] rounded-pill",
                                            ACCESS_MARK[access],
                                        )}
                                    />
                                    {t(`partnerLocations.access.${access}`)}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
            <div className="flex w-full flex-wrap gap-2.5 sm:w-auto [&>*]:flex-[1_1_100%] sm:[&>*]:flex-none">
                {canSwitch && (
                    <OrganizationPicker partyId={partyId} managed={managed} onSwitch={onSwitch} />
                )}
                <button
                    type="button"
                    onClick={onAdd}
                    disabled={addDisabled}
                    className={cn(buttonVariants({ variant: "primary" }), "pr-5 pl-4")}
                >
                    <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
                    {t("partyLocations.actions.create")}
                </button>
            </div>
        </div>
    );
}

/** A popover from 768px and a bottom sheet below it, as the other pickers. */
function OrganizationPicker({
    partyId,
    managed,
    onSwitch,
}: {
    readonly partyId: string;
    readonly managed: ManagedParties;
    readonly onSwitch: (partyId: string) => void;
}) {
    const { t } = useTranslation();
    const desktop = useMediaQuery("(min-width: 768px)");
    const [open, setOpen] = useState(false);

    const pick = (next: string) => {
        setOpen(false);
        if (next !== partyId) onSwitch(next);
    };

    const trigger = (
        <button
            type="button"
            aria-expanded={open}
            aria-haspopup="dialog"
            onClick={desktop ? undefined : () => setOpen(true)}
            className={cn(buttonVariants({ variant: "secondary" }), "pr-4 pl-5")}
        >
            {t("partnerLocations.switchOrganization")}
            <ChevronDown
                aria-hidden="true"
                className={cn("size-[15px] transition-transform", open && "rotate-180")}
                strokeWidth={1.8}
            />
        </button>
    );

    const list = (
        <OrganizationList partyId={partyId} managed={managed} onPick={pick} touch={!desktop} />
    );

    if (desktop) {
        return (
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>{trigger}</PopoverTrigger>
                <PopoverContent
                    align="end"
                    sideOffset={8}
                    collisionPadding={16}
                    aria-label={t("partnerLocations.organizationsTitle")}
                    className="flex max-h-(--radix-popover-content-available-height) w-[360px] flex-col gap-1 overflow-y-auto p-2"
                >
                    <p
                        className={cn(
                            monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
                            "px-3 pt-2 pb-1.5 tracking-[0.16em]",
                        )}
                    >
                        {t("partnerLocations.organizationsTitle")}
                    </p>
                    {list}
                </PopoverContent>
            </Popover>
        );
    }

    return (
        <>
            {trigger}
            <Drawer open={open} onOpenChange={setOpen}>
                <DrawerContent className="rounded-t-[20px] border-0 bg-surface-raised shadow-menu">
                    <div className="flex flex-col gap-2 overflow-y-auto px-3 pt-2.5 pb-5">
                        <div className="flex items-center justify-between gap-3 pl-3">
                            <DrawerTitle
                                className={cn(
                                    monoLabelVariants({
                                        size: "legend",
                                        className: "text-ink-muted",
                                    }),
                                    "font-normal tracking-[0.16em]",
                                )}
                            >
                                {t("partnerLocations.organizationsTitle")}
                            </DrawerTitle>
                            <button
                                type="button"
                                aria-label={t("partnerLocations.close")}
                                onClick={() => setOpen(false)}
                                className={cn(
                                    "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-surface-sunken",
                                    "focus-ring",
                                )}
                            >
                                <X aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
                            </button>
                        </div>
                        {list}
                    </div>
                </DrawerContent>
            </Drawer>
        </>
    );
}

function OrganizationList({
    partyId,
    managed,
    onPick,
    touch,
}: {
    readonly partyId: string;
    readonly managed: ManagedParties;
    readonly onPick: (partyId: string) => void;
    readonly touch: boolean;
}) {
    const { t } = useTranslation();
    let more: ReactNode = null;
    if (managed.hasMore) {
        more = (
            <li className="flex flex-col gap-1 px-3 py-1">
                <button
                    type="button"
                    onClick={managed.loadMore}
                    disabled={managed.isLoadingMore}
                    className={cn(
                        "min-h-11 cursor-pointer text-left text-sm font-medium underline underline-offset-3 disabled:cursor-wait disabled:opacity-60",
                        "focus-ring",
                    )}
                >
                    {managed.isLoadingMore
                        ? t("partnerLocations.loadingMore")
                        : t("partnerLocations.showMore")}
                </button>
                {managed.isLoadMoreError && (
                    <p role="alert" className="text-meta text-oxblood">
                        {t("partnerLocations.loadMoreError")}
                    </p>
                )}
            </li>
        );
    }
    return (
        <ul className="flex flex-col">
            {managed.parties.map((party) => {
                const current = party.partyId === partyId;
                return (
                    <li key={party.partyId}>
                        <button
                            type="button"
                            aria-current={current ? "true" : undefined}
                            onClick={() => onPick(party.partyId)}
                            className={cn(
                                "flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-surface-sunken",
                                touch ? "min-h-15" : "min-h-14",
                                "focus-ring",
                            )}
                        >
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span
                                    className={cn(
                                        "text-[15px] break-words",
                                        current && "font-medium",
                                    )}
                                >
                                    {party.name}
                                </span>
                                <span className="text-xs text-ink-secondary">
                                    {party.access
                                        .map((access) => t(`partnerLocations.access.${access}`))
                                        .join(" · ")}
                                </span>
                            </span>
                            {current && (
                                <Check
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-oxblood"
                                    strokeWidth={2.2}
                                />
                            )}
                        </button>
                    </li>
                );
            })}
            {more}
        </ul>
    );
}
