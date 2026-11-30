# Shared Components

The shared layer every feature builds from. Before you write a button, a field, a panel, a hook
or a class string, look here; if it is listed, use it. If a second feature needs something that
lives in a feature, move it here (see `docs/architecture-guidelines.md`) instead of importing it
across features or copying it. Keep this list current: add an entry in the change that adds or
promotes a shared module, and remove it in the change that deletes one.

The look of each component is set by the Aura Historia Design System (see
`docs/design-guidelines.md`). Do not restyle a shared component from a feature; change it here,
together with the design system.

## Styling primitives

| Name | Where | Use |
| --- | --- | --- |
| `focus-ring` | Tailwind utility, `src/styles.css` | The brass keyboard focus ring (2px solid `brass`, 3px offset, on `:focus-visible`). Put it on every interactive element. Do not restate the outline utilities or define a `FOCUS_CLASS` constant. |
| `PAGE_COLUMN_CLASS` | `src/lib/ui/layoutClasses.ts` | The page column: content width plus the page gutter. Add the page's own padding with `cn(PAGE_COLUMN_CLASS, "pt-8 pb-24")`. |
| `HATCHED_PLACEHOLDER_CLASS` | `src/lib/ui/layoutClasses.ts` | The hatched ground behind a missing or hidden object photo. |
| `cn` | `src/lib/utils.ts` | Class composition; knows the design-system type styles, radii and shadows, so overrides win. |

## Typography

| Name | Where | Use |
| --- | --- | --- |
| `MonoLabel`, `monoLabelVariants` | `src/components/ui/mono-label.tsx` | Every uppercase mono label: `size` `eyebrow`, `kicker`, `label`, `legend` (default, 10px) or `tag`; `as` for the element; colour from the caller. Never a hand-tuned `font-mono text-[10px] tracking-[…] uppercase`. |

## Actions

| Name | Where | Use |
| --- | --- | --- |
| `Button`, `buttonVariants` | `src/components/ui/button.tsx` | Every pill and icon button. Variants `primary` (ink, one per view), `secondary` (hairline), `danger` (oxblood, confirms a destructive action), `dangerOutline` (opens a destructive confirmation), `ghost`, `link`, `icon` (round, needs an `aria-label`); sizes `xs` 36px, `sm` 40px, `md` 44px (default), `lg` 48px, `xl` 50px. `pending` and `pendingLabel` for work the reader waits for (see "Pending actions" in `docs/design-guidelines.md`). `asChild` gives a router `Link` the look; `buttonVariants({ variant, size })` returns the classes for an element that cannot render `Button`. |
| `CopyTextButton` | `src/components/common/CopyTextButton.tsx` | Copy a text to the clipboard: "Copied" for two seconds, the text selected and an error toast when the clipboard is refused. |
| `ToggleBellIcon` | `src/components/common/ToggleBellIcon.tsx` | The bell of every notification-alert toggle. |

Do not alias `buttonVariants(...)` in a constant: call it where the class is used, or render
`Button`. A constant is kept only where it adds a rule the slice shares, such as the full-width
form buttons in `authStyles.ts`, `accountStyles.ts`, `contentNoticeStyles.ts` and
`oauthConsentStyles.ts`, or the consent banner's minimum width; in new code use `Button`.

## Forms

| Name | Where | Use |
| --- | --- | --- |
| `Field`, `Input`, `Textarea` | `src/components/ui/field.tsx` | Every labelled text field. `Field` takes `label`, `hint`, `error` (translated), `optional` (adds "(optional)") and `required`; `Input` and `Textarea` take `size` (`md` 44px, `lg` 48px) and `ground` (`surface` on a raised card or dialog, `raised` on the parchment page). `Field` wires the id, `aria-describedby` (hint always, error only while shown) and `aria-invalid` into its control. With react-hook-form, spread `register(...)` onto `Input`. |
| `useFieldControl` | `src/components/ui/field.tsx` | Wires another control (a native select, a combobox) into the surrounding `Field`. |
| `FieldError` | `src/components/ui/field.tsx` | An error message outside a `Field` (a radio group, a fieldset): oxblood text after an alert icon. |
| `inputVariants`, `textareaVariants`, `FIELD_LABEL_CLASS`, `FIELD_ERROR_CLASS` | `src/components/ui/field.tsx` | The same looks for markup that cannot use the components yet, such as react-hook-form's `FormControl`, which passes its own id and ARIA. |
| `Checkbox`, `CheckboxCard` | `src/components/ui/checkbox.tsx` | Every checkbox: a native input drawn with `appearance: none` (`.checkbox` in `src/styles.css`), `sm` 14px in filter lists, `md` 18px in forms; `checked="indeterminate"` draws the dash; `register(...)` works on it. `CheckboxCard` adds the label and a description in a field-ringed panel (`ground`, `quiet` for long consents) for settings and consents. Never `accent-oxblood` or a hidden input beside a drawn box. |

