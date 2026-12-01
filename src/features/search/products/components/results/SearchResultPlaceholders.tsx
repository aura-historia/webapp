/** Loading stand-in shaped like a result card. */
export function SearchResultCardSkeleton() {
    return (
        <div
            aria-hidden="true"
            data-testid="search-result-skeleton"
            className="flex animate-pulse flex-col gap-3 motion-reduce:animate-none"
        >
            <div className="aspect-square rounded-md bg-image-ground" />
            <div className="h-2.5 w-[45%] rounded-xs bg-surface-sunken" />
            <div className="h-3.5 w-[92%] rounded-xs bg-surface-sunken" />
            <div className="h-3.5 w-[70%] rounded-xs bg-surface-sunken" />
            <div className="flex justify-between">
                <div className="h-3 w-[30%] rounded-xs bg-surface-sunken" />
                <div className="h-3 w-[22%] rounded-xs bg-surface-sunken" />
            </div>
        </div>
    );
}
