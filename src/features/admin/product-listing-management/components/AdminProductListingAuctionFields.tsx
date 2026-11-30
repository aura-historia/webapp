import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { useController, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useDebounce } from "use-debounce";
import { ADMIN_PANEL_CLASS, TEXT_LINK_CLASS } from "@/features/admin/common/lib/adminStyles.ts";
import {
    useAdminAuction,
    useAdminAuctions,
} from "@/features/admin/auction-management/api/useAdminAuctions.ts";
import { cn } from "@/lib/utils.ts";
import type { AdminProductListingFormValues } from "../lib/adminProductListingForm.ts";
import { FormField, UtcLabel } from "./AdminProductListingPresentation.tsx";
import { buttonVariants } from "@/components/ui/button.tsx";
import { Input, inputVariants } from "@/components/ui/field.tsx";
import {
    PickerResults,
    PickerSearchField,
} from "@/features/admin/common/components/AdminEntityPicker.tsx";

const SEARCH_DEBOUNCE_MS = 350;
const AUCTION_PICKER_PAGE_SIZE = 10;
const TIMING_FIELDS = ["biddingOpens", "scheduledCloses", "reportedClosedAt"] as const;

type ListingForm = UseFormReturn<AdminProductListingFormValues>;

/**
 * Auction membership and listing-owned lot facts. Detaching changes only the membership; lot
 * facts and each timing instant stay until cleared individually.
 */
export function AdminProductListingAuctionFields({
    form,
    listingSourceId,
    language,
    disabled,
}: {
    readonly form: ListingForm;
    readonly listingSourceId: string;
    readonly language: string;
    readonly disabled: boolean;
}) {
    const { t } = useTranslation();
    const errors = form.formState.errors;

    return (
        <>
            <AuctionMembership
                form={form}
                listingSourceId={listingSourceId}
                language={language}
                disabled={disabled}
            />
            <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField
                    id="admin-product-listing-lot-number"
                    label={t("adminProductListings.fields.lotNumber")}
                    error={errors.lotNumber?.message}
                >
                    <Input autoComplete="off" ground="raised" {...form.register("lotNumber")} />
                </FormField>
                <FormField
                    id="admin-product-listing-catalogue-position"
                    label={t("adminProductListings.fields.cataloguePosition")}
                    error={errors.cataloguePosition?.message}
                >
                    <input
                        id="admin-product-listing-catalogue-position"
                        inputMode="numeric"
                        autoComplete="off"
                        aria-invalid={errors.cataloguePosition ? true : undefined}
                        aria-describedby={
                            errors.cataloguePosition
                                ? "admin-product-listing-catalogue-position-error"
                                : undefined
                        }
                        className={cn(inputVariants({ ground: "raised" }), "tabular-nums")}
                        {...form.register("cataloguePosition")}
                    />
                </FormField>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-3">
                {TIMING_FIELDS.map((name) => {
                    const id = `admin-product-listing-${name}`;
                    const label = t(`adminProductListings.times.${name}`);
                    return (
                        <FormField
                            key={name}
                            id={id}
                            label={<UtcLabel>{label}</UtcLabel>}
                            error={errors[name]?.message}
                        >
                            <span className="flex gap-1.5">
                                <input
                                    id={id}
                                    type="datetime-local"
                                    step={1}
                                    aria-invalid={errors[name] ? true : undefined}
                                    aria-describedby={errors[name] ? `${id}-error` : undefined}
                                    className={cn(
                                        inputVariants({ ground: "raised" }),
                                        "flex-1 px-2.5 text-sm tabular-nums",
                                    )}
                                    {...form.register(name)}
                                />
                                <button
                                    type="button"
                                    aria-label={t("adminProductListings.actions.clearTimingLabel", {
                                        label,
                                    })}
                                    onClick={() =>
                                        form.setValue(name, "", {
                                            shouldDirty: true,
                                            shouldValidate: form.formState.isSubmitted,
                                        })
                                    }
                                    className={cn(
                                        "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:enabled:bg-surface-sunken hover:enabled:text-ink disabled:cursor-not-allowed",
                                        "focus-ring",
                                    )}
                                >
                                    <X aria-hidden="true" className="size-3.5" strokeWidth={1.9} />
                                </button>
                            </span>
                        </FormField>
                    );
                })}
            </div>
        </>
    );
}

