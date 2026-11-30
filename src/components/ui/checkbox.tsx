import { type VariantProps, cva } from "class-variance-authority";
import { type ComponentProps, type ReactNode, type Ref, useCallback, useId } from "react";

import { cn } from "@/lib/utils";

/**
 * The design system's Checkbox (Aura Historia Design System, "Checkbox"): a native checkbox
 * (`.checkbox` in `src/styles.css`) at 14px (`sm`, filter lists) or 18px (`md`, forms and panels).
 * It keeps every native behaviour: `register(...)` from react-hook-form works on it as on an input.
 */
const checkboxVariants = cva("checkbox focus-ring", {
    variants: {
        size: {
            sm: "size-3.5 rounded-[3px] text-[14px]",
            md: "size-[18px] text-[18px]",
        },
    },
    defaultVariants: { size: "md" },
});

type CheckboxProps = Omit<ComponentProps<"input">, "type" | "size" | "checked"> &
    VariantProps<typeof checkboxVariants> & {
        /** Controlled state; `"indeterminate"` draws the dash (a partly selected group). */
        readonly checked?: boolean | "indeterminate";
        /** Called with the new checked state; `onChange` still receives the native event. */
        readonly onCheckedChange?: (checked: boolean) => void;
    };

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
    if (typeof ref === "function") ref(value);
    else if (ref) (ref as { current: T | null }).current = value;
}

function Checkbox({
    className,
    size,
    checked,
    onCheckedChange,
    onChange,
    ref,
    ...props
}: CheckboxProps) {
    const indeterminate = checked === "indeterminate";
    // `indeterminate` exists only as a DOM property, so it is set on the element itself.
    const setRef = useCallback(
        (node: HTMLInputElement | null) => {
            if (node) node.indeterminate = indeterminate;
            assignRef(ref, node);
        },
        [indeterminate, ref],
    );

    return (
        <input
            data-slot="checkbox"
            type="checkbox"
            ref={setRef}
            checked={checked === undefined ? undefined : checked === true}
            onChange={(event) => {
                onChange?.(event);
                onCheckedChange?.(event.target.checked);
            }}
            className={cn(checkboxVariants({ size }), className)}
            {...props}
        />
    );
}

type CheckboxCardProps = Omit<CheckboxProps, "size"> & {
    readonly label: ReactNode;
    readonly description?: ReactNode;
    /** `surface` on a raised card or dialog, `raised` on the parchment page. */
    readonly ground?: "surface" | "raised";
    /** Sets the label in regular weight, for long statements such as consents. */
    readonly quiet?: boolean;
    readonly cardClassName?: string;
};

/**
 * A checkbox with its label and an optional description in a field-ringed panel; the whole panel
 * is the click target. The label names the checkbox and the description describes it.
 */
function CheckboxCard({
    label,
    description,
    ground = "surface",
    quiet = false,
    cardClassName,
    className,
    ...props
}: CheckboxCardProps) {
    const labelId = useId();
    const descriptionId = useId();
    return (
        <label
            data-slot="checkbox-card"
            className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg p-4 shadow-field has-disabled:cursor-not-allowed has-disabled:opacity-35 has-[[aria-invalid=true]]:shadow-[inset_0_0_0_1.5px_var(--oxblood)]",
                ground === "raised" ? "bg-surface-raised" : "bg-surface",
                cardClassName,
            )}
        >
            <Checkbox
                {...props}
                aria-labelledby={labelId}
                aria-describedby={
                    cn(description !== undefined && descriptionId, props["aria-describedby"]) ||
                    undefined
                }
                className={cn("mt-0.5 disabled:opacity-100", className)}
            />
            <span className="flex min-w-0 flex-col gap-1.5">
                <span
                    id={labelId}
                    className={cn(
                        "text-body-sm text-ink",
                        quiet ? "leading-normal" : "leading-[1.4] font-medium",
                    )}
                >
                    {label}
                </span>
                {description !== undefined && (
                    <span
                        id={descriptionId}
                        className="text-meta leading-[1.55] text-ink-secondary wrap-anywhere"
                    >
                        {description}
                    </span>
                )}
            </span>
        </label>
    );
}

export { Checkbox, CheckboxCard, checkboxVariants };
export type { CheckboxCardProps, CheckboxProps };
