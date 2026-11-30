---
name: react-hook-form-writer
description: Write and refactor React forms in the Aura Historia webapp using react-hook-form with Zod validation and the shared field kit (Field, Input, Textarea, Button). Use when creating new form components, converting existing forms to react-hook-form, or implementing form validation patterns.
---

# React Hook Form Writer

This skill helps you write new forms and refactor existing forms to use react-hook-form following project best practices.

Forms are built from the shared layer (`docs/shared-components.md`): `Field`, `Input` and `Textarea`
from `src/components/ui/field.tsx`, and `Button` from `src/components/ui/button.tsx`. Do not write a
local `TextField` wrapper, a `FIELD_CLASS` constant or a hand-styled `<input>`: `Field` already wires
the label, hint, error, `aria-invalid` and `aria-describedby`, the same way in every form.

## When to Use

- Creating new form components from scratch
- Converting existing forms to react-hook-form
- Adding validation to forms
- Implementing complex form patterns (nested forms, field arrays, multi-step)

## Core Principles

### 1. Always Use Zod for Validation

Define schemas with Zod and integrate via `zodResolver`:

```typescript
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

// Messages are translation keys, added to every locale (de, en, es, fr, it); the form translates
// them with t(). Never show raw Zod diagnostics.
const formSchema = z.object({
  name: z.string().trim().min(1, { message: "partyForm.validation.nameRequired" }),
  email: z.string().trim().pipe(z.email("partyForm.validation.invalidEmail")),
  age: z.number().min(18, { message: "partyForm.validation.tooYoung" }),
});

type FormValues = z.infer<typeof formSchema>;

const form = useForm<FormValues>({
  resolver: zodResolver(formSchema),
  defaultValues: {
    name: "",
    email: "",
    age: 18,
  },
});
```

### 2. Prefer useController Over Controller

Use `useController` hook for better composability in custom field components:

```typescript
// Good: useController for a controlled third-party control, inside the shared Field
function RoleField({ control }: { control: Control<FormValues> }) {
  const { t } = useTranslation();
  const { field, fieldState } = useController({ name: "role", control });
  const error = fieldState.error?.message;

  return (
    <Field label={t("partyForm.fields.role")} error={error ? t(error) : undefined}>
      <RoleSelect value={field.value} onValueChange={field.onChange} />
    </Field>
  );
}

// RoleSelect calls useFieldControl(props) so the Field's id and ARIA reach its trigger.

// Avoid: Controller component (less composable)
<Controller
  name="name"
  control={control}
  render={({ field }) => <input {...field} />}
/>
```

### 3. Uncontrolled by Default

Leverage react-hook-form's uncontrolled approach for native inputs:

```typescript
// Good: Uncontrolled with register, on the shared Input inside a Field
<Field label={t("partyForm.fields.name")} error={fieldError("name")}>
  <Input autoComplete="organization" {...register("name")} />
</Field>

// Only use Controller/useController for third-party controlled components
// (e.g., shadcn Select, custom date pickers, rich text editors)
```

### 4. Use field.onChange for User Interactions, setValue for Programmatic Updates

When working with `useController`, use `field.onChange` for user interactions:

```typescript
// Good: field.onChange for user interactions
const { field } = useController({ name: "status", control });

<Select onValueChange={field.onChange} value={field.value}>
  {options.map((opt) => (
    <SelectItem key={opt.value} value={opt.value}>
      {opt.label}
    </SelectItem>
  ))}
</Select>

// Bad: setValue for user interactions (breaks controller lifecycle)
<Select onValueChange={(v) => setValue("status", v)} value={watch("status")}>
```

Use `setValue` (from `useFormContext`) for programmatic updates in effects:

```typescript
// Good: setValue for programmatic initialization
const { setValue } = useFormContext();
const { field } = useController({ name: "status" });

useEffect(() => {
  if (externalData) {
    setValue("status", externalData.defaultStatus); // ✓ programmatic
  }
}, [externalData, setValue]);

const handleUserSelect = (value: string) => {
  field.onChange(value); // ✓ user interaction
};
```

**CRITICAL: Never use field.onChange inside useEffect dependencies**

`useController` returns new field objects on every render. Including them in `useEffect` dependencies while also calling `field.onChange()` inside the effect causes infinite loops:

