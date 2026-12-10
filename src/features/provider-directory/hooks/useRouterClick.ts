import { useNavigate } from "@tanstack/react-router";
import { type MouseEvent, useCallback } from "react";

/**
 * Sends an unmodified primary click on a plain link through the router; a modified or middle
 * click keeps the browser's behaviour (a new tab). For links built as strings, such as the
 * coverage map's country links and the directory's country list.
 */
export function useRouterClick() {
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
