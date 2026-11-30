import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";
import { ADMIN_PAGE_SECTION_TITLE_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import { cn } from "@/lib/utils.ts";
import type { PartyLocation } from "@/data/internal/geography/PartyLocation.ts";
import {
    PartyLocationRequestError,
    type PartyLocationScope,
    usePartyLocationList,
} from "../api/usePartyLocations.ts";
import { PartyLocationCard } from "./PartyLocationCard.tsx";
import {
    PartyLocationEditorDialog,
    type PartyLocationEditorIntent,
} from "./PartyLocationEditorDialog.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";

/** What a page's own header needs from the workspace. */
export type PartyLocationWorkspaceHeader = {
    readonly openCreate: () => void;
    /** Access was refused; creating is not offered. */
    readonly accessLost: boolean;
};

/**
 * Every business location of one Party, active and retired, with all details and actions in
 * place; creating, correcting and relocating open the editor. Callers own the entry point and
 * authorization context; every read and write is authorized by the backend.
 *
 * The organization page uses the default heading; the partner dashboard passes its own `renderHeader`,
 * `intro`, `empty` and `accessLost` parts (boards "Admin · Organization" and "Partner dashboard ·
 * Locations").
 */
export function PartyLocationWorkspace({
    scope,
    organizationName,
    showLocationIds = false,
    renderHeader,
    intro,
    empty,
    accessLost: accessLostState,
}: {
    readonly scope: PartyLocationScope;
    /** Names the organization in the editor. */
    readonly organizationName?: string;
    readonly showLocationIds?: boolean;
    /** Replaces the default heading and Add location button. */
    readonly renderHeader?: (props: PartyLocationWorkspaceHeader) => ReactNode;
    /** Shown between the header and the locations. */
    readonly intro?: ReactNode;
    /** Replaces the default empty line. */
    readonly empty?: ReactNode;
    /** Replaces the whole workspace once access is refused, so nothing loaded stays visible. */
    readonly accessLost?: ReactNode;
}) {
    const { t } = useTranslation();
    const query = usePartyLocationList(scope);
    const [editor, setEditor] = useState<{
        readonly intent: PartyLocationEditorIntent;
        readonly key: number;
    }>();
    const [editorOpen, setEditorOpen] = useState(false);
    const accessLost = query.error instanceof PartyLocationRequestError && query.error.isAccessLoss;
    // Lost access hides previously loaded protected content instead of showing it beside the error.
    const locations = accessLost ? [] : (query.data?.pages.flatMap((page) => page.items) ?? []);
    const editedId =
        editor && editor.intent.kind !== "create" ? editor.intent.location.id : undefined;
    const current = locations.find((location) => location.id === editedId);

    if (accessLost && accessLostState) return accessLostState;

    const openEditor = (intent: PartyLocationEditorIntent) => {
        setEditor((previous) => ({ intent, key: (previous?.key ?? 0) + 1 }));
        setEditorOpen(true);
    };
    const openCreate = () => openEditor({ kind: "create" });
    const correct = (location: PartyLocation) => openEditor({ kind: "correct", location });
    const relocate = (location: PartyLocation) => openEditor({ kind: "relocate", location });

    return (
        <section
            className={cn("flex flex-col", renderHeader ? "gap-6" : "gap-4")}
            aria-labelledby={renderHeader ? undefined : "party-locations-title"}
            aria-label={renderHeader ? t("partyLocations.title") : undefined}
        >
            {renderHeader ? (
                renderHeader({ openCreate, accessLost })
            ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 id="party-locations-title" className={ADMIN_PAGE_SECTION_TITLE_CLASS}>
                        {t("partyLocations.title")}
                    </h2>
                    <button
                        type="button"
                        disabled={accessLost}
                        onClick={openCreate}
                        className={cn(buttonVariants({ variant: "secondary" }), "pr-[18px] pl-3.5")}
                    >
                        <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
                        {t("partyLocations.actions.create")}
                    </button>
                </div>
            )}
            {intro}
            <WorkspaceContent
                scope={scope}
                query={query}
                locations={locations}
                empty={empty}
                showLocationIds={showLocationIds}
                onCorrect={correct}
                onRelocate={relocate}
            />
            {editor && (
                <PartyLocationEditorDialog
                    key={editor.key}
                    scope={scope}
                    intent={editor.intent}
                    current={current}
                    open={editorOpen}
                    onOpenChange={setEditorOpen}
                    organizationName={organizationName}
                />
            )}
        </section>
    );
}

/** The list itself: a read error, the loading skeleton, the empty state or the cards. */
function WorkspaceContent({
    scope,
    query,
    locations,
    empty,
    showLocationIds,
    onCorrect,
    onRelocate,
}: {
    readonly scope: PartyLocationScope;
    readonly query: ReturnType<typeof usePartyLocationList>;
    readonly locations: readonly PartyLocation[];
    readonly empty?: ReactNode;
    readonly showLocationIds: boolean;
    readonly onCorrect: (location: PartyLocation) => void;
    readonly onRelocate: (location: PartyLocation) => void;
}) {
    const { t } = useTranslation();
    if (query.error && locations.length === 0) {
        return (
            <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-panel p-5 shadow-ring"
            >
                <p className="text-sm text-oxblood">{query.error.message}</p>
                <button
                    type="button"
                    onClick={() => query.refetch()}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                    <span className="text-box-cap">{t("partyLocations.actions.retry")}</span>
                </button>
            </div>
        );
    }
    if (query.isPending) {
        return (
            <div aria-busy="true" className="grid gap-4 md:grid-cols-2">
                <output className="sr-only">{t("partyLocations.list.loading")}</output>
                {[0, 1].map((index) => (
                    <Skeleton key={index} className="h-72 rounded-panel" />
                ))}
            </div>
        );
    }
    if (locations.length === 0) {
        return (
            empty ?? (
                <p className="rounded-panel px-5 py-8 text-center text-sm text-ink-secondary shadow-ring">
                    {t("partyLocations.list.empty")}
                </p>
            )
        );
    }
    return (
        <>
            <ul className="grid gap-4 md:grid-cols-2" aria-label={t("partyLocations.title")}>
                {locations.map((location) => (
                    <li key={location.id} className="min-w-0">
                        <PartyLocationCard
                            scope={scope}
                            location={location}
                            onCorrect={onCorrect}
                            onRelocate={onRelocate}
                            showLocationId={showLocationIds}
                        />
                    </li>
                ))}
            </ul>
            {query.error && (
                <p role="alert" className="text-meta text-oxblood">
                    {query.error.message}
                </p>
            )}
            {query.hasNextPage && (
                <button
                    type="button"
                    disabled={query.isFetchingNextPage}
                    onClick={() => query.fetchNextPage()}
                    className={cn(buttonVariants({ variant: "secondary" }), "self-center")}
                >
                    {query.isFetchingNextPage
                        ? t("partyLocations.list.loadingMore")
                        : t("partyLocations.list.loadMore")}
                </button>
            )}
        </>
    );
}
