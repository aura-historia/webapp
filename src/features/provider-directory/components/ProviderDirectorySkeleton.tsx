import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { PAGE_COLUMN_CLASS } from "@/lib/ui/layoutClasses.ts";
import { cn } from "@/lib/utils.ts";

/**
 * The directory while a client navigation loads it (Redesign, "Provider directory · States" 09).
 * A first visit and crawlers never see it: the server renders the page from the route loader.
 */
export function ProviderDirectorySkeleton() {
    const { t } = useTranslation();
    return (
        <div aria-busy="true" className="bg-surface text-ink">
            <output className="sr-only">{t("common.loading")}</output>
            <div className={cn(PAGE_COLUMN_CLASS, "flex flex-col gap-8 pt-9 pb-24 sm:pt-16")}>
                <div className="flex flex-col gap-4">
                    <Skeleton className="h-3 w-40 rounded-xs" />
                    <Skeleton className="h-12 w-full max-w-xl rounded-xs" />
                    <Skeleton className="h-4 w-full max-w-lg rounded-xs" />
                </div>
                <Skeleton className="aspect-[1000/470] w-full rounded-figure" />
                <div className="flex flex-col gap-4">
                    <Skeleton className="h-4.5 w-[70%] rounded-xs" />
                    <Skeleton className="h-4.5 w-[55%] rounded-xs" />
                    <Skeleton className="h-4.5 w-[62%] rounded-xs" />
                </div>
            </div>
        </div>
    );
}

/**
 * A place page while a client navigation loads it (Redesign, "Provider directory · States" 09):
 * the header and the list, without the map, which only the directory's front page has.
 */
export function ProviderPlaceSkeleton() {
    const { t } = useTranslation();
    return (
        <div aria-busy="true" className="bg-surface text-ink">
            <output className="sr-only">{t("common.loading")}</output>
            <div className={cn(PAGE_COLUMN_CLASS, "flex flex-col gap-8 pt-9 pb-24 sm:pt-12")}>
                <Skeleton className="h-4 w-48 rounded-xs" />
                <div className="flex flex-col gap-4">
                    <Skeleton className="h-3 w-40 rounded-xs" />
                    <Skeleton className="h-12 w-full max-w-xl rounded-xs" />
                    <Skeleton className="h-4 w-full max-w-lg rounded-xs" />
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
                    <Skeleton className="h-4.5 rounded-xs" />
                    <Skeleton className="h-4.5 rounded-xs" />
                    <Skeleton className="h-4.5 rounded-xs" />
                    <Skeleton className="h-4.5 rounded-xs" />
                </div>
            </div>
        </div>
    );
}
