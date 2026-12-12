import type { ReactNode } from "react";
import { cn } from "@/lib/utils.ts";
import type React from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Lock, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog.tsx";
import { hasFinePointer, keepTouchKeyboardClosed } from "@/lib/ui/touchKeyboard.ts";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form.tsx";
import { TagInput } from "@/components/ui/tag-input.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { SearchFilterFormProvider } from "@/features/search/common/components/SearchFilterFormProvider.tsx";
import {
    AuctionDateSpanFilter,
    CreationDateSpanFilter,
    UpdateDateSpanFilter,
} from "@/features/search/products/components/filters/DateSpanFilter.tsx";
import { MerchantFilters } from "@/features/search/products/components/filters/MerchantFilters.tsx";
import { PriceSpanFilter } from "@/features/search/products/components/filters/PriceSpanFilter.tsx";
import { ProductStateFilter } from "@/features/search/products/components/filters/ProductStateFilter.tsx";
import { useCreateUserSearchFilter } from "@/features/saved-searches/api/useCreateUserSearchFilter.ts";
import { useUpdateUserSearchFilter } from "@/features/saved-searches/api/useUpdateUserSearchFilter.ts";
import { useUserAccount } from "@/features/account-management/hooks/useUserAccount.ts";
import type {
    UserSearchFilter,
    UserSearchFilterCreateData,
    UserSearchFilterPatchData,
} from "@/data/internal/search-filter/UserSearchFilter.ts";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { SearchFilterWizardConfirmStep } from "@/features/saved-searches/components/SearchFilterWizardConfirmStep.tsx";
import type { Variants } from "motion";
import type { Currency } from "@/data/internal/common/Currency.ts";
import {
    UNSUPPORTED_GEOGRAPHY,
    type GeographicSearch,
    type UnsupportedGeography,
} from "@/data/internal/geography/GeographicSearch.ts";
import type { SearchLocation } from "@/data/internal/search/SearchLocation.ts";
import { SearchFilterLocationStep } from "@/features/saved-searches/components/SearchFilterLocationStep.tsx";
import type { PreviewGeography } from "@/features/saved-searches/api/useSearchFilterPreviewProducts.ts";
import {
    effectiveGeography,
    type GeographyChange,
    resolveGeographyChange,
    type SavedSearchLocation,
    type StoredGeography,
    toSavedSearchLocation,
} from "@/features/saved-searches/lib/savedSearchLocation.ts";
import {
    type SearchOrigin,
    useSearchOrigin,
} from "@/features/search/products/hooks/useSearchOrigin.ts";
import { FIELD_LABEL_CLASS, inputVariants } from "@/components/ui/field.tsx";
import { Button } from "@/components/ui/button.tsx";
import { isImeConfirm } from "@/lib/ui/imeComposition.ts";
import { withoutShippingOffer } from "@/data/internal/search/SearchShipping.ts";
import type { ShippingSearch } from "@/data/internal/shipping/ShippingSearch.ts";
import { UNSUPPORTED_SHIPPING_SEARCH } from "@/data/internal/shipping/ShippingSearch.ts";
import { SearchFilterShippingSection } from "@/features/saved-searches/components/SearchFilterShippingSection.tsx";
import {
    effectiveShipping,
    initialShippingValue,
    isShippingDestinationRejection,
    resolveShippingChange,
    type SavedSearchWizardMode,
    type ShippingChange,
    type ShippingDestinationChoice,
    type StoredShipping,
    shippingDestinationChoices,
} from "@/features/saved-searches/lib/savedSearchShipping.ts";
import { useResolvedAuth } from "@/features/authentication/hooks/useResolvedAuth.ts";
import { useUserAddressList } from "@/features/account-management/hooks/useUserAddresses.ts";
import { useBrowsingDestination } from "@/features/account-management/hooks/useBrowsingDestination.ts";
import {
    SEARCH_FILTER_NAME_INPUT_PROPS,
    SEARCH_FILTER_NAME_INPUT_SELECTOR,
} from "@/features/saved-searches/lib/searchFilterNameInput.ts";

const createNameSchema = (t: (key: string) => string) =>
    z.object({
        name: z
            .string()
            .min(1, t("searchFilter.wizard.nameRequired"))
            .max(255, t("searchFilter.wizard.nameTooLong")),
        queryTerms: z
            .array(z.string())
            .min(1, t("searchFilter.wizard.queryRequired"))
            .refine((terms) => terms.every((term) => term.length >= 3), {
                message: t("searchFilter.wizard.queryTermTooShort"),
            }),
        enhancedSearchDescription: z.string().max(1000).optional(),
    });

type NameFormData = { name: string; queryTerms: string[]; enhancedSearchDescription?: string };

const EMPTY_FILTERS: SearchFilterArguments = { q: "" };

const EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];
const variants: Variants = {
    initial: (dir: number) => ({ opacity: 0, y: dir * 8 }),
    animate: { opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE } },
    exit: { opacity: 0, transition: { duration: 0.08 } },
};

type FilterStep = {
    readonly label: string;
    readonly desc: string;
    readonly restricted?: boolean;
    /** The Location step, which keeps its own state outside the filter form. */
    readonly location?: boolean;
    /** The Delivery & pick-up step, which keeps its own state outside the filter form. */
    readonly shipping?: boolean;
    readonly content: (disabled: boolean, currency: Currency) => ReactNode;
};

