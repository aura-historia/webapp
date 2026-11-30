import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronDown, Minus, X } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import type { SourceLocationDefault } from "@/data/internal/geography/SourceLocationDefault.ts";
import type { OwnListingSource } from "@/data/internal/listing-source/OwnListingSource.ts";
import { formatPartyLocationPlace } from "@/features/party-locations/lib/partyLocationSummary.ts";
import { SOURCE_LOCATION_APPLICABILITIES } from "@/features/party-locations/lib/sourceLocationDefaultForm.ts";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";
import { cn } from "@/lib/utils.ts";
import {
    type ProviderLocationDefaultScope,
    ProviderLocationDefaultRequestError,
    useProviderLocationDefault,
} from "../api/useProviderLocationDefault.ts";
import { geographyEffect, useOperatorLocations } from "../api/useOperatorLocations.ts";
import {
    type ProviderDefaultLocationDialogMode,
    ProviderDefaultLocationDialog,
} from "./ProviderDefaultLocationDialog.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { monoLabelVariants } from "@/components/ui/mono-label.tsx";

/**
 * The provider card's default location (board "Partner dashboard · Provider card"): a dropdown of
 * the operating organization's active locations, the two statements and what the default does to
 * listings. Choosing opens the statements dialog; nothing is saved from the dropdown alone. Left
 * out when the provider carries no operator or the viewer may not manage its default.
 */
export function ProviderDefaultLocationField({
    source,
    viewerCacheKey,
}: {
    readonly source: OwnListingSource;
    readonly viewerCacheKey: string;
}) {
    if (!source.operatorPartyId) return null;
    return (
        <DefaultLocationField
            // A changed operator owns other locations; never keep a dialog across it.
            key={`${source.listingSourceId}:${source.operatorPartyId}`}
            providerName={source.name}
            scope={{
                viewerCacheKey,
                listingSourceId: source.listingSourceId,
                operatorPartyId: source.operatorPartyId,
            }}
        />
    );
}