function AuctionMembership({
    form,
    listingSourceId,
    language,
    disabled,
}: {
    readonly form: ListingForm;
    readonly listingSourceId: string;
    readonly language: string;
    readonly disabled: boolean;
}) {
    const { t } = useTranslation();
    const auctionId = useController({ control: form.control, name: "auctionId" }).field;
    const [choosing, setChoosing] = useState(false);
    const current = auctionId.value.trim();
    const open = choosing && !disabled;

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-raised px-4 py-3.5 shadow-ring">
                {current ? (
                    <AssignedAuction auctionId={current} language={language} />
                ) : (
                    <p className="text-sm text-ink-muted italic">
                        {t("adminProductListings.edit.noAuction")}
                    </p>
                )}
                <span className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setChoosing((value) => !value)}
                        className={buttonVariants({ variant: "secondary", size: "xs" })}
                    >
                        <span className="text-box-cap">
                            {t(pickerToggleKey(open, Boolean(current)))}
                        </span>
                    </button>
                    {current && (
                        <button
                            type="button"
                            onClick={() => auctionId.onChange("")}
                            className={buttonVariants({ variant: "secondary", size: "xs" })}
                        >
                            <span className="text-box-cap">
                                {t("adminProductListings.actions.detach")}
                            </span>
                        </button>
                    )}
                </span>
            </div>
            {open && (
                <AuctionPicker
                    listingSourceId={listingSourceId}
                    onSelect={(selected) => {
                        auctionId.onChange(selected);
                        setChoosing(false);
                    }}
                />
            )}
        </div>
    );
}

/** The assigned auction's name links to its record; the ID shows while the name loads or fails. */
function AssignedAuction({
    auctionId,
    language,
}: {
    readonly auctionId: string;
    readonly language: string;
}) {
    const { t } = useTranslation();
    const auctionQuery = useAdminAuction(auctionId);
    const auction = auctionQuery.data;

    return (
        <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-mono text-legend text-ink-muted uppercase">
                {t("adminProductListings.edit.auction")}
            </span>
            <Link
                to="/$lng/admin/auctions/$auctionId"
                params={{ lng: language, auctionId }}
                className={cn(TEXT_LINK_CLASS, "min-h-0 self-start text-sm break-words")}
            >
                {auction?.name && <span lang={auction.name.language}>{auction.name.text}</span>}
                {auction && !auction.name && t("adminProductListings.auctionSearch.noName")}
                {!auction && t("adminProductListings.actions.openAuction")}
            </Link>
            <code className="font-mono text-[11px] break-all text-ink-secondary">
                {auction ? `${auction.sourceAuctionId} · ${auctionId}` : auctionId}
            </code>
        </span>
    );
}

/** Offers only auctions of the listing's own source; the backend still validates the reference. */
function AuctionPicker({
    listingSourceId,
    onSelect,
}: {
    readonly listingSourceId: string;
    readonly onSelect: (auctionId: string) => void;
}) {
    const { t } = useTranslation();
    const searchId = useId();
    const [search, setSearch] = useState("");
    const [debouncedSearch] = useDebounce(search.trim(), SEARCH_DEBOUNCE_MS);
    const auctionsQuery = useAdminAuctions({
        listingSourceId,
        ...(debouncedSearch && { query: debouncedSearch }),
        size: AUCTION_PICKER_PAGE_SIZE,
    });
    const auctions = auctionsQuery.data?.pages.flatMap((page) => page.items) ?? [];

    return (
        <div className={cn(ADMIN_PANEL_CLASS, "flex flex-col gap-4 p-5 sm:p-6")}>
            <PickerSearchField
                id={searchId}
                aria-label={t("adminProductListings.auctionSearch.label")}
                placeholder={t("adminProductListings.auctionSearch.placeholder")}
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
            />
            <PickerResults
                search={{
                    items: auctions,
                    // Results for an older search term must never be offered for the current one.
                    settling: auctionsQuery.isPending || debouncedSearch !== search.trim(),
                    error: auctionsQuery.error?.message,
                    onRetry: () => void auctionsQuery.refetch(),
                    hasNextPage: auctionsQuery.hasNextPage,
                    isFetchingNextPage: auctionsQuery.isFetchingNextPage,
                    fetchNextPage: () => void auctionsQuery.fetchNextPage(),
                }}
                label={t("adminProductListings.auctionSearch.results")}
                loadingText={t("adminProductListings.auctionSearch.loading")}
                emptyText={t("adminProductListings.auctionSearch.empty")}
                loadMoreLabel={t("adminProductListings.auctionSearch.loadMore")}
                selectLabel={t("adminProductListings.auctionSearch.select")}
                getKey={(auction) => auction.auctionId}
                renderItem={(auction) => (
                    <span className="flex min-w-0 flex-col gap-0.5">
                        {auction.name ? (
                            <span
                                lang={auction.name.language}
                                className="text-sm font-medium break-words"
                            >
                                {auction.name.text}
                            </span>
                        ) : (
                            <span className="text-sm text-ink-muted italic">
                                {t("adminProductListings.auctionSearch.noName")}
                            </span>
                        )}
                        <span className="font-mono text-[11px] break-all text-ink-secondary">
                            {auction.sourceAuctionId} · {auction.auctionId}
                        </span>
                    </span>
                )}
                onPick={(auction) => onSelect(auction.auctionId)}
            />
        </div>
    );
}

function pickerToggleKey(open: boolean, assigned: boolean): string {
    if (open) return "adminCommon.cancel";
    return assigned
        ? "adminProductListings.actions.changeAuction"
        : "adminProductListings.actions.chooseAuction";
}
