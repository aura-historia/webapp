/**
 * Attributes for every input that names a search filter (registration step, wizard, save dialog).
 *
 * A text field whose DOM name is `name` reads as "the person's name" to password managers and
 * browser autofill, so users found their own name or email filled in as the filter name (#1492).
 * The field gets its own DOM name, turns autocomplete off and carries the opt-out attributes the
 * common password managers honour (1Password, LastPass, Bitwarden, Dashlane). Spread these after
 * react-hook-form's `field` props so the DOM name replaces the form field's `name`.
 */
export const SEARCH_FILTER_NAME_INPUT_NAME = "searchFilterName";

export const SEARCH_FILTER_NAME_INPUT_PROPS = {
    name: SEARCH_FILTER_NAME_INPUT_NAME,
    autoComplete: "off",
    "data-1p-ignore": "true",
    "data-lpignore": "true",
    "data-bwignore": "true",
    "data-form-type": "other",
} as const;

/** Selector for the search filter name input, for focusing it. */
export const SEARCH_FILTER_NAME_INPUT_SELECTOR = `input[name="${SEARCH_FILTER_NAME_INPUT_NAME}"]`;
