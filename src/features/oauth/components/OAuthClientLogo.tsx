import { ShieldCheck } from "lucide-react";
import { useState } from "react";

interface OAuthClientLogoProps {
    /** An HTTPS logo address, or `undefined` when the client has none to show. */
    readonly src: string | undefined;
    readonly alt: string;
}

/**
 * A client's logo, or the shield when it has none or the image does not load, so a dead address
 * never leaves the browser's broken-image icon on the consent card. The logo is self-asserted by
 * the client and lives on a host of its choosing, so the request carries no `Referer`.
 *
 * The card renders only after its metadata has loaded in the browser, so an `error` event cannot
 * be missed before hydration.
 */
export function OAuthClientLogo({ src, alt }: OAuthClientLogoProps) {
    // Keyed by address so a reused component does not carry one logo's failure over to the next.
    const [failedSrc, setFailedSrc] = useState<string>();

    if (!src || failedSrc === src) {
        return <ShieldCheck className="size-7" strokeWidth={1.6} aria-hidden="true" />;
    }

    return (
        <img
            src={src}
            alt={alt}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(src)}
            className="size-full object-cover"
        />
    );
}