/**
 * Filter steps for the wizard (steps 2–6).
 * `restricted: true` marks steps that require a paid plan; the backend rejects a FREE filter
 * that saves them (the Location step saves the `geography` criterion, the Delivery & pick-up step
 * the `shipping` criterion).
 * `content` receives `disabled`: on FREE the step and its filter groups stay open and readable,
 * while the filter controls themselves are grayed out and cannot be used.
 */
const FILTER_STEPS: FilterStep[] = [
    {
        label: "searchFilter.wizard.step.priceStatus",
        desc: "searchFilter.wizard.step.priceStatusDescription",
        content: (_disabled, currency) => (
            <>
                <PriceSpanFilter currency={currency} />
                <ProductStateFilter />
            </>
        ),
    },
    {
        label: "searchFilter.wizard.step.location",
        desc: "searchFilter.wizard.step.locationDescription",
        restricted: true,
        location: true,
        content: () => null,
    },
    {
        label: "searchFilter.wizard.step.shipping",
        desc: "searchFilter.wizard.step.shippingDescription",
        restricted: true,
        shipping: true,
        content: () => null,
    },
    {
        label: "searchFilter.wizard.step.shop",
        desc: "searchFilter.wizard.step.shopDescription",
        restricted: true,
        content: (disabled) => <MerchantFilters disabled={disabled} />,
    },
    {
        label: "searchFilter.wizard.step.date",
        desc: "searchFilter.wizard.step.dateDescription",
        restricted: true,
        content: (disabled) => (
            <>
                <AuctionDateSpanFilter defaultOpen disabled={disabled} />
                <CreationDateSpanFilter defaultOpen disabled={disabled} />
                <UpdateDateSpanFilter defaultOpen disabled={disabled} />
            </>
        ),
    },
];

// Step 1 (name) + N filter steps + confirm step
const TOTAL_STEPS = FILTER_STEPS.length + 2;
/** The wizard step that sets the location. */
const LOCATION_STEP = FILTER_STEPS.findIndex((filterStep) => filterStep.location) + 2;
/** The wizard step that sets delivery and pick-up. */
const SHIPPING_STEP = FILTER_STEPS.findIndex((filterStep) => filterStep.shipping) + 2;

/** The search-page location `useSearchOrigin` resolves; a stored point needs no resolving. */
function originLocation(location: SavedSearchLocation | undefined): SearchLocation | undefined {
    if (location?.kind !== "DISTANCE" || location.near.kind === "SAVED") return undefined;
    return { kind: "DISTANCE", near: location.near, radius: { amount: 1, unit: "KILOMETERS" } };
}

/**
 * Names a predicate in the preview's query key without its coordinates: a new starting point by
 * its origin key (`address:<id>:<version>`), a stored one by its filter.
 */
function previewGeographyKey(
    geography: GeographicSearch,
    originKey: string | undefined,
    filterId: string | undefined,
): string {
    return [
        geography.countries.join(","),
        geography.subdivisions.join(","),
        geography.origin ? (originKey ?? `saved:${filterId ?? ""}`) : "",
        geography.radius ? `${geography.radius.amount}${geography.radius.unit}` : "",
        geography.mode ?? "",
        geography.distanceOrder ?? "",
    ].join("|");
}

function storedOriginPoint(geography: GeographicSearch | UnsupportedGeography | undefined) {
    const stored = toSavedSearchLocation(geography);
    return stored?.kind === "DISTANCE" && stored.near.kind === "SAVED"
        ? stored.near.point
        : undefined;
}

/**
 * The location and delivery members of an edit: omitted to keep what is stored, `null` to clear
 * it, a value to replace it, with the acceptance of a chosen account destination.
 */
function patchLocationFields(
    geography: GeographyChange,
    shipping: ShippingChange,
): Pick<UserSearchFilterPatchData, "geography" | "shipping" | "acceptShippingDestination"> {
    return {
        ...(geography.kind === "set" ? { geography: geography.geography } : {}),
        ...(shipping.kind === "set" ? { shipping: shipping.shipping } : {}),
        ...(shipping.kind === "set" && shipping.acceptance
            ? { acceptShippingDestination: shipping.acceptance }
            : {}),
    };
}

/** The location and delivery members of a new filter: values only, never a clearing `null`. */
function createLocationFields(
    geography: GeographyChange,
    shipping: ShippingChange,
): Pick<UserSearchFilterCreateData, "geography" | "shipping" | "acceptShippingDestination"> {
    const shippingValue = shipping.kind === "set" ? shipping.shipping : null;
    return {
        ...(geography.kind === "set" && geography.geography
            ? { geography: geography.geography }
            : {}),
        ...(shippingValue ? { shipping: shippingValue } : {}),
        ...(shippingValue && shipping.kind === "set" && shipping.acceptance
            ? { acceptShippingDestination: shipping.acceptance }
            : {}),
    };
}

/** What the confirm step's preview sends for the location the filter will hold. */
function toPreviewGeography(
    change: GeographyChange,
    afterSave: StoredGeography | undefined,
    originKey: string | undefined,
    filterId: string | undefined,
): PreviewGeography | "waiting" | "unsupported" | undefined {
    if (change.kind === "blocked") return "waiting";
    if (afterSave === UNSUPPORTED_GEOGRAPHY) return "unsupported";
    if (!afterSave) return undefined;
    return { geography: afterSave, key: previewGeographyKey(afterSave, originKey, filterId) };
}

