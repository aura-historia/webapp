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
| `scroll-fade-x` | Tailwind utility, `src/styles.css` | Edge fades on a row that scrolls sideways with its scrollbar hidden; pair with `ref={observeScrollFade}`. `[--fade-size:var(--page-gutter)]` on a snap rail. |
| `result-card-gap-*` and `data-result-card-grid` | Tailwind utility and attribute, `src/styles.css` | A grid of `SearchResultCard`s: the attribute lets the cards share the grid's rows (subgrid), so titles, prices and footers line up per row; `result-card-gap-7` sets the row spacing in place of `gap-y-7`. A wrapper around a card (a saved-search match) is `data-result-card-wrap`. |
| `PAGE_COLUMN_CLASS` | `src/lib/ui/layoutClasses.ts` | The page column: content width plus the page gutter. Add the page's own padding with `cn(PAGE_COLUMN_CLASS, "pt-8 pb-24")`. |
| `CHAPTER_SPLIT_CLASS`, `CHAPTER_INTRO_CLASS` | `src/lib/ui/layoutClasses.ts` | A chapter opener split in two from 1080px (heading left, intro or action right) and its intro paragraph: press and careers pages. |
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
| `LoadMoreButton` | `src/components/common/LoadMoreButton.tsx` | The secondary pill under a list read page by page (ledgers, pickers, saved addresses): pending while the next page loads, gone once every page is in. Lists that load on scroll use `useInfiniteScroll` and `ListLoaderRow`. |
| `ConfirmDialog` | `src/components/common/ConfirmDialog.tsx` | Every "Are you sure?": title, consequence, the named action (`tone="danger"` for destructive ones), Cancel; locks with `pending` (no Escape, no Cancel, `aria-busy`) and shows a translated `error`. |
| `CopyTextButton` | `src/components/common/CopyTextButton.tsx` | Copy a text to the clipboard: "Copied" for two seconds, the text selected and an error toast when the clipboard is refused. |
| `EmailCopyField` | `src/components/common/EmailCopyField.tsx` | An email address in serif on a raised field, as a mailto link, with `CopyTextButton`: the contact bands of the press and careers pages. |
| `ToggleBellIcon` | `src/components/common/ToggleBellIcon.tsx` | The bell of every notification-alert toggle. |

Do not alias `buttonVariants(...)` in a constant: call it where the class is used, or render
`Button`. A constant is kept only where it adds a rule the slice shares, such as the full-width
form buttons in `accountStyles.ts`, `contentNoticeStyles.ts` and `oauthConsentStyles.ts`, or
the consent banner's minimum width; in new code use `Button` (the sign-in and registration forms
render it with `size="lg"` and `w-full`).

## Forms

