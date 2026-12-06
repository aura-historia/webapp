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
 * reduced motion it turns more slowly (`--animate-spin` in src/styles.css) instead of stopping.
 */
function Spinner({ label, className, ...props }: SpinnerProps) {
    const icon = (
        <LoaderCircle
            data-slot="spinner"
            aria-hidden="true"
            strokeWidth={1.8}
            className={cn("size-4 shrink-0 animate-spin", className)}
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
