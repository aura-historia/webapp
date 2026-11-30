import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Info, Lock, MapPin } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { HEADLINE_COMPONENTS } from "@/components/common/SectionHeading.tsx";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import { PartnerPageHeader } from "@/features/partner/common/components/PartnerPageHeader.tsx";
import { PartnerStatePanel } from "@/features/partner/common/components/PartnerStatePanel.tsx";
import { PartyLocationWorkspace } from "@/features/party-locations/components/PartyLocationWorkspace.tsx";
import { useManagedParties } from "../api/useManagedParties.ts";
import { PartnerLocationsPublicNote } from "../components/PartnerLocationsPublicNote.tsx";
import { PartnerOrganizationBar } from "../components/PartnerOrganizationBar.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";

const SKELETON_CLASS = "animate-pulse bg-surface-sunken motion-reduce:animate-none";

/**
 * The partner dashboard's Locations section (`/partners/locations`, boards "Partner dashboard ·
 * Locations"): the business locations of the organizations the viewer manages through a
 * partnership membership or a location grant. `?organization=` chooses one; without it the first
 * listed is shown. The list of organizations is context only; the location endpoints decide
 * access, and once they refuse it nothing loaded for that organization stays on the page.
 */
export function PartnerLocationsPage() {
    const { t } = useTranslation();
    const { organization } = useSearch({ from: "/$lng/_auth/partners/locations" });
    const navigate = useNavigate({ from: "/$lng/partners/locations" });
    const { user, isResolved } = useResolvedAuth();
    const managed = useManagedParties(user?.userId);
    // Remounts the workspace when the user returns after access ended, so it reads again.
    const [attempt, setAttempt] = useState(0);

    const partyId = organization ?? managed.parties[0]?.partyId;
    const party = managed.parties.find((candidate) => candidate.partyId === partyId);
    const canSwitch =
        managed.parties.length > 1 ||
        managed.hasMore ||
        (party === undefined && managed.parties.length > 0);

    const switchTo = (next: string) =>
        void navigate({ search: { organization: next }, replace: false });

    const backToOrganizations = () => {
        managed.retry();
        setAttempt((value) => value + 1);
        void navigate({ search: {}, replace: true });
    };

    let content: ReactNode;
    if (!isResolved || !user || managed.isPending) {
        content = <LocationsSkeleton />;
    } else if (managed.isError) {
        content = (
            <PartnerStatePanel
                tone="error"
                titleKey="partnerLocations.loadErrorHeading"
                description={t("partnerLocations.loadError")}
            >
                <button
                    type="button"
                    className={buttonVariants({ variant: "secondary" })}
                    onClick={managed.retry}
                >
                    {t("partnerDashboard.tryAgain")}
                </button>
            </PartnerStatePanel>
        );
    } else if (!partyId) {
        content = (
            <PartnerStatePanel
                tone="empty"
                icon={MapPin}
                titleKey="partnerLocations.emptyHeading"
                description={t("partnerLocations.emptyDescription")}
            >
                <Link
                    to="/$lng/partners/applications"
                    params={true}
                    from="/$lng"
                    className={buttonVariants({ variant: "secondary" })}
                >
                    {t("partnerLocations.viewApplications")}
                </Link>
            </PartnerStatePanel>
        );
    } else {
        content = (
            <>
                <PartyLocationWorkspace
                    key={`${partyId}:${attempt}`}
                    scope={{ viewerCacheKey: user.userId, partyId }}
                    organizationName={party?.name}
                    renderHeader={({ openCreate, accessLost }) => (
                        <PartnerOrganizationBar
                            partyId={partyId}
                            party={party}
                            managed={managed}
                            canSwitch={canSwitch}
                            onSwitch={switchTo}
                            onAdd={openCreate}
                            addDisabled={accessLost}
                        />
                    )}
                    intro={<PartnerLocationsPublicNote />}
                    empty={<NoLocations />}
                    accessLost={
                        <PartnerStatePanel
                            tone="error"
                            icon={Lock}
                            titleKey="partnerLocations.accessEndedHeading"
                            description={t("partnerLocations.accessEndedDescription")}
                        >
                            <button
                                type="button"
                                className={buttonVariants({ variant: "secondary" })}
                                onClick={backToOrganizations}
                            >
                                {t("partnerLocations.backToOrganizations")}
                            </button>
                        </PartnerStatePanel>
                    }
                />
                <p className="flex max-w-[680px] items-start gap-3 text-meta text-ink-muted">
                    <Info
                        aria-hidden="true"
                        className="mt-0.5 size-[15px] shrink-0"
                        strokeWidth={1.8}
                    />
                    {t("partnerLocations.accessNote")}
                </p>
            </>
        );
    }

    return (
        <>
            <PartnerPageHeader
                titleKey="partnerLocations.heading"
                lead={t("partnerLocations.lead")}
            />
            {content}
        </>
    );
}

function NoLocations() {
    const { t } = useTranslation();
    return (
        <div className="flex flex-col items-center gap-3 rounded-panel px-8 py-10 text-center shadow-ring">
            <h3 className="font-serif text-[26px] leading-[1.15] font-normal [&_em]:italic">
                <Trans
                    i18nKey="partnerLocations.noLocationsHeading"
                    components={HEADLINE_COMPONENTS}
                />
            </h3>
            <p className="max-w-[420px] text-sm leading-relaxed text-ink-secondary">
                {t("partnerLocations.noLocationsDescription")}
            </p>
        </div>
    );
}

function LocationsSkeleton() {
    const { t } = useTranslation();
    return (
        <div aria-busy="true" className="flex flex-col gap-6">
            <output className="sr-only">{t("partnerLocations.loading")}</output>
            <div className="flex items-center gap-4 rounded-panel bg-surface-raised p-5 shadow-ring sm:px-6 sm:py-[22px]">
                <span className="size-13 shrink-0 animate-pulse rounded-thumb bg-image-ground motion-reduce:animate-none" />
                <span className="flex flex-1 flex-col gap-2">
                    <span className={`${SKELETON_CLASS} h-2.5 w-24 rounded-xs`} />
                    <span className={`${SKELETON_CLASS} h-[22px] w-3/5 rounded-xs`} />
                </span>
            </div>
            <PartnerLocationsPublicNote />
            <div className="grid gap-4 md:grid-cols-2">
                <span className={`${SKELETON_CLASS} h-72 rounded-panel`} />
                <span className={`${SKELETON_CLASS} h-72 rounded-panel`} />
            </div>
        </div>
    );
}
