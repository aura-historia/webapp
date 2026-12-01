import { useTranslation } from "react-i18next";

import { Button, type ButtonProps } from "@/components/ui/button.tsx";

type LoadMoreButtonProps = {
    /** More pages remain; without them, and with no page loading, nothing renders. */
    readonly hasNextPage: boolean;
    readonly isFetchingNextPage: boolean;
    readonly onLoadMore: () => void;
    /** "Load more organizations", "Show more addresses". */
    readonly label: string;
    /** The label while the next page loads; "Loading…" by default. */
    readonly pendingLabel?: string;
    readonly size?: ButtonProps["size"];
    /** Other work that must finish first (a revoke in progress). */
    readonly disabled?: boolean;
    readonly className?: string;
};

/**
 * The secondary pill that loads the next page of a list a reader pages through by hand (ledgers,
 * pickers, saved addresses): pending with a spinner while the page loads. Lists that load on
 * scroll use `useInfiniteScroll` and `ListLoaderRow` instead.
 */
export function LoadMoreButton({
    hasNextPage,
    isFetchingNextPage,
    onLoadMore,
    label,
    pendingLabel,
    size,
    disabled,
    className,
}: LoadMoreButtonProps) {
    const { t } = useTranslation();
    if (!hasNextPage && !isFetchingNextPage) return null;
    return (
        <Button
            variant="secondary"
            size={size}
            pending={isFetchingNextPage}
            pendingLabel={pendingLabel ?? t("common.loading")}
            disabled={disabled}
            onClick={onLoadMore}
            className={className}
        >
            {label}
        </Button>
    );
}
