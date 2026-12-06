import * as React from "react";
import useEmblaCarousel, { type UseEmblaCarouselType } from "embla-carousel-react";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { prefersReducedMotion } from "@/lib/ui/reducedMotion.ts";

type CarouselApi = UseEmblaCarouselType[1];
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>;
type CarouselOptions = UseCarouselParameters[0];
type CarouselPlugin = UseCarouselParameters[1];

type CarouselProps = {
    opts?: CarouselOptions;
    plugins?: CarouselPlugin;
    orientation?: "horizontal" | "vertical";
    setApi?: (api: CarouselApi) => void;
};

type CarouselContextProps = {
    carouselRef: ReturnType<typeof useEmblaCarousel>[0];
    api: ReturnType<typeof useEmblaCarousel>[1];
    scrollPrev: () => void;
    scrollNext: () => void;
    canScrollPrev: boolean;
    canScrollNext: boolean;
} & CarouselProps;

const CarouselContext = React.createContext<CarouselContextProps | null>(null);

const ARROW_KEY_ROLES = new Set([
    "combobox",
    "grid",
    "listbox",
    "menu",
    "menubar",
    "radiogroup",
    "slider",
    "spinbutton",
    "tablist",
    "tree",
    "treegrid",
]);

/** Whether the element (a field, editable text or an arrow-key widget) handles arrows itself. */
function ownsArrowKeys(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    if (target.closest("input, textarea, select")) return true;
    for (let el: HTMLElement | null = target; el; el = el.parentElement) {
        if (el.dataset.slot === "carousel") return false;
        const role = el.getAttribute("role");
        if (role && ARROW_KEY_ROLES.has(role)) return true;
    }
    return false;
}

function useCarousel() {
    const context = React.useContext(CarouselContext);

    if (!context) {
        throw new Error("useCarousel must be used within a <Carousel />");
    }

    return context;
}

function Carousel({
    orientation = "horizontal",
    opts,
    setApi,
    plugins,
    className,
    children,
    ...props
}: React.ComponentProps<"div"> & CarouselProps) {
    const [carouselRef, api] = useEmblaCarousel(
        {
            ...opts,
            axis: orientation === "horizontal" ? "x" : "y",
        },
        plugins,
    );
    const [canScrollPrev, setCanScrollPrev] = React.useState(false);
    const [canScrollNext, setCanScrollNext] = React.useState(false);

    const onSelect = React.useCallback((api: CarouselApi) => {
        if (!api) return;
        setCanScrollPrev(api.canScrollPrev());
        setCanScrollNext(api.canScrollNext());
    }, []);

    // Under reduced motion the buttons and arrow keys jump to the slide instead of gliding.
    const scrollPrev = React.useCallback(() => {
        api?.scrollPrev(prefersReducedMotion());
    }, [api]);

    const scrollNext = React.useCallback(() => {
        api?.scrollNext(prefersReducedMotion());
    }, [api]);

    // Arrow keys page the carousel from its slides (cards, links, the viewport), but never from
    // a field, an editable element or a widget that uses the arrow keys itself.
    const handleKeyDown = React.useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (event.defaultPrevented || ownsArrowKeys(event.target)) return;
            // Modified arrows belong to the browser and system (Alt+← is Back, ⌘← line start).
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                scrollPrev();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                scrollNext();
            }
        },
        [scrollPrev, scrollNext],
    );

    React.useEffect(() => {
        if (!api || !setApi) return;
        setApi(api);
    }, [api, setApi]);

    React.useEffect(() => {
        if (!api) return;
        onSelect(api);
        api.on("reInit", onSelect);
        api.on("select", onSelect);

        return () => {
            api?.off("select", onSelect);
        };
    }, [api, onSelect]);

    return (
        <CarouselContext.Provider
            value={{
                carouselRef,
                api: api,
                opts,
                orientation: orientation || (opts?.axis === "y" ? "vertical" : "horizontal"),
                scrollPrev,
                scrollNext,
                canScrollPrev,
                canScrollNext,
            }}
        >
            <div
                onKeyDown={handleKeyDown}
                className={cn("relative", className)}
                role="region"
                aria-roledescription="carousel"
                data-slot="carousel"
                {...props}
            >
                {children}
            </div>
        </CarouselContext.Provider>
    );
}

/**
 * The viewport clips its slides, so it reaches 6px past its box on every side (padding cancelled
 * by a negative margin) to leave room for focus outlines (2px at a 3px offset) and selection
 * rings. Keep the slide gap wider than this, or pass `viewportClassName="m-0 p-0"` for gapless
 * carousels so neighbouring slides do not peek in.
 */
const VIEWPORT_BLEED_CLASS = "-m-1.5 p-1.5";

function CarouselContent({
    className,
    viewportClassName,
    ...props
}: React.ComponentProps<"div"> & { readonly viewportClassName?: string }) {
    const { carouselRef, orientation } = useCarousel();

    return (
        <div
            ref={carouselRef}
            className={cn("overflow-hidden", VIEWPORT_BLEED_CLASS, viewportClassName)}
            data-slot="carousel-content"
        >
            <div
                className={cn(
                    "flex",
                    orientation === "horizontal" ? "-ml-4" : "-mt-4 flex-col",
                    className,
                )}
                {...props}
            />
        </div>
    );
}

function CarouselItem({ className, ...props }: React.ComponentProps<"div">) {
    const { orientation } = useCarousel();

    return (
        <div
            role="group"
            aria-roledescription="slide"
            data-slot="carousel-item"
            className={cn(
                "min-w-0 shrink-0 grow-0 basis-full flex flex-col",
                orientation === "horizontal" ? "pl-4" : "pt-4",
                className,
            )}
            {...props}
        />
    );
}

function CarouselPrevious({
    className,
    variant = "icon",
    size = "md",
    ...props
}: React.ComponentProps<typeof Button>) {
    const { orientation, scrollPrev, canScrollPrev } = useCarousel();

    return (
        <Button
            data-slot="carousel-previous"
            variant={variant}
            size={size}
            className={cn(
                "absolute rounded-full bg-black/50 hover:bg-black/70 text-white p-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-0",
                orientation === "horizontal"
                    ? "top-1/2 left-2 -translate-y-1/2"
                    : "top-2 left-1/2 -translate-x-1/2 rotate-90",
                className,
            )}
            disabled={!canScrollPrev}
            onClick={scrollPrev}
            {...props}
        >
            <ArrowLeft className="w-5 h-5" />
            <span className="sr-only">Previous slide</span>
        </Button>
    );
}

function CarouselNext({
    className,
    variant = "icon",
    size = "md",
    ...props
}: React.ComponentProps<typeof Button>) {
    const { orientation, scrollNext, canScrollNext } = useCarousel();

    return (
        <Button
            data-slot="carousel-next"
            variant={variant}
            size={size}
            className={cn(
                "absolute rounded-full bg-black/50 hover:bg-black/70 text-white p-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-0",
                orientation === "horizontal"
                    ? "top-1/2 right-2 -translate-y-1/2"
                    : "bottom-2 left-1/2 -translate-x-1/2 rotate-90",
                className,
            )}
            disabled={!canScrollNext}
            onClick={scrollNext}
            {...props}
        >
            <ArrowRight className="w-5 h-5" />
            <span className="sr-only">Next slide</span>
        </Button>
    );
}

export {
    type CarouselApi,
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselPrevious,
    CarouselNext,
    useCarousel,
};