/** What the confirm step's preview sends for the delivery predicate the filter will hold. */
function toPreviewShipping(
    afterSave: StoredShipping | undefined,
): ShippingSearch | "unsupported" | undefined {
    return afterSave === UNSUPPORTED_SHIPPING_SEARCH ? "unsupported" : afterSave;
}

const HINT_CLASS = "text-meta text-ink-muted";
const MESSAGE_CLASS = "text-meta text-oxblood";
const OPTIONAL_TAG_CLASS =
    "rounded-sm bg-surface-sunken px-1.5 py-0.5 font-mono text-legend text-ink-muted uppercase";

type StepHeaderProps = {
    readonly step: number;
    readonly title: string;
    readonly description: string;
    readonly optional?: boolean;
    readonly onClose: () => void;
};

function StepHeader({ step, title, description, optional = false, onClose }: StepHeaderProps) {
    const { t } = useTranslation();
    return (
        <div className="flex items-start justify-between gap-4 px-5 pt-[22px] pb-[18px] lg:px-9 lg:pt-8 lg:pb-6">
            <div className="flex max-w-[560px] flex-col gap-2.5">
                <span className="inline-flex items-center gap-2.5 font-mono text-label text-ink-muted uppercase">
                    {t("searchFilter.wizard.stepOf", { step, total: TOTAL_STEPS })}
                    {optional && (
                        <span className={OPTIONAL_TAG_CLASS}>{t("searchFilter.optional")}</span>
                    )}
                </span>
                <h3 className="font-serif text-title-md font-normal">{title}</h3>
                <DialogDescription className="text-body-sm text-ink-secondary">
                    {description}
                </DialogDescription>
            </div>
            <Button
                aria-label={t("searchFilter.saveDialog.close")}
                onClick={onClose}
                variant="icon"
                className="-mt-1.5 -mr-2.5 hidden size-10 text-ink-muted lg:inline-flex"
            >
                <X aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
            </Button>
        </div>
    );
}

/** The notice above a plan-restricted step on the Free plan. */
/**
 * Next. On step 1 it is the name form's submit button (through `form`, since it sits in the footer
 * outside the form), so Enter in the name field submits the form; on later steps it moves on.
 */
function WizardNextButton({
    nameFormId,
    onNext,
}: {
    readonly nameFormId?: string;
    readonly onNext: () => void;
}) {
    const { t } = useTranslation();
    const action = nameFormId
        ? ({ type: "submit", form: nameFormId } as const)
        : ({ type: "button", onClick: onNext } as const);
    return (
        <Button {...action} variant="primary" className="pr-[18px]">
            {t("searchFilter.wizard.next")}
            <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        </Button>
    );
}

function LockedStepNotice() {
    const { t } = useTranslation();
    return (
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-surface-sunken px-[18px] py-4">
            <span
                aria-hidden="true"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-pill bg-surface-raised text-oxblood shadow-ring"
            >
                <Lock className="size-4" strokeWidth={1.8} />
            </span>
            <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
                <span className="font-mono text-label text-brass-ink uppercase">
                    {t("searchFilter.upgradeRequired")}
                </span>
                <span className="text-body-sm text-ink-secondary">
                    {t("searchFilter.wizard.lockedHint")}
                </span>
            </div>
            <Link
                to="/$lng"
                hash="pricing"
                params={true}
                from="/$lng"
                className={cn(
                    "inline-flex min-h-11 items-center gap-1.5 rounded-xs text-body-sm font-medium text-oxblood",
                    "focus-ring",
                )}
            >
                {t("searchFilter.upgradeNow")}
                <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
            </Link>
        </div>
    );
}

type Props = {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly mode: SavedSearchWizardMode;
    readonly filter?: UserSearchFilter;
    /**
     * Name and search terms a new filter starts with (create only), e.g. from the registration
     * step. Pass a stable object: it is read whenever the dialog opens.
     */
    readonly initialValues?: {
        readonly name: string;
        readonly queryTerms: readonly string[];
        /** Email notifications for the new filter; the backend default when omitted. */
        readonly notifications?: boolean;
    };
    /** The step the dialog opens on; defaults to the first. */
    readonly initialStep?: number;
    /** Called after the filter was saved and the dialog closed. */
    readonly onSaved?: () => void;
};