```typescript
// BAD: Infinite loop - field objects change every render
const { field } = useController({ name: "status" });

useEffect(() => {
  field.onChange(defaultValue); // Triggers re-render
}, [field, defaultValue]); // field changes → effect runs → onChange → re-render → repeat

// GOOD: Use setValue (stable) for programmatic updates in effects
const { setValue } = useFormContext();
const { field } = useController({ name: "status" });

useEffect(() => {
  setValue("status", defaultValue); // setValue is stable
}, [defaultValue, setValue]);

// User interactions still use field.onChange
const handleSelect = (value: string) => {
  field.onChange(value);
};
```

**Summary:**
- `field.onChange` → user interaction handlers (onClick, onSelect, etc.)
- `setValue` → programmatic updates in useEffect or callbacks based on external data

### 5. Always Provide Default Values

Always provide `defaultValues` in `useForm` for all fields:

```typescript
// Good: All fields have defaults
const form = useForm<FormValues>({
  resolver: zodResolver(formSchema),
  defaultValues: {
    name: "",
    email: "",
    items: [],
    settings: {
      notifications: true,
      theme: "light",
    },
  },
});

// Bad: Missing defaultValues causes controlled/uncontrolled warnings
const form = useForm<FormValues>({
  resolver: zodResolver(formSchema),
});
```

### 6. Watch Specific Fields Only

Never use `watch()` without parameters:

```typescript
// Good: Watch specific fields
const selectedType = watch("type");
const [name, email] = watch(["name", "email"]);

// Bad: Watches everything, causes unnecessary re-renders
const allValues = watch();
```

### 7. Use Dot Notation for Nested Fields

```typescript
const schema = z.object({
  user: z.object({
    profile: z.object({
      firstName: z.string(),
      lastName: z.string(),
    }),
  }),
});

// Access nested fields with dot notation
<input {...register("user.profile.firstName")} />
```

### 8. Use useFieldArray for Dynamic Lists

```typescript
const { fields, append, remove } = useFieldArray({
  control,
  name: "items",
});

return (
  <div>
    {fields.map((field, index) => (
      <div key={field.id}>
        <input {...register(`items.${index}.name`)} />
        <button type="button" onClick={() => remove(index)}>
          Remove
        </button>
      </div>
    ))}
    <button type="button" onClick={() => append({ name: "" })}>
      Add Item
    </button>
  </div>
);
```

### 9. Proper Form Submission

```typescript
const onSubmit = async (data: FormValues) => {
  try {
    await submitToApi(data);
  } catch (error) {
    // Handle API errors, optionally set form errors
    form.setError("root", { message: "Submission failed" });
  }
};

// noValidate: react-hook-form validates, and on a failed submit it focuses the first invalid
// field (shouldFocusError, on by default), which reads its error. Keep that behaviour.
<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
  {/* fields */}
  {form.formState.errors.root && (
    <p role="alert">{form.formState.errors.root.message}</p>
  )}
  {/* Don't disable submit to block validation; let the reader submit and see the errors. */}
  <Button
    type="submit"
    size="lg"
    pending={form.formState.isSubmitting}
    pendingLabel={t("partyForm.saving")}
  >
    {t("partyForm.save")}
  </Button>
</form>
```

The server alert (`errors.root`) is announced with `role="alert"` because it appears after the
request, away from any field. Field errors are not live regions.

### 10. Reset Forms Correctly

```typescript
// Good: Reset with new values
form.reset({
  name: "New Name",
  email: "new@email.com",
});

// Good: Reset to default values
form.reset();

// Bad: Manual field clearing
setValue("name", "");
setValue("email", "");
```

### 11. Sub-form Validation with trigger()

```typescript
// Validate specific fields (useful for multi-step forms)
const isStepValid = await form.trigger(["name", "email"]);

if (isStepValid) {
  goToNextStep();
}
```

### 12. Error Display Pattern

```typescript
// Translate the message key and hand it to Field; Field shows it under the control with the
// alert icon, turns the label and ring oxblood, sets aria-invalid and adds the message to
// aria-describedby only while it is shown.
const { t } = useTranslation();
const fieldError = (name: keyof FormValues) => {
  const message = form.formState.errors[name]?.message;
  return message ? t(message) : undefined;
};

<Field label={t("partyForm.fields.email")} hint={t("partyForm.hints.email")} error={fieldError("email")} optional>
  <Input type="email" autoComplete="email" {...register("email")} />
</Field>
```