| Name | Where | Use |
| --- | --- | --- |
| `Field`, `Input`, `Textarea` | `src/components/ui/field.tsx` | Every labelled text field. `Field` takes `label`, `hint`, `error` (translated), `optional` (adds "(optional)") and `required`; `Input` and `Textarea` take `size` (`md` 44px, `lg` 48px) and `ground` (`surface` on a raised card or dialog, `raised` on the parchment page). `Field` wires the id, `aria-describedby` (hint always, error only while shown) and `aria-invalid` into its control. With react-hook-form, spread `register(...)` onto `Input`. |
| `useFieldControl` | `src/components/ui/field.tsx` | Wires another control (a picker trigger, a combobox) into the surrounding `Field`. |
| `OptionPicker`, `PickerOption` | `src/components/common/OptionPicker.tsx` | Every dropdown choice: a parchment popover anchored to its trigger from 768px, a bottom sheet below, a mono title, an optional search field and a listbox with an oxblood check on the selected row. Options take a mono `code`, a `detail`, a `description` line and `disabled`; `triggerContent` styles the trigger as a field. Never a native `<select>`, whose option list is unthemed. |
| `OptionPickerField` | `src/components/common/OptionPickerField.tsx` | A labelled form field that opens `OptionPicker`, with error and hint lines. |
| `usePreferenceOptions` | `src/features/account-management/hooks/usePreferenceOptions.ts` | The language, currency and unit options in the page language, for `OptionPicker` or `OptionPickerField`. |
| `FieldError` | `src/components/ui/field.tsx` | An error message outside a `Field` (a radio group, a fieldset): oxblood text after an alert icon. |
| `inputVariants`, `textareaVariants`, `FIELD_LABEL_CLASS`, `FIELD_ERROR_CLASS` | `src/components/ui/field.tsx` | The same looks for markup that cannot use the components yet, such as react-hook-form's `FormControl`, which passes its own id and ARIA. |
| `PasswordInput` | `src/components/common/PasswordInput.tsx` | Every password field: a 48px `Input` with a "Show password" toggle that keeps its name and states whether the password shows through `aria-pressed`; `ground` as for `Input`. Works as the direct child of `FormControl`. |
| `Checkbox`, `CheckboxCard` | `src/components/ui/checkbox.tsx` | Every checkbox: a native input drawn with `appearance: none` (`.checkbox` in `src/styles.css`), `sm` 14px in filter lists, `md` 18px in forms; `checked="indeterminate"` draws the dash; `register(...)` works on it. `CheckboxCard` adds the label and a description in a field-ringed panel (`ground`, `quiet` for long consents) for settings and consents. Never `accent-oxblood` or a hidden input beside a drawn box. |
| `Radio` | `src/components/ui/radio.tsx` | Every radio: a native input drawn with `appearance: none` (`.radio` in `src/styles.css`), a hairline circle that becomes an oxblood ring; `sm` 14px, `md` 18px. In an option card the card is the label and the radio carries the focus ring. Never `accent-oxblood`. Segmented controls hide the input instead. |
| `SEARCH_FILTER_NAME_INPUT_PROPS` | `src/features/saved-searches/lib/searchFilterNameInput.ts` | Spread after `field` on every input that names a search filter: its own DOM name, `autoComplete="off"` and the password-manager opt-outs, so autofill does not put the user's own name or email there (#1492). Do the same for any other field whose DOM name or label reads as personal data but is not. |

