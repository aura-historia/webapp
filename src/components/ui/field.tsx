import { type VariantProps, cva } from "class-variance-authority";
import { CircleAlert } from "lucide-react";
import { type ComponentProps, createContext, type ReactNode, useContext, useId } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

/**
 * The design system's form field kit (Aura Historia Design System, "Field"): `Field` lays out the
 * label, the control, a hint and the error; `Input` and `Textarea` are the controls.
 *
 * Accessibility contract, the same for every form:
 * - The label names the control (`for`/`id`); `optional` adds a muted "(optional)" to it.
 * - The hint is always in `aria-describedby`; the error only while it is shown, so it is never
 *   read out before there is one.
 * - `aria-invalid` is `false` until there is an error, then `true`; the label and the field's ring
 *   turn oxblood and the message carries an icon, so the state never rests on colour alone.
 * - Errors are not live regions. After a failed submit, focus moves to the first invalid field
 *   (react-hook-form does this by default), which reads its error.
 */

/** Text fields: 44px (`md`, dashboards and dialogs) or 48px (`lg`, page forms), on either ground. */
const inputVariants = cva(
    "w-full min-w-0 rounded-md border-0 text-[15px] text-ink shadow-field placeholder:text-ink-placeholder focus-ring aria-invalid:shadow-[inset_0_0_0_1.5px_var(--oxblood)] disabled:cursor-not-allowed disabled:opacity-35 pointer-coarse:text-base",
    {
        variants: {
            size: {
                md: "h-11 px-3",
                lg: "h-12 px-3.5",
            },
            /** `surface` on a raised card or dialog, `raised` on the parchment page. */
            ground: {
                surface: "bg-surface",
                raised: "bg-surface-raised",
            },
        },
        defaultVariants: { size: "md", ground: "surface" },
    },
);

const textareaVariants = cva(
    "min-h-[120px] w-full min-w-0 resize-y rounded-md border-0 py-3 text-[15px] leading-[1.55] text-ink shadow-field placeholder:text-ink-placeholder focus-ring aria-invalid:shadow-[inset_0_0_0_1.5px_var(--oxblood)] disabled:cursor-not-allowed disabled:opacity-35 pointer-coarse:text-base",
    {
        variants: {
            size: { md: "px-3", lg: "px-3.5" },
            ground: { surface: "bg-surface", raised: "bg-surface-raised" },
        },
        defaultVariants: { size: "md", ground: "surface" },
    },
);

/** The field label: medium ink, oxblood while its field has an error (`data-error="true"`). */
const FIELD_LABEL_CLASS = "text-meta font-medium text-ink data-[error=true]:text-oxblood";

/** An error message under a field. Prefer `FieldError`, which adds the alert icon. */
const FIELD_ERROR_CLASS = "flex items-start gap-1.5 text-meta leading-[1.4] text-oxblood";

type FieldContextValue = {
    readonly id: string;
    readonly describedBy?: string;
    readonly invalid: boolean;
    readonly required?: boolean;
};

const FieldContext = createContext<FieldContextValue | null>(null);

type FieldProps = {
    readonly label: ReactNode;
    /** The control's id; generated when omitted. */
    readonly id?: string;
    /** Persistent help text under the control. */
    readonly hint?: ReactNode;
    /** The translated error message; the field is invalid while it is set. */
    readonly error?: ReactNode;
    /** Marks the label "(optional)". */
    readonly optional?: boolean;
    /** Sets `aria-required` on the control. */
    readonly required?: boolean;
    readonly className?: string;
    /** An `Input`, `Textarea`, or any control that reads `useFieldControl`. */
    readonly children: ReactNode;
};

function joinIds(...ids: (string | false | null | undefined)[]): string | undefined {
    return ids.filter(Boolean).join(" ") || undefined;
}

function Field({
    label,
    id: idProp,
    hint,
    error,
    optional = false,
    required,
    className,
    children,
}: FieldProps) {
    const { t } = useTranslation();
    const generatedId = useId();
    const id = idProp ?? generatedId;
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const invalid = Boolean(error);

    return (
        <div data-slot="field" className={cn("flex min-w-0 flex-col gap-2", className)}>
            <label
                htmlFor={id}
                data-error={invalid ? "true" : undefined}
                className={FIELD_LABEL_CLASS}
            >
                {label}
                {optional && (
                    <>
                        {" "}
                        <span className="font-normal text-ink-muted">{t("common.optional")}</span>
                    </>
                )}
            </label>
            <FieldContext.Provider
                value={{
                    id,
                    describedBy: joinIds(hint ? hintId : undefined, invalid && errorId),
                    invalid,
                    required,
                }}
            >
                {children}
            </FieldContext.Provider>
            {hint && (
                <p id={hintId} className="text-meta leading-[1.4] text-ink-muted">
                    {hint}
                </p>
            )}
            {invalid && <FieldError id={errorId}>{error}</FieldError>}
        </div>
    );
}

/** An error message: oxblood text after an alert icon. Renders nothing without a message. */
function FieldError({ id, children }: { readonly id?: string; readonly children?: ReactNode }) {
    if (!children) return null;
    return (
        <p id={id} className={FIELD_ERROR_CLASS}>
            <CircleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" strokeWidth={2} />
            <span>{children}</span>
        </p>
    );
}

type ControlProps = {
    readonly id?: string;
    readonly "aria-describedby"?: string;
    readonly "aria-invalid"?: ComponentProps<"input">["aria-invalid"];
    readonly "aria-required"?: ComponentProps<"input">["aria-required"];
};

/**
 * The id and ARIA wiring of the surrounding `Field`, merged with the control's own props. Use it
 * for a control other than `Input` or `Textarea` (a native select, a combobox) inside a `Field`.
 */
function useFieldControl<P extends ControlProps>(props: P): P {
    const field = useContext(FieldContext);
    if (!field) return props;
    return {
        ...props,
        id: props.id ?? field.id,
        "aria-describedby": joinIds(field.describedBy, props["aria-describedby"]),
        "aria-invalid": props["aria-invalid"] ?? field.invalid,
        "aria-required": props["aria-required"] ?? field.required,
    };
}

type InputProps = Omit<ComponentProps<"input">, "size"> & VariantProps<typeof inputVariants>;

function Input({ className, size, ground, ...props }: InputProps) {
    const control = useFieldControl(props);
    return (
        <input
            data-slot="input"
            {...control}
            className={cn(inputVariants({ size, ground }), className)}
        />
    );
}

type TextareaProps = ComponentProps<"textarea"> & VariantProps<typeof textareaVariants>;

function Textarea({ className, size, ground, ...props }: TextareaProps) {
    const control = useFieldControl(props);
    return (
        <textarea
            data-slot="textarea"
            {...control}
            className={cn(textareaVariants({ size, ground }), className)}
        />
    );
}

export {
    Field,
    FieldError,
    FIELD_ERROR_CLASS,
    FIELD_LABEL_CLASS,
    Input,
    inputVariants,
    Textarea,
    textareaVariants,
    useFieldControl,
};
export type { FieldProps, InputProps, TextareaProps };