export function CreateSearchFilterWizard({
    open,
    onOpenChange,
    mode,
    filter,
    initialValues,
    initialStep = 1,
    onSaved,
}: Props) {
    const { t } = useTranslation();
    const nameSchema = useMemo(() => createNameSchema(t), [t]);

    const [step, setStep] = useState(1);
    const [direction, setDirection] = useState<1 | -1>(1);
    const [filters, setFilters] = useState<SearchFilterArguments>(EMPTY_FILTERS);
    const [location, setLocation] = useState<SavedSearchLocation | undefined>();
    const [locationTouched, setLocationTouched] = useState(false);
    const origin: SearchOrigin = useSearchOrigin(originLocation(location));
    const [shipping, setShipping] = useState<ShippingSearch | undefined>();
    const [shippingDestination, setShippingDestination] = useState<
        ShippingDestinationChoice | undefined
    >();
    const [shippingTouched, setShippingTouched] = useState(false);
    const [shippingProblem, setShippingProblem] = useState<string | undefined>();

    const { mutate: createFilter, isPending: isCreating } = useCreateUserSearchFilter();
    const { mutate: updateFilter, isPending: isUpdating } = useUpdateUserSearchFilter();
    const isPending = isCreating || isUpdating;

    const { data: account } = useUserAccount();
    const { preferences } = useUserPreferences();
    const isFree = !account || account.subscriptionType === "free";
    const isUltimate = account?.subscriptionType === "ultimate";

    const nameForm = useForm<NameFormData>({
        resolver: zodResolver(nameSchema),
        defaultValues: { name: "", queryTerms: [], enhancedSearchDescription: "" },
    });

    useEffect(() => {
        if (!open) return;
        const initial = mode === "create" ? initialValues : undefined;
        const storedTerms =
            filter?.search.queryTerms ?? (filter?.search.q ? [filter.search.q] : []);
        nameForm.reset({
            name:
                mode === "duplicate"
                    ? t("searchFilters.duplicateNamePrefix", { name: filter?.name })
                    : (initial?.name ?? filter?.name ?? ""),
            queryTerms: initial ? [...initial.queryTerms] : storedTerms,
            enhancedSearchDescription: filter?.enhancedSearchDescription ?? "",
        });
        setFilters(filter?.search ?? EMPTY_FILTERS);
        setLocation(mode === "create" ? undefined : toSavedSearchLocation(filter?.geography));
        setLocationTouched(false);
        setShipping(initialShippingValue(filter?.shipping, mode));
        setShippingDestination(undefined);
        setShippingTouched(false);
        setShippingProblem(undefined);
        setStep(initialStep);
        setDirection(1);
    }, [open, filter, mode, nameForm.reset, t, initialValues, initialStep]);

    const goTo = useCallback(
        (next: number) => {
            const jump = () => {
                setDirection(next > step ? 1 : -1);
                setStep(next);
            };
            if (step === 1 && next > 1) return nameForm.handleSubmit(jump)();
            jump();
        },
        [step, nameForm],
    );

    const storedGeography = mode === "create" ? undefined : filter?.geography;
    // FREE cannot save a location, so its filters never send one (an edit keeps what is stored).
    const geographyChange = useMemo<GeographyChange>(
        () =>
            isFree
                ? { kind: "keep" }
                : resolveGeographyChange({
                      mode,
                      stored: storedGeography,
                      location,
                      touched: locationTouched,
                      origin,
                  }),
        [isFree, mode, storedGeography, location, locationTouched, origin],
    );
    const preparingLocation =
        geographyChange.kind === "blocked" && geographyChange.reason === "loading";

    // The account's addresses and search location are offered as delivery countries. Only the
    // country is saved, confirmed by the backend through `acceptShippingDestination`.
    const { user } = useResolvedAuth();
    const viewerKey = user?.userId ?? "";
    const accountDestinations = open && Boolean(user) && !isFree;
    const addressList = useUserAddressList(viewerKey, accountDestinations);
    const browsingDestination = useBrowsingDestination(viewerKey, accountDestinations);
    const searchLocationLabel = t("searchFilter.shipping.searchLocation");
    const shippingDestinations = useMemo(
        () =>
            shippingDestinationChoices(
                addressList.data?.pages.flatMap((page) => page.items) ?? [],
                browsingDestination.data?.destination,
                searchLocationLabel,
            ),
        [addressList.data, browsingDestination.data, searchLocationLabel],
    );

    const storedShipping = mode === "create" ? undefined : filter?.shipping;
    // FREE cannot save delivery criteria, so its filters never send them (an edit keeps them).
    const shippingChange = useMemo<ShippingChange>(
        () =>
            isFree
                ? { kind: "keep" }
                : resolveShippingChange({
                      mode,
                      stored: storedShipping,
                      value: shipping,
                      touched: shippingTouched,
                      acceptance: shippingDestination?.acceptance,
                  }),
        [isFree, mode, storedShipping, shipping, shippingTouched, shippingDestination],
    );

    const changeShipping = useCallback(
        (next: ShippingSearch | undefined, destination: ShippingDestinationChoice | undefined) => {
            setShipping(next);
            setShippingDestination(next?.country ? destination : undefined);
            setShippingTouched(true);
            setShippingProblem(undefined);
        },
        [],
    );

    const changeLocation = useCallback((next: SavedSearchLocation | undefined) => {
        setLocation(next);
        setLocationTouched(true);
    }, []);

    const scrollRef = useRef<HTMLDivElement>(null);
    const nameFormId = useId();

    // Focus the scroll container on every step change so Enter-key events are captured. Back on
    // step 1 a mouse or trackpad returns to the name field; a touch screen keeps the keyboard
    // closed. Opening the dialog on step 1 is handled by onOpenAutoFocus.
    const previousStep = useRef(step);
    useEffect(() => {
        const cameBack = step === 1 && previousStep.current > 1;
        previousStep.current = step;
        if (step > 1) {
            scrollRef.current?.focus();
        } else if (cameBack) {
            const nameField = hasFinePointer()
                ? scrollRef.current?.querySelector<HTMLInputElement>(
                      SEARCH_FILTER_NAME_INPUT_SELECTOR,
                  )
                : null;
            (nameField ?? scrollRef.current)?.focus();
        }
    }, [step]);

    /** Moves to a step, sliding in from the side it lies on. */
    const showStep = useCallback(
        (target: number) => {
            setDirection(step > target ? -1 : 1);
            setStep(target);
        },
        [step],
    );

    /**
     * The backend refused the chosen address or search location. Its country is cleared with the
     * maximum that belongs to it (pick-up stays), so the user picks the address again rather than
     * saving a country nothing confirmed.
     */
    const rejectShippingDestination = useCallback(() => {
        const message = t("searchFilter.shipping.destinationRejected");
        setShipping((current) => withoutShippingOffer(current));
        setShippingDestination(undefined);
        setShippingProblem(message);
        toast.error(message);
        showStep(SHIPPING_STEP);
    }, [t, showStep]);

    const handleSave = useCallback(() => {
        if (geographyChange.kind === "blocked") {
            // The chosen starting point cannot be used: show the Location step and its problem.
            if (geographyChange.reason === "unavailable") {
                toast.error(t("searchFilter.location.needsStartingPoint"));
                showStep(LOCATION_STEP);
            }
            return;
        }
        const sendsAcceptance = shippingChange.kind === "set" && !!shippingChange.acceptance;
        const { name: filterName, queryTerms, enhancedSearchDescription } = nameForm.getValues();
        const description = enhancedSearchDescription || undefined;
        const search: SearchFilterArguments = {
            ...filters,
            currency: filters.currency ?? preferences.currency,
            q: queryTerms[0] ?? "",
            queryTerms,
        };
        const callbacks = {
            onSuccess: () => {
                toast.success(t("searchFilter.saveSuccess"));
                onOpenChange(false);
                onSaved?.();
            },
            onError: (e: Error) => {
                if (sendsAcceptance && isShippingDestinationRejection(e)) {
                    rejectShippingDestination();
                    return;
                }
                toast.error(e.message);
            },
        };
        if (mode === "edit" && filter) {
            updateFilter(
                {
                    id: filter.id,
                    patch: {
                        name: filterName,
                        enhancedSearchDescription: description ?? null,
                        search,
                        ...patchLocationFields(geographyChange, shippingChange),
                    },
                },
                callbacks,
            );
        } else {
            createFilter(
                {
                    name: filterName,
                    enhancedSearchDescription: description,
                    search,
                    ...createLocationFields(geographyChange, shippingChange),
                    ...(mode === "create" && initialValues?.notifications !== undefined
                        ? { notifications: initialValues.notifications }
                        : {}),
                },
                callbacks,
            );
        }
    }, [
        geographyChange,
        shippingChange,
        showStep,
        rejectShippingDestination,
        filter,
        createFilter,
        updateFilter,
        nameForm,
        filters,
        preferences.currency,
        t,
        onOpenChange,
        onSaved,
        initialValues,
        mode,
    ]);

    /** Step labels for the stepper; only recomputed when the language changes. */
    const stepLabels = useMemo(
        () => [
            t("searchFilter.wizard.step.name"),
            ...FILTER_STEPS.map(({ label }) => t(label)),
            t("searchFilter.wizard.step.confirm"),
        ],
        [t],
    );

    const handleNext = useCallback(() => {
        if (step === 1) nameForm.handleSubmit(() => goTo(2))();
        else goTo(step + 1);
    }, [step, nameForm, goTo]);

    const handleSaveDirect = useCallback(() => {
        if (step === 1) nameForm.handleSubmit(handleSave)();
        else handleSave();
    }, [step, nameForm, handleSave]);

    const handleContentKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            // Step 1 is a real form; Enter there submits it natively.
            if (step === 1 || e.key !== "Enter" || isImeConfirm(e)) return;
            if ((e.target as HTMLElement).tagName === "TEXTAREA") return;
            const target = e.target;
            if (
                target instanceof Element &&
                target.closest(
                    step === TOTAL_STEPS
                        ? "a, button, input, select, [role='button'], [role='link'], [contenteditable='true']"
                        : "a, button, [role='button'], [role='link']",
                )
            ) {
                return;
            }
            e.preventDefault();
            if (step < TOTAL_STEPS) {
                handleNext();
            } else {
                handleSave();
            }
        },
        [step, handleNext, handleSave],
    );

    const close = () => onOpenChange(false);

    // What the filter will hold after saving, for the confirm step's summary and preview. A new
    // starting point is named by its label ("Home"); a stored one is "saved starting point".
    const afterSave = effectiveGeography(geographyChange, storedGeography, mode);
    const newOrigin =
        locationTouched &&
        location?.kind === "DISTANCE" &&
        location.near.kind !== "SAVED" &&
        origin.status === "ready"
            ? origin
            : undefined;
    const shippingAfterSave = effectiveShipping(shippingChange, storedShipping, mode);
    const confirmLocation = {
        geography: afterSave,
        originLabel: newOrigin?.label,
        shipping: shippingAfterSave,
    };
    const previewShipping = toPreviewShipping(shippingAfterSave);
    const previewGeography = toPreviewGeography(
        geographyChange,
        afterSave,
        newOrigin?.key,
        filter?.id,
    );

    /**
     * Returns the content for the current step:
     * - Step 1: name, search terms and the AI description
     * - Steps 2–4: configure filters
     * - Last step: summary and preview before saving
     */
    const renderStepContent = () => {
        if (step === 1)
            return (
                <Form {...nameForm}>
                    {/* A real form, so Enter in the name field submits it (to the next step) natively. */}
                    <form
                        id={nameFormId}
                        noValidate
                        onSubmit={(event) => {
                            event.preventDefault();
                            handleNext();
                        }}
                        className="flex flex-col gap-7"
                    >
                        <FormField
                            control={nameForm.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem className="gap-2">
                                    <FormLabel className={FIELD_LABEL_CLASS}>
                                        {t("searchFilter.saveDialog.filterNameLabel")}
                                    </FormLabel>
                                    <FormControl>
                                        <input
                                            {...field}
                                            {...SEARCH_FILTER_NAME_INPUT_PROPS}
                                            required
                                            maxLength={255}
                                            placeholder={t(
                                                "searchFilter.saveDialog.namePlaceholder",
                                            )}
                                            className={cn(
                                                inputVariants(),
                                                "h-12 text-body lg:h-11",
                                            )}
                                        />
                                    </FormControl>
                                    <FormDescription className={HINT_CLASS}>
                                        {t("searchFilter.saveDialog.nameHint")}
                                    </FormDescription>
                                    <FormMessage className={MESSAGE_CLASS} />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={nameForm.control}
                            name="queryTerms"
                            render={({ field }) => (
                                <FormItem className="gap-2">
                                    <FormLabel className={FIELD_LABEL_CLASS}>
                                        {t("searchFilter.saveDialog.queryLabel", {
                                            count: field.value.length,
                                        })}
                                    </FormLabel>
                                    <FormControl>
                                        <TagInput
                                            value={field.value}
                                            onChange={field.onChange}
                                            minLength={3}
                                            minLengthMessage={t(
                                                "searchFilter.wizard.queryTermTooShort",
                                            )}
                                            placeholder={t(
                                                "searchFilter.saveDialog.queryPlaceholder",
                                            )}
                                            removeTagLabel={(tag) =>
                                                t("searchFilter.saveDialog.removeQueryTerm", {
                                                    term: tag,
                                                })
                                            }
                                        />
                                    </FormControl>
                                    <FormDescription className={HINT_CLASS}>
                                        {t("searchFilter.saveDialog.queryHint")}
                                    </FormDescription>
                                    <FormMessage className={MESSAGE_CLASS} />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={nameForm.control}
                            name="enhancedSearchDescription"
                            render={({ field }) => (
                                <FormItem className="gap-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <FormLabel
                                            className={cn(
                                                FIELD_LABEL_CLASS,
                                                !isUltimate && "text-ink-muted",
                                            )}
                                        >
                                            {t("searchFilter.saveDialog.aiDescription")}{" "}
                                            <span className="font-normal text-ink-muted">
                                                {t("searchFilter.saveDialog.optional")}
                                            </span>
                                        </FormLabel>
                                        {!isUltimate && (
                                            <span className="inline-flex items-center gap-1 font-mono text-tag text-ink-muted uppercase">
                                                <Lock
                                                    aria-hidden="true"
                                                    className="size-3"
                                                    strokeWidth={2}
                                                />
                                                {t("searchFilter.saveDialog.ultimateBadge")}
                                            </span>
                                        )}
                                    </div>
                                    <FormControl>
                                        <textarea
                                            {...field}
                                            rows={3}
                                            placeholder={t(
                                                "searchFilter.saveDialog.aiDescriptionPlaceholder",
                                            )}
                                            disabled={!isUltimate}
                                            maxLength={1000}
                                            className={cn(
                                                inputVariants(),
                                                "h-auto min-h-28 resize-y py-2.5 text-body lg:text-body-sm",
                                            )}
                                        />
                                    </FormControl>
                                    <div className="flex justify-between gap-2 text-meta text-ink-muted">
                                        <FormDescription className={HINT_CLASS}>
                                            {isUltimate ? (
                                                t("searchFilter.saveDialog.aiDescriptionHint")
                                            ) : (
                                                <>
                                                    {t("searchFilter.saveDialog.ultimateOnly")} ·{" "}
                                                    <Link
                                                        to="/$lng"
                                                        hash="pricing"
                                                        params={true}
                                                        from="/$lng"
                                                        className={cn(
                                                            "font-medium text-oxblood",
                                                            "focus-ring",
                                                        )}
                                                    >
                                                        {t("searchFilter.upgradeNow")}
                                                    </Link>
                                                </>
                                            )}
                                        </FormDescription>
                                        <span className="shrink-0 font-mono text-tag">
                                            {field.value?.length ?? 0} / 1000
                                        </span>
                                    </div>
                                    <FormMessage className={MESSAGE_CLASS} />
                                </FormItem>
                            )}
                        />
                    </form>
                </Form>
            );
        if (step === TOTAL_STEPS)
            return (
                <SearchFilterWizardConfirmStep
                    name={nameForm.watch("name")}
                    enhancedSearchDescription={nameForm.watch("enhancedSearchDescription")}
                    onChangeStep={goTo}
                    location={confirmLocation}
                    preview={previewGeography}
                    previewShipping={previewShipping}
                    filters={{
                        ...filters,
                        currency: filters.currency ?? preferences.currency,
                        q: nameForm.watch("queryTerms")[0] ?? "",
                        queryTerms: nameForm.watch("queryTerms"),
                    }}
                />
            );
        const fs = FILTER_STEPS[step - 2];
        const disabled = isFree && !!fs.restricted;
        if (fs.location)
            return (
                <>
                    {disabled && <LockedStepNotice />}
                    <SearchFilterLocationStep
                        location={location}
                        onChange={changeLocation}
                        origin={origin}
                        savedPoint={storedOriginPoint(storedGeography)}
                        disabled={disabled}
                    />
                </>
            );
        if (fs.shipping)
            return (
                <>
                    {disabled && <LockedStepNotice />}
                    <SearchFilterShippingSection
                        value={shipping}
                        unsupported={
                            mode === "edit" &&
                            !shippingTouched &&
                            storedShipping === UNSUPPORTED_SHIPPING_SEARCH
                        }
                        destinations={shippingDestinations}
                        destination={shippingDestination}
                        onChange={changeShipping}
                        problem={shippingProblem}
                        disabled={disabled}
                    />
                </>
            );
        return (
            <>
                {disabled && <LockedStepNotice />}
                <div className="flex flex-col">
                    {fs.content(disabled, filters.currency ?? preferences.currency)}
                </div>
            </>
        );
    };

    const wizardTitleByMode: Record<string, string> = {
        edit: t("searchFilter.wizard.titleEdit"),
        duplicate: t("searchFilter.wizard.titleDuplicate"),
    };
    const wizardTitle = wizardTitleByMode[mode] ?? t("searchFilter.wizard.titleCreate");
    const eyebrowByMode: Record<string, string> = {
        edit: t("searchFilter.wizard.eyebrowEdit"),
        duplicate: t("searchFilter.wizard.eyebrowDuplicate"),
    };
    const eyebrow = eyebrowByMode[mode] ?? t("searchFilter.wizard.eyebrow");

    const stepDescriptions = [
        t("searchFilter.wizard.step.nameDescription"),
        ...FILTER_STEPS.map(({ desc }) => t(desc)),
        t("searchFilter.wizard.step.confirmDescription"),
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showCloseButton={false}
                className="flex h-dvh w-full max-w-full flex-col gap-0 overflow-hidden rounded-none p-0 sm:max-w-full md:h-[700px] md:max-w-[95vw] md:rounded-panel lg:max-w-[1000px]"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                onOpenAutoFocus={(event) => {
                    // A mouse or trackpad starts in the name field; a touch screen starts on the
                    // dialog, so the keyboard waits for a tap.
                    const nameField =
                        event.currentTarget instanceof HTMLElement
                            ? event.currentTarget.querySelector<HTMLInputElement>(
                                  SEARCH_FILTER_NAME_INPUT_SELECTOR,
                              )
                            : null;
                    if (hasFinePointer() && nameField) {
                        event.preventDefault();
                        nameField.focus();
                        return;
                    }
                    keepTouchKeyboardClosed(event);
                }}
                onKeyDown={handleContentKeyDown}
            >
                <DialogTitle className="sr-only">{wizardTitle}</DialogTitle>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
                    {/* Stepper – desktop only */}
                    <aside className="hidden w-[272px] shrink-0 flex-col gap-9 bg-surface px-7 py-8 shadow-[inset_-1px_0_0_var(--line-subtle)] lg:flex">
                        <div className="flex flex-col gap-2.5">
                            <span className="font-mono text-kicker text-brass-ink uppercase">
                                {eyebrow}
                            </span>
                            <span
                                aria-hidden="true"
                                className="font-serif text-title-md font-normal"
                            >
                                {wizardTitle}
                            </span>
                        </div>
                        <ol
                            aria-label={t("searchFilter.wizard.stepsLabel")}
                            className="flex flex-col"
                        >
                            {stepLabels.map((label, index) => {
                                const number = index + 1;
                                const done = number < step;
                                const current = number === step;
                                const restricted = !!FILTER_STEPS[index - 1]?.restricted;
                                const locked = restricted && isFree;
                                const optional = number > 1 && number < TOTAL_STEPS;
                                return (
                                    <li key={label} className="relative flex">
                                        {number < TOTAL_STEPS && (
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "absolute top-9 -bottom-2 left-[13px] w-px",
                                                    done ? "bg-oxblood" : "bg-line",
                                                )}
                                            />
                                        )}
                                        <button
                                            type="button"
                                            aria-current={current ? "step" : undefined}
                                            onClick={() => goTo(number)}
                                            className={cn(
                                                "group flex min-h-[60px] flex-1 cursor-pointer items-start gap-3.5 rounded-xs pt-1 pb-4 text-left",
                                                "focus-ring",
                                            )}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "inline-flex size-7 shrink-0 items-center justify-center rounded-pill font-mono text-meta",
                                                    done && "bg-oxblood text-on-oxblood",
                                                    current && "bg-ink text-surface",
                                                    !done &&
                                                        !current &&
                                                        "text-ink-muted shadow-[inset_0_0_0_1px_var(--line-strong)]",
                                                )}
                                            >
                                                {done ? (
                                                    <Check
                                                        className="size-[13px]"
                                                        strokeWidth={2.8}
                                                    />
                                                ) : (
                                                    `0${number}`
                                                )}
                                            </span>
                                            <span className="flex flex-col gap-1 pt-1">
                                                <span
                                                    className={cn(
                                                        "text-body-sm group-hover:text-ink",
                                                        current ? "font-semibold" : "font-normal",
                                                        current || done
                                                            ? "text-ink"
                                                            : "text-ink-muted",
                                                    )}
                                                >
                                                    {label}
                                                </span>
                                                {(locked || optional) && (
                                                    <span className="inline-flex items-center gap-1 font-mono text-legend text-ink-muted uppercase">
                                                        {locked && (
                                                            <Lock
                                                                aria-hidden="true"
                                                                className="size-[11px]"
                                                                strokeWidth={2}
                                                            />
                                                        )}
                                                        {locked
                                                            ? t("searchFilter.wizard.proTag")
                                                            : t("searchFilter.optional")}
                                                    </span>
                                                )}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>
                    </aside>

                    {/* Content */}
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        {/* Mobile/tablet progress header */}
                        <div className="flex shrink-0 flex-col gap-3 bg-surface px-5 pt-3.5 pb-[18px] shadow-[inset_0_-1px_0_var(--line-subtle)] lg:hidden">
                            <div className="flex items-center justify-between gap-3">
                                <span
                                    aria-hidden="true"
                                    className="font-serif text-question font-normal"
                                >
                                    {wizardTitle}
                                </span>
                                <Button
                                    aria-label={t("searchFilter.saveDialog.close")}
                                    onClick={close}
                                    variant="icon"
                                    className="-mr-2.5 text-ink-muted"
                                >
                                    <X
                                        aria-hidden="true"
                                        className="size-[18px]"
                                        strokeWidth={1.8}
                                    />
                                </Button>
                            </div>
                            <div
                                role="progressbar"
                                aria-label={t("searchFilter.wizard.progressLabel")}
                                aria-valuemin={1}
                                aria-valuemax={TOTAL_STEPS}
                                aria-valuenow={step}
                                className="grid grid-cols-7 gap-1"
                            >
                                {stepLabels.map((label, index) => (
                                    <span
                                        key={label}
                                        className={cn(
                                            "h-[3px] rounded-xs transition-colors duration-300",
                                            index < step ? "bg-oxblood" : "bg-surface-sunken",
                                        )}
                                    />
                                ))}
                            </div>
                            <div className="flex justify-between gap-3 text-meta">
                                <span className="truncate font-medium">
                                    {t("searchFilter.wizard.stepOf", { step, total: TOTAL_STEPS })}{" "}
                                    · {stepLabels[step - 1]}
                                </span>
                                {step < TOTAL_STEPS && (
                                    <span className="shrink-0 truncate text-ink-muted">
                                        {t("searchFilter.wizard.nextStep", {
                                            label: stepLabels[step],
                                        })}
                                    </span>
                                )}
                            </div>
                        </div>

                        <StepHeader
                            step={step}
                            title={stepLabels[step - 1]}
                            description={stepDescriptions[step - 1]}
                            optional={step > 1 && step < TOTAL_STEPS}
                            onClose={close}
                        />

                        <SearchFilterFormProvider value={filters} onChange={setFilters}>
                            <div
                                ref={scrollRef}
                                tabIndex={-1}
                                className="min-h-0 flex-1 overflow-y-auto outline-none"
                            >
                                {/* Under reduced motion the step only fades: `user` drops the slide. */}
                                <MotionConfig reducedMotion="user">
                                    <AnimatePresence mode="wait" custom={direction}>
                                        <motion.div
                                            key={step}
                                            custom={direction}
                                            variants={variants}
                                            initial="initial"
                                            animate="animate"
                                            exit="exit"
                                            className="px-5 pt-1 pb-7 lg:px-9 lg:pb-8"
                                        >
                                            {renderStepContent()}
                                        </motion.div>
                                    </AnimatePresence>
                                </MotionConfig>
                            </div>
                        </SearchFilterFormProvider>

                        <div className="flex shrink-0 items-center justify-between gap-2.5 bg-surface-raised px-5 pt-3 pb-5 shadow-[inset_0_1px_0_var(--line-subtle)] lg:px-9 lg:py-4">
                            <Button
                                disabled={isPending}
                                onClick={() => (step === 1 ? close() : goTo(step - 1))}
                                variant="secondary"
                                className={cn("pr-[18px]", step === 1 && "pl-[18px]")}
                            >
                                {step > 1 && (
                                    <ArrowLeft
                                        aria-hidden="true"
                                        className="size-3.5"
                                        strokeWidth={1.8}
                                    />
                                )}
                                {step === 1
                                    ? t("searchFilter.saveDialog.cancelButton")
                                    : t("searchFilter.wizard.back")}
                            </Button>
                            <div className="flex items-center gap-2">
                                {step < TOTAL_STEPS ? (
                                    <>
                                        <Button
                                            onClick={handleSaveDirect}
                                            disabled={isPending || preparingLocation}
                                            variant="ghost"
                                        >
                                            {isPending && <Spinner />}
                                            {t("searchFilter.wizard.saveDirectly")}
                                        </Button>
                                        <WizardNextButton
                                            nameFormId={step === 1 ? nameFormId : undefined}
                                            onNext={handleNext}
                                        />
                                    </>
                                ) : (
                                    <Button
                                        onClick={handleSave}
                                        disabled={isPending || preparingLocation}
                                        variant="primary"
                                        className="px-6"
                                    >
                                        {(isPending || preparingLocation) && <Spinner />}
                                        {t("searchFilter.wizard.saveFinal")}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