Errors are not live regions: after a failed submit, focus moves to the first invalid field (react-hook-form's default), which reads its error. The `react-hook-form-writer` skill shows complete forms built this way.

## Loading

| Name | Where | Use |
| --- | --- | --- |
| `Spinner` | `src/components/ui/spinner.tsx` | A 16px turning circle in the text colour. Decorative by default, beside words that say what is happening (a pending `Button` adds it itself); `label` makes it a polite status when nothing visible does. Turns more slowly under reduced motion. |
| `Skeleton` | `src/components/ui/skeleton.tsx` | A pulsing placeholder block shaped like the content it stands in for: `tone="sunken"` (default, text, figures, panels) or `tone="image"` (a photo's place); size and radius through `className` (`bg-line-subtle` on the ink ground). Hidden from screen readers: mark the region `aria-busy` once. A whole placeholder card may instead pulse as one around static blocks. Pulses more slowly under reduced motion. |

## Status and feedback

| Name | Where | Use |
| --- | --- | --- |
| `StatusMark`, `StatusDot` | `src/components/ui/status-mark.tsx` | A state as a dot beside its label: tones `ink`, `brass` (ring), `brassFill`, `hollow`, `hollowInk`, `muted`, `oxblood`, `live`, `dashed`; `sm` 7px, `md` 9px. `StatusDot` alone when the label is set beside it. Not for unread counts, chart legends or timeline nodes. |
| `InlineAlert` | `src/components/ui/inline-alert.tsx` | A message inside a form or panel: `tone` `danger` (default, announced as an alert) or `neutral` (a status); `ground` `surface` on a card or dialog, `raised` on the parchment page; `title`, `description`, `icon` or `leading`, actions as children. Form-level auth errors use it. |
| `StatePanel`, `ErrorState` | `src/components/common/StatePanel.tsx` | The empty or error state of a list or page: icon, serif title, description, actions. `ErrorState` adds "Try again". `alert` announces a fixable problem (a rejected filter) on the neutral disc. |

## Layout and editorial

| Name | Where | Use |
| --- | --- | --- |
| `SectionHeading` | `src/components/common/SectionHeading.tsx` | The editorial opener: upright serif headline with an optional mono eyebrow (context only, never a chapter number or a restatement) (no italic close, no full stop; see "Headings" in `docs/design-guidelines.md`), optional intro. |
| `LandingSection` | `src/components/common/LandingSection.tsx` | A full-bleed chapter: ground, gutter, section padding and content column, for landing, marketing and comparison pages. |
| `PageHeader`, `BackLink`, `PAGE_TITLE_CLASS` | `src/components/common/PageHeader.tsx` | A dashboard page's title, lead, action and view switch; `BackLink` is the "← Back to …" router link. |
| `SectionNavLayout`, `SectionNavRailLink`, `SectionNavMenu`, `SectionNavMenuLink` | `src/components/common/SectionNav.tsx` | The admin and partner shells: a rail of sections from 1024px, a section menu above the content below. |
| `ResponsivePopover`, `POPOVER_MIN_WIDTH_QUERY` | `src/components/common/ResponsivePopover.tsx` | Every popover, picker and info panel that becomes a bottom sheet below 768px: one trigger, content told its `mode`, frame props per mode, `mode` to force one. |
| `PROSE_MARKDOWN_COMPONENTS` | `src/components/common/ProseMarkdown.tsx` | `react-markdown` components for a long document in a 720px measure: the legal pages and the careers roles. Numbered `##` headings set their number apart in brass mono and are anchored `section-1`; others are anchored by their slug (`getHeadingAnchor`, `src/lib/markdown/headingAnchor.ts`). |
| `OnThisPageNav` | `src/components/common/OnThisPageNav.tsx` | The "On this page" row that closes an ink hero. |
| `Breadcrumbs`, `BreadcrumbItem`, `breadcrumbLinkClass` | `src/components/common/Breadcrumbs.tsx` | A breadcrumb trail: a `nav` named "Breadcrumb" over an ordered list, slashes drawn by CSS (not read out), 44px links, the current page a link with `aria-current="page"` in ink and medium weight. Pass router links as children; give links to ancestors `activeOptions={{ exact: true }}`, since the router otherwise marks them as the current page too. Structured data repeats its items. |
| `PlaceLink` | `src/components/common/PlaceLink.tsx` | A router link to a provider-directory place page (`/{lng}/providers/in/{country}/{region}/…`) from its slugs; exact-match active, so links to ancestor places are never marked current. |
| `ListLoaderRow` | `src/components/common/ListLoaderRow.tsx` | The row under every infinite list: spinner while loading, then the oxblood check. |
| `PasswordPolicyChecklist` | `src/components/common/PasswordPolicyChecklist.tsx` | The live password policy under a new-password field. |
| `ProductSectionHeading` | `src/components/common/ProductSectionHeading.tsx` | The heading of a listing-page section (history, price chart, similar, dealer). |
| `ListingShippingDisclosure` | `src/components/common/ListingShippingDisclosure.tsx` | Under every grid or carousel of listing cards: the shipping-conversion note the viewer's delivery assessments require, each conversion named once; renders nothing without one. |

## Primitives (`src/components/ui`)

Radix-based primitives restyled to the design system: `dialog`, `alert-dialog`, `drawer` (the
bottom sheet below 768px), `popover`, `dropdown-menu`, `select` (a short list in a toolbar, such
as the sort menu; any other choice uses `OptionPicker`), `tooltip`, `collapsible`,
`multi-select`, `tag-input`, `input-otp`, `label`, `form` (react-hook-form bindings), `calendar`,
`carousel`, `timeline`. Floating surfaces share one frame; see "Floating surfaces" in
`docs/design-guidelines.md`.

Still carrying pre-redesign styling, so a redesigned page cannot use them yet: `badge`,
`progress`, `src/components/typography/H1.tsx`.

## Hooks (`src/hooks/common`)

| Name | Use |
| --- | --- |
| `useClientNow(refreshKey)` | The clock, read after mount and on each refresh key; `null` during server render so markup stays deterministic. |
| `useMediaQuery(query)` | Whether a media query matches; `false` until mounted. Behaviour only; use CSS for layout. |
| `useRetainedDialogValue` | Keeps what a dialog shows while it animates closed, then releases it. |
| `useApiError` | Maps an API error to a translated message. |
| `useCopyToClipboard` | Copies a text: `copied` for two seconds (`resetAfterMs`, `null` to keep it until unmount); on refusal selects the text and toasts. `CopyTextButton` is built on it. |
| `useInfiniteScroll` | The sentinel ref that loads the next page on scroll; after a failed page it waits until the sentinel leaves the view and returns. |
| `useTypewriter` | Types and deletes example queries in turn, once, then rests on the last; `active` is false while paused, finished or under reduced motion (show the whole example then). `holdWhileDisabled` keeps a half-typed example in place while disabled (a pause) instead of clearing it. |
| `useFocusHandoff({ previousDisabled, nextDisabled })` | Spread `previous` and `next` onto a previous/next pair: when the focused one becomes disabled at an end, focus moves to the other. |
| `useShippingText()` | The translator and language the shipping helpers in `src/lib/shipping` take. |
| `useHiddenUntilFound({ collapsed, onFound })` | The ref for a collapsed panel: sets `hidden="until-found"` so find-in-page can reach it and calls `onFound` to open it. Keep `hidden={collapsed}` for the server markup. |
| `useImageFallback(src)` | `failed`, `onError` and `imageRef` for an external `<img>`: put both handlers on it and show your own fallback when `failed`. The ref catches a load that failed before hydration (#1497). Keyed by URL. `useListingImage` and `ProviderLogo` are built on it. |

## Helpers (`src/lib`)

| Name | Where | Use |
| --- | --- | --- |
| `CONTACT_EMAIL` | `src/lib/contact.ts` | The public contact address. |
| `formatEmailForDisplay` | `src/lib/emailDisplay.ts` | A person's own email address where they read it (account menu, account page, sign-up and reset steps): a punycode domain shows in Unicode (`info@xn--mller-kva.de` reads `info@müller.de`). Send and compare the stored form. Not for third-party hosts, which stay in ASCII so a look-alike cannot pass as another. |
| `outboundLinkRel(affiliate)` | `src/lib/ui/outboundLinkRel.ts` | The `rel` of a link to a provider's site. |
| `parseHttpUrl` | `src/lib/httpUrl.ts` | Parse a provider or other third-party URL in a DTO mapper before it can reach an `href` or `src`; any scheme but `http:`/`https:` becomes `undefined`. |
| `isImeConfirm` | `src/lib/ui/imeComposition.ts` | Return early from an Enter handler while it confirms an IME composition. |
| `keepTouchKeyboardClosed`, `hasFinePointer` | `src/lib/ui/touchKeyboard.ts` | `onOpenAutoFocus` for dialogs whose first field is a text input. |
| `observeScrollFade` | `src/lib/ui/scrollFade.ts` | The ref callback for a `scroll-fade-x` row: the fades' fallback where scroll-driven animations are missing. |
| `prefersReducedMotion`, `scrollBehavior` | `src/lib/ui/reducedMotion.ts` | In handlers and effects: whether reduced motion is asked for, and the matching `behavior` for `scrollTo`/`scrollBy` (`auto` then, else `smooth`). |
| `ApiRequestError`, `isIndefiniteStatus`, `apiErrorCode`, `apiErrorField` | `src/lib/api/apiRequestError.ts` | The error a mutation hook throws: a translated message, the status and code, never the API body. |
| `requestError` | `src/lib/api/requestError.ts` | `throw requestError(getErrorMessage, result.error)` in query hooks: an `Error` with the translated message only. |
| `formatNumber` | `src/lib/utils.ts` | A count in the reader's language. |
| `parseCalendarDate`, `formatCalendarDate`, `toCalendarDayBounds`, `calendarDayOfInstant`, `addCalendarDays`, `formatDateTimeLocalValue` | `src/lib/calendarDate.ts` | Calendar days (`yyyy-MM-dd`) for date filters and pickers: held as local midnight, never parsed with `new Date("yyyy-MM-dd")` (UTC); turned into instants only at the API, where `to` includes its whole day. |
| `SONNER_TOASTER_PROPS` | `src/lib/ui/sonnerToasterConfig.ts` | The toaster's configuration. |
| Shipping text and facts | `src/lib/shipping/shippingText.ts`, `src/lib/shipping/shippingFacts.ts` | Advertised prices, rates, durations, areas and conditions as text, and the delivery and collection facts of a card or the listing summary (#1119). Never compute a cheapest price or a total. |

## Feature-level shared parts

Shared within one area, not across the product:

| Name | Where | Use |
| --- | --- | --- |
| `ListingImage`, `useListingImage` | `src/features/product/catalog/components/ListingImage.tsx` | Every listing photo: the sensitive-content gate, the missing and failed fallbacks, loading priority. Never render a listing image without it. |
| `CoverageMap`, `coverageColor` | `src/features/provider-directory/components/coverage-map/CoverageMap.tsx`, `src/features/provider-directory/lib/coverageColor.ts` | The coverage map of the provider directory and the landing chapter (`variant="teaser"`), and the colour of a coverage share for anything that shows one beside it (country list swatches, share bars). See "Coverage map" in `docs/design-guidelines.md`. |
| `ProviderCard`, `ProviderCardSkeleton` | `src/features/provider-directory/components/ProviderCard.tsx` | A provider in a grid of providers: image or serif initial, name, operator, partner badge, optional `location` line, View provider and Website. The directory's "Find a dealer". |
| `ProviderLogo` | `src/features/provider-directory/components/ProviderLogo.tsx` | Every provider image (directory card, provider header): fills the caller's tile and shows the serif initial when there is no image or it fails to load, for example because the host blocks hotlinking (#1522). The initial is trimmed to its cap height (`text-box-cap`), so the tile centres the letter, not the font's line box. Keeps the default referrer policy; never add `no-referrer` (#1427). |
| `PickerSearchField`, `PickerResults`, `PickerState`, `PickedEntity`, `EntityDescription` | `src/features/admin/common/components/AdminEntityPicker.tsx` | Admin pickers that choose an existing record by search: the field, its one-line states, the results with Load more, the choice as a ringed card with Change (a required choice, text link) or Clear selection (an optional one, ghost pill with an X). |
| `normalizeEmail`, `authEmailSchema` | `src/features/authentication/lib/` | Every address typed into sign-up, sign-in or password reset: invisible characters removed (zero-width joiners only where no valid domain needs them), trimmed, lowercased, an international domain in punycode by the WHATWG host parser, as the backend converts it (#1485). Cognito's username is case- and spelling-sensitive, so the three flows must send the same string. `authEmailSchema` validates that normalised form; sign-up explains a non-ASCII local part. |
| `AdminConfirmDialog` | `src/features/admin/common/components/AdminConfirmDialog.tsx` | An admin command that changes a record and needs a confirmation dialog rather than an inline one (withdraw or reinstate a source, take a listing down or lift it, approve a content notice, a listing's lifecycle): question, consequences, the captured version, Cancel and a confirm button that stays pending until the request settles; `danger` or `primary` tone; returns focus to the trigger. |
| `AdminRemovalPanel`, `AdminRemovalRow`, `AdminContentNoticeLink` | `src/features/admin/common/components/AdminRemovalPanel.tsx` | Why and when a source was withdrawn or a listing taken down: reason with a link to the content notice, time, deciding admin's user ID, optional rows; and a link to a notice's record from any admin page. |
| `ADMIN_CONTENT_NOTICES_QUERY_KEY`, `ADMIN_LISTING_SOURCES_QUERY_KEY`, `ADMIN_PRODUCT_LISTINGS_QUERY_KEY` | `src/features/admin/common/lib/adminQueryKeys.ts` | Query-key roots of admin records that another section's commands refresh; build section keys on them and invalidate with them, never with a literal. |
| `AdminListingJobProgress` | `src/features/admin/common/components/AdminListingJobProgress.tsx` | The background job that withdraws or restores a source's listings: one line with its progress and a brass bar. |
| `formatAdminDay`, `formatAdminDateTime` | `src/features/admin/common/lib/adminDates.ts` | Admin dates in UTC: "14 Jan 2026" and "14 Jan 2026, 11:02 UTC". |
