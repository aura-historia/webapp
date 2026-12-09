import { useNavigate } from "@tanstack/react-router";
import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import type { CountryCode } from "@/data/internal/geography/GeographicCodes.ts";
import type { CountryAction } from "@/features/provider-directory/components/coverage-map/CoverageCountryLayer.tsx";

/**
 * How long the mouse rests on a country before the panel shows it, so that crossing countries
 * on the way to the panel's link does not replace the country the reader chose.
 */
export const COVERAGE_HOVER_DELAY_MS = 120;

/** Sends an unmodified primary click through the router; others keep the browser's behaviour. */
function useRouterClick() {
    const navigate = useNavigate();
    return useCallback(
        (event: MouseEvent<Element>, href: string) => {
            if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
            ) {
                return;
            }
            event.preventDefault();
            void navigate({ href });
        },
        [navigate],
    );
}

type Press = {
    readonly country: CountryCode;
    readonly touchLike: boolean;
    readonly wasSelected: boolean;
};

/** Whether a link click ends a first tap, which only shows the country in the panel. */
function isFirstTap(press: Press | undefined, country: CountryCode, event: MouseEvent<Element>) {
    // `detail` is 0 for a click from the keyboard, which always follows the link.
    return event.detail > 0 && press?.country === country && press.touchLike && !press.wasSelected;
}

/**
 * The country the coverage map's panel shows, and what the reader's actions on countries do:
 * a mouse that rests on a country for `COVERAGE_HOVER_DELAY_MS` shows it; a click, tap or
 * keyboard focus shows it at once; a first tap on a linked country only shows it and a second
 * follows the link, while a mouse click or Enter follows it at once. `onAction` is stable, so
 * the country layer does not re-render when the selection changes.
 */
export function useCoverageMapSelection({
    enabled,
    initialCountry,
    defaultCountry,
}: {
    /** False for the teaser, which has no selection. */
    readonly enabled: boolean;
    readonly initialCountry?: CountryCode;
    /** The country shown until the reader picks one. */
    readonly defaultCountry?: CountryCode;
}) {
    const [picked, setPicked] = useState<CountryCode | undefined>(initialCountry);
    const [focusVisible, setFocusVisible] = useState(false);
    const selected = enabled ? (picked ?? defaultCountry) : undefined;
    const routerClick = useRouterClick();
    const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(hoverTimer.current), []);
    const press = useRef<Press>(undefined);

    const pick = (country: CountryCode) => {
        clearTimeout(hoverTimer.current);
        setPicked(country);
    };

    const handleAction = (action: CountryAction) => {
        switch (action.kind) {
            case "hoverStart":
                clearTimeout(hoverTimer.current);
                hoverTimer.current = setTimeout(
                    () => setPicked(action.country),
                    COVERAGE_HOVER_DELAY_MS,
                );
                return;
            case "hoverEnd":
                clearTimeout(hoverTimer.current);
                return;
            case "select":
                pick(action.country);
                return;
            case "pointerDown":
                press.current = {
                    country: action.country,
                    touchLike: action.pointerType !== "mouse",
                    wasSelected: selected === action.country,
                };
                return;
            case "focus":
                pick(action.country);
                setFocusVisible(action.focusVisible);
                return;
            case "blur":
                setFocusVisible(false);
                return;
            case "linkClick": {
                const pressed = press.current;
                press.current = undefined;
                if (isFirstTap(pressed, action.country, action.event)) {
                    action.event.preventDefault();
                    pick(action.country);
                } else {
                    routerClick(action.event, action.href);
                }
                return;
            }
        }
    };
    const latestAction = useRef(handleAction);
    latestAction.current = handleAction;
    const onAction = useCallback((action: CountryAction) => latestAction.current(action), []);

    return { selected, focusVisible, onAction, routerClick };
}