Errors are not live regions: after a failed submit, focus moves to the first invalid field (react-hook-form's default), which reads its error. The `react-hook-form-writer` skill shows complete forms built this way.

## Loading

| Name | Where | Use |
| --- | --- | --- |
| `Spinner` | `src/components/ui/spinner.tsx` | A 16px turning circle in the text colour. Decorative by default, beside words that say what is happening (a pending `Button` adds it itself); `label` makes it a polite status when nothing visible does. Still under reduced motion. |
| `Skeleton` | `src/components/ui/skeleton.tsx` | A pulsing placeholder block shaped like the content it stands in for: `tone="sunken"` (default, text, figures, panels) or `tone="image"` (a photo's place); size and radius through `className` (`bg-line-subtle` on the ink ground). Hidden from screen readers: mark the region `aria-busy` once. A whole placeholder card may instead pulse as one around static blocks. |

## Layout and editorial

| Name | Where | Use |
| --- | --- | --- |
| `SectionHeading`, `HEADLINE_COMPONENTS` | `src/components/common/SectionHeading.tsx` | The editorial opener: mono eyebrow, serif headline with its closing phrase in `<em>` (pass `HEADLINE_COMPONENTS` to `<Trans>`), optional intro. |
| `LandingSection` | `src/components/common/LandingSection.tsx` | A full-bleed chapter: ground, gutter, section padding and content column, for landing, marketing and comparison pages. |
| `OnThisPageNav` | `src/components/common/OnThisPageNav.tsx` | The "On this page" row that closes an ink hero. |
| `ListLoaderRow` | `src/components/common/ListLoaderRow.tsx` | The row under every infinite list: spinner while loading, then the oxblood check. |
| `PasswordPolicyChecklist` | `src/components/common/PasswordPolicyChecklist.tsx` | The live password policy under a new-password field. |

## Primitives (`src/components/ui`)

Radix-based primitives restyled to the design system: `dialog`, `alert-dialog`, `drawer` (the
bottom sheet below 768px), `popover`, `dropdown-menu`, `select`, `tooltip`, `collapsible`,
`multi-select`, `tag-input`, `input-otp`, `label`, `form` (react-hook-form bindings), `calendar`,
`carousel`, `timeline`. Floating surfaces share one frame; see "Floating surfaces" in
`docs/design-guidelines.md`.

Still carrying pre-redesign styling, so a redesigned page cannot use them yet (#1424): `badge`,
`progress`, `src/components/typography/H1.tsx`.

## Hooks (`src/hooks/common`)

| Name | Use |
| --- | --- |
| `useClientNow(refreshKey)` | The clock, read after mount and on each refresh key; `null` during server render so markup stays deterministic. |
| `useMediaQuery(query)` | Whether a media query matches; `false` until mounted. Behaviour only; use CSS for layout. |
| `useRetainedDialogValue` | Keeps what a dialog shows while it animates closed, then releases it. |
| `useApiError` | Maps an API error to a translated message. |
| `useTypewriter` | Types and deletes example queries in turn. |

## Helpers (`src/lib`)

| Name | Where | Use |
| --- | --- | --- |
| `CONTACT_EMAIL` | `src/lib/contact.ts` | The public contact address. |
| `outboundLinkRel(affiliate)` | `src/lib/ui/outboundLinkRel.ts` | The `rel` of a link to a provider's site. |
| `keepTouchKeyboardClosed`, `hasFinePointer` | `src/lib/ui/touchKeyboard.ts` | `onOpenAutoFocus` for dialogs whose first field is a text input. |
| `SONNER_TOASTER_PROPS` | `src/lib/ui/sonnerToasterConfig.ts` | The toaster's configuration. |

## Not shared yet

Issue #1424 tracks the components that are still rebuilt per feature. Until they land, reuse the
nearest existing feature component, do not add another copy, and do not invent a shared version
outside that issue's order of work: `StatePanel` /
`ErrorState`, `ConfirmDialog`, `InlineAlert`, `PageHeader` / `SectionNavLayout`,
`useInfiniteScroll`, `ListingImage`, `useCopyToClipboard`, `StatusMark`, `ResponsivePopover`,
the admin `EntityPicker` and `LoadMoreButton`, and `ApiRequestError`.