- `optional` marks a field that may stay empty ("(optional)"); `required` sets `aria-required`.
- `size="lg"` (48px) in page forms, the default `md` (44px) in dialogs and dashboards; match the
  form's buttons. `ground="raised"` when the form sits on the parchment page.
- An error outside a single control (a radio group, a fieldset) uses `FieldError`.

## Complete Example

```typescript
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Button } from "@/components/ui/button.tsx";
import { Field, FieldError, Input, useFieldControl } from "@/components/ui/field.tsx";

const schema = z.object({
  name: z.string().trim().min(1, { message: "partyForm.validation.nameRequired" }),
  email: z.string().trim().pipe(z.union([z.literal(""), z.email("partyForm.validation.invalidEmail")])),
  role: z.enum(["admin", "user", "guest"]),
  tags: z.array(z.object({ value: z.string().trim().min(1, { message: "partyForm.validation.tagRequired" }) })),
});

type FormValues = z.infer<typeof schema>;

function PartyForm({ onSave }: { readonly onSave: (values: FormValues) => Promise<void> }) {
  const { t } = useTranslation();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", role: "user", tags: [] },
  });
  const { errors, isSubmitting } = form.formState;
  const message = (key?: string) => (key ? t(key) : undefined);

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "tags" });

  const submit = async (values: FormValues) => {
    try {
      await onSave(values);
    } catch {
      form.setError("root", { message: t("partyForm.saveFailed") });
    }
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-5">
      <Field label={t("partyForm.fields.name")} error={message(errors.name?.message)} required>
        <Input autoComplete="organization" {...form.register("name")} />
      </Field>

      <Field label={t("partyForm.fields.email")} error={message(errors.email?.message)} optional>
        <Input type="email" autoComplete="email" {...form.register("email")} />
      </Field>

      <Field label={t("partyForm.fields.role")}>
        <RoleSelect {...form.register("role")} />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-meta font-medium text-ink">{t("partyForm.fields.tags")}</legend>
        {fields.map((field, index) => (
          <div key={field.id} className="flex items-start gap-2">
            <Field
              label={t("partyForm.fields.tag", { number: index + 1 })}
              error={message(errors.tags?.[index]?.value?.message)}
              className="flex-1"
            >
              <Input {...form.register(`tags.${index}.value`)} />
            </Field>
            <Button
              variant="icon"
              aria-label={t("partyForm.removeTag", { number: index + 1 })}
              onClick={() => remove(index)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button variant="secondary" size="sm" className="self-start" onClick={() => append({ value: "" })}>
          {t("partyForm.addTag")}
        </Button>
      </fieldset>

      {errors.root && <p role="alert">{errors.root.message}</p>}

      <Button type="submit" pending={isSubmitting} pendingLabel={t("partyForm.saving")}>
        {t("partyForm.save")}
      </Button>
    </form>
  );
}

// A native select inside a Field: useFieldControl passes the Field's id and ARIA to it.
function RoleSelect(props: React.ComponentProps<"select">) {
  const { t } = useTranslation();
  const control = useFieldControl(props);
  return (
    <select {...control}>
      <option value="admin">{t("partyForm.roles.admin")}</option>
      <option value="user">{t("partyForm.roles.user")}</option>
      <option value="guest">{t("partyForm.roles.guest")}</option>
    </select>
  );
}
```

## Refactoring Checklist

When refactoring existing forms to react-hook-form:

1. [ ] Define Zod schema matching existing validation, with translation keys as messages (in every locale)
2. [ ] Set up useForm with zodResolver and defaultValues
3. [ ] Replace controlled inputs with register() where possible
4. [ ] Use useController for third-party controlled components
5. [ ] Replace manual state management with form state
6. [ ] Convert submit handlers to use handleSubmit
7. [ ] Show errors through `Field` (`error={t(message)}`), not hand-written spans; drop any local field wrapper or `*_CLASS` constant
8. [ ] Use `Button` with `pending` for the submit button, and `<form noValidate>` so react-hook-form focuses the first invalid field
9. [ ] Replace manual arrays with useFieldArray
10. [ ] Remove unnecessary useState for form values
