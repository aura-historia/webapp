import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { OptionPicker, type PickerOption } from "@/components/common/OptionPicker.tsx";
import { cn } from "@/lib/utils.ts";
import { FIELD_ERROR_CLASS, FIELD_LABEL_CLASS } from "@/components/ui/field.tsx";

const PICKER_TRIGGER_CLASS = cn(
    "flex min-h-12 w-full min-w-0 items-center gap-2 rounded-md py-2 pr-3 pl-3.5 text-left text-body text-ink shadow-field data-[state=open]:shadow-[inset_0_0_0_1.5px_var(--ink)]",
    "focus-ring",
);

interface OptionPickerFieldProps {
    readonly label: string;
    readonly placeholder: string;
    readonly value: string | undefined;
    readonly options: readonly PickerOption[];
    readonly onChange: (value: string) => void;
    readonly search?: { label: string; placeholder: string; emptyMessage: string };
    readonly menuClassName?: string;
    /** Trigger fill: `surface` inside a raised card (default), `surface-raised` on the page. */
    readonly ground?: "card" | "page";
    readonly className?: string;
    readonly id?: string;
    readonly disabled?: boolean;
    /** Error message shown under the field; marks the trigger invalid. */
    readonly error?: string;
    /** Help line under the field while there is no error. */
    readonly hint?: string;
    /** Content below the option list (load more). */
    readonly footer?: ReactNode;
}

/** A labelled form field that opens the shared `OptionPicker`, with an error or hint line. */
export function OptionPickerField({
    label,
    placeholder,
    value,
    options,
    onChange,
    search,
    menuClassName,
    ground = "card",
    className,
    id,
    disabled,
    error,
    hint,
    footer,
}: OptionPickerFieldProps) {
    const selected = options.find((option) => option.value === value);
    // A two-line option (an address) shows its second line in the trigger instead of its tag.
    const code = selected?.description
        ? ""
        : [selected?.code, selected?.detail].filter(Boolean).join(" ");
    const messageId = id && (error || hint) ? `${id}-message` : undefined;

    return (
        <div className={cn("flex min-w-0 flex-col gap-2", className)}>
            <span aria-hidden="true" data-error={Boolean(error)} className={FIELD_LABEL_CLASS}>
                {label}
            </span>
            <OptionPicker
                label={label}
                displayValue={selected?.label ?? placeholder}
                value={value ?? ""}
                options={options}
                onChange={onChange}
                search={search}
                triggerId={id}
                disabled={disabled}
                invalid={Boolean(error)}
                describedBy={messageId}
                footer={footer}
                triggerClassName={cn(
                    PICKER_TRIGGER_CLASS,
                    ground === "card" ? "bg-surface" : "bg-surface-raised",
                    "disabled:bg-surface-sunken disabled:text-ink-muted aria-invalid:shadow-[inset_0_0_0_1.5px_var(--oxblood)]",
                )}
                className={menuClassName}
                triggerContent={
                    <>
                        {selected?.description ? (
                            <span className="flex min-w-0 flex-1 flex-col gap-px">
                                <span className="truncate">{selected.label}</span>
                                <span className="truncate text-meta text-ink-muted">
                                    {selected.description}
                                </span>
                            </span>
                        ) : (
                            <span
                                className={cn(
                                    "min-w-0 flex-1 truncate",
                                    !selected && "text-ink-placeholder",
                                )}
                            >
                                {selected?.label ?? placeholder}
                            </span>
                        )}
                        {code && (
                            <span className="shrink-0 font-mono text-tag text-ink-muted uppercase">
                                {code}
                            </span>
                        )}
                        <ChevronDown
                            aria-hidden="true"
                            className="size-3.5 shrink-0 text-ink-muted"
                            strokeWidth={1.8}
                        />
                    </>
                }
            />
            {error ? (
                <p id={messageId} className={FIELD_ERROR_CLASS}>
                    {error}
                </p>
            ) : (
                hint && (
                    <p id={messageId} className="text-meta text-ink-muted">
                        {hint}
                    </p>
                )
            )}
        </div>
    );
}
