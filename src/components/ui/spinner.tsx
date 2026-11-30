import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type SpinnerProps = Omit<ComponentProps<"svg">, "children"> & {
    /**
     * Announces the wait to screen readers ("Loading listings…"). Leave it out when visible text
     * already says what is happening, as in a pending button: then the spinner is decorative.
     */
    readonly label?: string;
};

/**
 * The design system's Spinner: a 16px open circle at the 1.8 stroke, in the text colour, turning
 * while work runs. Decorative by default; with `label` it becomes a polite status message. Under
 * reduced motion it holds still, so the words beside it carry the state.
 */
function Spinner({ label, className, ...props }: SpinnerProps) {
    const icon = (
        <LoaderCircle
            data-slot="spinner"
            aria-hidden="true"
            strokeWidth={1.8}
            className={cn("size-4 shrink-0 animate-spin motion-reduce:animate-none", className)}
            {...props}
        />
    );
    if (label === undefined) return icon;
    return (
        <span role="status" className="inline-flex items-center">
            {icon}
            <span className="sr-only">{label}</span>
        </span>
    );
}

export { Spinner };
export type { SpinnerProps };