function DefaultLocationField({
    providerName,
    scope,
}: {
    readonly providerName: string;
    readonly scope: ProviderLocationDefaultScope;
}) {
    const { t } = useTranslation();
    const labelId = useId();
    const query = useProviderLocationDefault(scope);
    const [dialog, setDialog] = useState<ProviderDefaultLocationDialogMode>();
    const desktop = useMediaQuery("(min-width: 768px)");
    const accessLost =
        query.error instanceof ProviderLocationDefaultRequestError && query.error.isAccessLoss;

    // Without authority the field is left out; previously loaded content is never shown again.
    if (accessLost && !dialog) return null;

    let body: ReactNode;
    if (query.data && !accessLost) {
        body = (
            <CurrentDefault
                labelId={labelId}
                current={query.data}
                scope={scope}
                providerName={providerName}
                onChoose={(locationId) => setDialog({ kind: "assign", locationId })}
                onEdit={() => setDialog({ kind: "applicability" })}
                onClear={() => setDialog({ kind: "clear" })}
            />
        );
    } else if (query.error && !accessLost) {
        body = (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-meta text-oxblood">
                    {t("partnerListingSources.defaultLocation.loadError")}
                </p>
                <button
                    type="button"
                    onClick={() => void query.refetch()}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                    {t("partnerDashboard.tryAgain")}
                </button>
            </div>
        );
    } else if (!accessLost) {
        body = (
            <div aria-busy="true" className="flex flex-col">
                <output className="sr-only">
                    {t("partnerListingSources.defaultLocation.loading")}
                </output>
                <Skeleton className="rounded-md h-14" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-2 border-t border-line pt-3.5">
            {!accessLost && (
                <>
                    <span id={labelId} className="text-meta font-medium text-ink">
                        {t("partnerListingSources.defaultLocation.label")}
                    </span>
                    {body}
                </>
            )}
            {dialog && (
                <ProviderDefaultLocationDialog
                    scope={scope}
                    providerName={providerName}
                    mode={dialog}
                    desktop={desktop}
                    onClose={() => setDialog(undefined)}
                />
            )}
        </div>
    );
}

function CurrentDefault({
    labelId,
    current,
    scope,
    providerName,
    onChoose,
    onEdit,
    onClear,
}: {
    readonly labelId: string;
    readonly current: SourceLocationDefault;
    readonly scope: ProviderLocationDefaultScope;
    readonly providerName: string;
    readonly onChoose: (locationId: string) => void;
    readonly onEdit: () => void;
    readonly onClear: () => void;
}) {
    const { t } = useTranslation();
    const assignment = current.assignment;
    const effect = geographyEffect(current);

    return (
        <>
            <LocationPicker
                labelId={labelId}
                current={current}
                scope={scope}
                providerName={providerName}
                onChoose={onChoose}
                onClear={onClear}
            />
            {assignment && (
                <div className="flex flex-wrap items-center gap-1.5">
                    <ul
                        aria-label={t("partnerListingSources.defaultLocation.statements")}
                        className="flex flex-wrap gap-1.5"
                    >
                        {SOURCE_LOCATION_APPLICABILITIES.map((key) => {
                            const stated = assignment[key] !== undefined;
                            const Icon = stated ? Check : Minus;
                            return (
                                <li
                                    key={key}
                                    className={cn(
                                        "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-0.5 text-xs",
                                        stated
                                            ? "bg-surface-sunken text-ink"
                                            : "text-ink-muted shadow-[inset_0_0_0_1px_var(--line)]",
                                    )}
                                >
                                    <Icon
                                        aria-hidden="true"
                                        className="size-[11px]"
                                        strokeWidth={2.6}
                                    />
                                    {t(`partnerListingSources.defaultLocation.statement.${key}`)}
                                    <span className="sr-only">
                                        {t(
                                            stated
                                                ? "partnerListingSources.defaultLocation.stated"
                                                : "partnerListingSources.defaultLocation.notStated",
                                        )}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                    {current.eligibility === "ACTIVE" && (
                        <button
                            type="button"
                            onClick={onEdit}
                            aria-label={t("partnerListingSources.defaultLocation.editAria", {
                                name: providerName,
                            })}
                            className={cn(
                                "min-h-8 cursor-pointer px-1.5 text-xs font-medium text-ink-secondary underline decoration-line-strong underline-offset-3 hover:text-ink",
                                "focus-ring",
                            )}
                        >
                            {t("partnerListingSources.defaultLocation.edit")}
                        </button>
                    )}
                </div>
            )}
            <p
                className={cn(
                    "text-xs leading-normal",
                    effect === "retired"
                        ? "rounded-sm px-3 py-2.5 text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]"
                        : "text-ink-muted",
                )}
            >
                {t(`partnerListingSources.defaultLocation.effect.${effect}`)}
            </p>
        </>
    );
}

/** The dropdown: a popover from 768px and a bottom sheet below it, as the other pickers. */
function LocationPicker({
    labelId,
    current,
    scope,
    providerName,
    onChoose,
    onClear,
}: {
    readonly labelId: string;
    readonly current: SourceLocationDefault;
    readonly scope: ProviderLocationDefaultScope;
    readonly providerName: string;
    readonly onChoose: (locationId: string) => void;
    readonly onClear: () => void;
}) {
    const { t, i18n } = useTranslation();
    const desktop = useMediaQuery("(min-width: 768px)");
    const valueId = useId();
    const [open, setOpen] = useState(false);
    const locations = useOperatorLocations(scope);
    const assignment = current.assignment;
    const referenced = assignment
        ? locations.all.find((location) => location.id === assignment.partyLocationId)
        : undefined;
    const retired = current.eligibility === "RETIRED";

    let value: ReactNode;
    if (!assignment) {
        value = (
            <span className="truncate text-sm text-ink-secondary">
                {t("partnerListingSources.defaultLocation.choose")}
            </span>
        );
    } else if (referenced) {
        value = (
            <>
                <span
                    className={cn(
                        "truncate text-sm font-medium",
                        retired ? "text-ink-secondary" : "text-ink",
                    )}
                >
                    {retired
                        ? t("partnerListingSources.defaultLocation.retiredLabel", {
                              label: referenced.label,
                          })
                        : referenced.label}
                </span>
                <span className="truncate text-xs text-ink-secondary">
                    {formatPartyLocationPlace(referenced, i18n.language, t)}
                </span>
            </>
        );
    } else {
        value = (
            <>
                <span className="truncate text-sm text-ink-secondary">
                    {t("partnerListingSources.defaultLocation.locationUnavailable")}
                </span>
                <code className="truncate font-mono text-xs text-ink-secondary">
                    {assignment.partyLocationId}
                </code>
            </>
        );
    }

    const pick = (locationId: string) => {
        setOpen(false);
        onChoose(locationId);
    };
    const clear = () => {
        setOpen(false);
        onClear();
    };

    const trigger = (
        <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-labelledby={`${labelId} ${valueId}`}
            onClick={desktop ? undefined : () => setOpen(true)}
            className={cn(
                "flex min-h-14 w-full cursor-pointer items-center gap-2.5 rounded-md bg-surface py-2 pr-3 pl-3.5 text-left",
                open ? "shadow-[inset_0_0_0_1.5px_var(--ink)]" : "shadow-field",
                "focus-ring",
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    "size-2 shrink-0 rounded-pill",
                    assignment && !retired
                        ? "bg-ink"
                        : "shadow-[inset_0_0_0_1.5px_var(--ink-muted)]",
                )}
            />
            <span id={valueId} className="flex min-w-0 flex-1 flex-col gap-0.5">
                {value}
            </span>
            <ChevronDown
                aria-hidden="true"
                className={cn(
                    "size-[15px] shrink-0 text-ink-secondary transition-transform",
                    open && "rotate-180",
                )}
                strokeWidth={1.8}
            />
        </button>
    );

    const title = t("partnerListingSources.defaultLocation.menuTitle");
    const menu = (
        <LocationMenu
            locations={locations}
            currentId={retired ? undefined : assignment?.partyLocationId}
            canClear={Boolean(assignment)}
            operatorPartyId={scope.operatorPartyId}
            touch={!desktop}
            onPick={pick}
            onClear={clear}
        />
    );

    if (desktop) {
        return (
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>{trigger}</PopoverTrigger>
                <PopoverContent
                    align="start"
                    sideOffset={8}
                    collisionPadding={16}
                    aria-label={t("partnerListingSources.defaultLocation.menuAria", {
                        name: providerName,
                    })}
                    className="flex max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) min-w-[300px] flex-col gap-1 overflow-y-auto p-2"
                >
                    <p
                        className={cn(
                            monoLabelVariants({ size: "legend", className: "text-ink-muted" }),
                            "px-2.5 pt-2 pb-1",
                        )}
                    >
                        {title}
                    </p>
                    {menu}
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
                                    "font-normal",
                                )}
                            >
                                {t("partnerListingSources.defaultLocation.menuAria", {
                                    name: providerName,
                                })}
                            </DrawerTitle>
                            <button
                                type="button"
                                aria-label={t("partnerDashboard.close")}
                                onClick={() => setOpen(false)}
                                className={cn(
                                    "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-surface-sunken",
                                    "focus-ring",
                                )}
                            >
                                <X aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
                            </button>
                        </div>
                        {menu}
                    </div>
                </DrawerContent>
            </Drawer>
        </>
    );
}

function LocationMenu({
    locations,
    currentId,
    canClear,
    operatorPartyId,
    touch,
    onPick,
    onClear,
}: {
    readonly locations: ReturnType<typeof useOperatorLocations>;
    readonly currentId?: string;
    readonly canClear: boolean;
    readonly operatorPartyId: string;
    readonly touch: boolean;
    readonly onPick: (locationId: string) => void;
    readonly onClear: () => void;
}) {
    const { t, i18n } = useTranslation();
    const { query, failed, active } = locations;
    const optionClass = cn(
        "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left hover:bg-surface-sunken",
        touch ? "min-h-14" : "min-h-13",
        "focus-ring",
    );

    let options: ReactNode;
    if (failed) {
        options = (
            <div role="alert" className="flex flex-col items-start gap-2 px-2.5 py-1">
                <p className="text-sm text-oxblood">
                    {t("partnerListingSources.defaultLocation.locationsError")}
                </p>
                <button
                    type="button"
                    onClick={() => void query.refetch()}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                    {t("partnerDashboard.tryAgain")}
                </button>
            </div>
        );
    } else if (query.isPending) {
        options = (
            <div aria-busy="true" className="flex flex-col gap-1.5 px-2.5 py-1">
                <output className="sr-only">{t("partyLocations.list.loading")}</output>
                <Skeleton className="rounded-md h-11" />
                <Skeleton className="rounded-md h-11" />
            </div>
        );
    } else if (active.length === 0 && !query.hasNextPage) {
        options = (
            <p className="px-2.5 py-2 text-sm text-ink-secondary">
                {t("partyLocations.selector.empty")}
            </p>
        );
    } else {
        options = (
            <ul className="flex flex-col">
                {active.map((location) => {
                    const isCurrent = location.id === currentId;
                    return (
                        <li key={location.id}>
                            <button
                                type="button"
                                aria-current={isCurrent ? "true" : undefined}
                                onClick={() => onPick(location.id)}
                                className={cn(optionClass, isCurrent && "bg-surface-sunken")}
                            >
                                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <span
                                        className={cn(
                                            "text-sm break-words",
                                            isCurrent && "font-medium",
                                        )}
                                    >
                                        {location.label}
                                    </span>
                                    <span className="text-xs break-words text-ink-secondary">
                                        {formatPartyLocationPlace(location, i18n.language, t)}
                                    </span>
                                </span>
                                {isCurrent && (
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
                {query.hasNextPage && (
                    <li className="px-2.5 py-1">
                        <button
                            type="button"
                            disabled={query.isFetchingNextPage}
                            onClick={() => void query.fetchNextPage()}
                            className={cn(
                                "min-h-11 cursor-pointer text-left text-sm font-medium underline underline-offset-3 disabled:cursor-wait disabled:opacity-60",
                                "focus-ring",
                            )}
                        >
                            {query.isFetchingNextPage
                                ? t("partyLocations.list.loadingMore")
                                : t("partyLocations.list.loadMore")}
                        </button>
                    </li>
                )}
            </ul>
        );
    }

    return (
        <div className="flex flex-col gap-1">
            {options}
            {canClear && (
                <button
                    type="button"
                    onClick={onClear}
                    className={cn(
                        "mt-1 flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md border-t border-line-subtle px-2.5 text-left text-sm text-ink-secondary hover:bg-surface-sunken",
                        "focus-ring",
                    )}
                >
                    <X aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                    {t("partnerListingSources.defaultLocation.noDefault")}
                </button>
            )}
            <Link
                to="/$lng/partners/locations"
                params={true}
                from="/$lng"
                search={{ organization: operatorPartyId }}
                className={cn(
                    "mt-1 flex min-h-11 items-center justify-between gap-2 border-t border-line-subtle px-2.5 text-meta text-ink-secondary hover:text-ink",
                    "focus-ring",
                )}
            >
                {t(
                    active.length === 0 && !failed && !query.isPending
                        ? "partnerListingSources.defaultLocation.addLocation"
                        : "partnerListingSources.defaultLocation.manageLocations",
                )}
                <ArrowRight aria-hidden="true" className="size-[13px]" strokeWidth={1.8} />
            </Link>
        </div>
    );
}
