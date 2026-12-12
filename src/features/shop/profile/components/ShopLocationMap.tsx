import { Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { useCallback, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import type { GeographicPoint } from "@/data/internal/geography/GeographicPosition.ts";
import type { PartyLocationRole } from "@/data/internal/geography/PartyLocation.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { googleMapsEmbedUrl } from "@/features/shop/profile/lib/shopLocationMap.ts";
import { cn } from "@/lib/utils.ts";

const HEADING_ID = "shop-location-map-heading";

const TEXT_LINK_CLASS = cn(
    "underline decoration-line-strong underline-offset-3 transition-colors hover:text-oxblood hover:decoration-oxblood",
    "focus-ring",
);

type ShopLocationMapProps = {
    /** The provider's site (the profile's `location.point`). */
    readonly point: GeographicPoint;
    /** The site's roles: business premises are labelled as such, any other site as the location. */
    readonly roles: readonly PartyLocationRole[];
    readonly embedKey: string;
    readonly providerName: string;
};

/**
 * "Business premises" or "Location" (Redesign, "Provider · Location map"): a fixed section between
 * the header and the listings with a Google Maps embed of the provider's site.
 *
 * Nothing is requested from Google before the visitor allows external maps: the server markup,
 * and every visitor without that consent, get a placeholder whose "Load map" saves the same
 * consent as the banner (`externalMapConsent`). A visitor who has allowed it gets the map in the
 * server markup already: the server reads the consent from the preferences cookie and hands the
 * same value to the first client render, so both agree and the map never waits for hydration.
 * The frame keeps its height in every state. The embed carries Google's own link to the larger map, so the section adds none.
 */
export function ShopLocationMap({ point, roles, embedKey, providerName }: ShopLocationMapProps) {
    const { t } = useTranslation();
    const { preferences, updatePreferences } = useUserPreferences();
    // "Load map" replaces itself with the map: focus follows to the frame, so keyboard and screen
    // reader users keep their place and hear the map's title.
    const [allowedHere, setAllowedHere] = useState(false);
    const showMap = preferences.externalMapConsent === true;

    return (
        <section
            aria-labelledby={HEADING_ID}
            data-testid="shop-location-map"
            className="flex flex-col gap-3 pt-5 md:pt-7"
        >
            <MonoLabel as="h2" id={HEADING_ID} size="label" className="text-ink-muted">
                {t(
                    roles.includes("BUSINESS_PREMISES")
                        ? "shop.location.map.heading"
                        : "shop.location.map.headingSite",
                )}
            </MonoLabel>

            <div className="relative h-60 overflow-hidden rounded-panel bg-surface-raised shadow-ring md:h-80">
                {showMap ? (
                    <MapFrame
                        point={point}
                        embedKey={embedKey}
                        providerName={providerName}
                        focusOnMount={allowedHere}
                    />
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center md:p-8">
                        <span
                            aria-hidden="true"
                            className="inline-flex size-11 flex-none items-center justify-center rounded-full bg-surface text-ink-muted shadow-ring md:size-14"
                        >
                            <MapPin className="size-5.5" strokeWidth={1.7} />
                        </span>
                        <p className="max-w-110 text-meta text-ink-secondary md:text-body-sm">
                            {t("consent.externalMapsDescription")}
                        </p>
                        <Button
                            variant="primary"
                            size="md"
                            onClick={() => {
                                setAllowedHere(true);
                                updatePreferences({ externalMapConsent: true });
                            }}
                        >
                            {t("shop.location.map.load")}
                        </Button>
                        <p className="max-w-110 text-meta text-ink-muted">
                            <Trans
                                i18nKey="shop.location.map.consentNote"
                                components={{
                                    settings: (
                                        <Link
                                            to="/$lng/consent-settings"
                                            params={true}
                                            from="/$lng"
                                            className={cn("text-ink-secondary", TEXT_LINK_CLASS)}
                                        />
                                    ),
                                }}
                            />
                        </p>
                    </div>
                )}
            </div>

            <p className="text-meta text-ink-muted">{t("shop.location.map.source")}</p>
        </section>
    );
}

type MapFrameProps = {
    readonly point: GeographicPoint;
    readonly embedKey: string;
    readonly providerName: string;
    /** Takes focus when it mounts: it replaced the "Load map" button the visitor pressed. */
    readonly focusOnMount: boolean;
};

/**
 * The Maps Embed API iframe with a pulse until it has loaded. Mounted only with consent, so each
 * time the map comes back (consent withdrawn and given again) it starts unloaded.
 */
function MapFrame({ point, embedKey, providerName, focusOnMount }: MapFrameProps) {
    const { t, i18n } = useTranslation();
    const [loaded, setLoaded] = useState(false);
    const focusFrame = useCallback(
        (frame: HTMLIFrameElement | null) => {
            if (focusOnMount) frame?.focus();
        },
        [focusOnMount],
    );

    return (
        <>
            {!loaded && (
                <div
                    aria-hidden="true"
                    data-testid="shop-location-map-loading"
                    className="absolute inset-0 animate-pulse bg-image-ground motion-reduce:animate-none"
                />
            )}
            <iframe
                ref={focusFrame}
                src={googleMapsEmbedUrl(point, embedKey, i18n.language)}
                title={t("shop.location.map.title", { provider: providerName })}
                loading="lazy"
                allowFullScreen
                onLoad={() => setLoaded(true)}
                className="absolute inset-0 size-full border-0"
            />
        </>
    );
}
