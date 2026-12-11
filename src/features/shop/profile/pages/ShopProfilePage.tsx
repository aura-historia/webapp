import type { PublicListingSource } from "@/data/internal/shop/PublicListingSource.ts";
import { env } from "@/env.ts";
import { ShopHeader } from "@/features/shop/profile/components/ShopHeader.tsx";
import { ShopLocationMap } from "@/features/shop/profile/components/ShopLocationMap.tsx";
import { shopMapPoint } from "@/features/shop/profile/lib/shopLocationMap.ts";
import { ShopListings } from "@/features/shop/profile/components/ShopListings.tsx";
import { SHOP_PAGE_CLASS } from "@/features/shop/profile/lib/shopStyles.ts";

type ShopProfilePageProps = {
    readonly shop: PublicListingSource;
    /** The active in-page search from the URL; empty for the full list. */
    readonly query: string;
    readonly onQueryChange: (query: string) => void;
};

export function ShopProfilePage({ shop, query, onQueryChange }: ShopProfilePageProps) {
    const embedKey = env.VITE_GOOGLE_MAPS_EMBED_KEY;
    const mapPoint = shopMapPoint(shop.location, embedKey);
    return (
        <div className={SHOP_PAGE_CLASS}>
            <ShopHeader shop={shop} showsMap={mapPoint !== undefined} />
            {/* Between the header and the listings, never after them: the grid loads more on scroll. */}
            {mapPoint && embedKey && (
                <ShopLocationMap
                    point={mapPoint}
                    embedKey={embedKey}
                    providerName={shop.name}
                    attribution={shop.location?.attribution}
                />
            )}
            <ShopListings source={shop} query={query} onQueryChange={onQueryChange} />
        </div>
    );
}
