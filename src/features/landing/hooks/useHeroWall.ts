import { useHydrated } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useInView } from "react-intersection-observer";
import type {
    HeroShowcaseListing,
    HeroShowcaseStep,
} from "@/data/internal/landing/HeroShowcase.ts";
import { useHeroShowcase } from "@/features/landing/hooks/useHeroShowcase.ts";
import { useVerifiedImages } from "@/features/landing/hooks/useVerifiedImages.ts";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";
import { useTypewriter } from "@/hooks/common/useTypewriter.ts";

/** From this width the wall fills the hero behind the copy; below it, a row runs under the search. */
export const WIDE_WALL_QUERY = "(min-width: 768px)";
/** Images checked per step: enough for the lit columns on wide screens, one row on phones. */
export const WIDE_IMAGES_PER_STEP = 20;
export const NARROW_IMAGES_PER_STEP = 12;
/** A step needs this many usable images to answer; fewer leave the previous answer standing. */
export const MIN_STEP_IMAGES = 6;
/** The wall shows itself before the first query is typed. */
export const ARRIVAL_DELAY_MS = 1600;
export const TYPING_SPEED_MS = 95;
export const DELETING_SPEED_MS = 32;
/** How long an answer stands before the next query is typed. */
export const ANSWER_HOLD_MS = 6200;

export type HeroWallStatus = "off" | "pending" | "shown";

export type HeroWallState = {
    readonly status: HeroWallStatus;
    readonly layout: "wide" | "narrow";
    /** The placeholder the search field shows, or `undefined` for its own example queries. */
    readonly placeholder: string | undefined;
    /** The listings on the wall: the current answer, or the first step's before it. */
    readonly listings: readonly HeroShowcaseListing[];
    /** Index of the answered step, `-1` before the first answer. */
    readonly answered: number;
    /** Changes whenever the objects on the wall change, so cards enter anew. */
    readonly answerKey: string;
    /** Whether answers animate in (not under reduced motion). */
    readonly animate: boolean;
    /** The wall holds still: paused, rested, off screen or under reduced motion. */
    readonly still: boolean;
    readonly showControl: boolean;
    readonly paused: boolean;
    readonly togglePause: () => void;
    /** Ends the demo for good, as when the visitor presses or types in the search field. */
    readonly stop: () => void;
    readonly heroRef: (node?: Element | null) => void;
};

function prefersSavingData(): boolean {
    return (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

function isString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
}

/**
 * The landing hero's catalogue wall: which example queries it plays, what it shows and when.
 * Nothing of it renders on the server or before hydration, nor with Save-Data. The wall appears
 * once the first step's images have loaded and checked out; the typewriter then types each query
 * and the wall answers when a query is complete. On wide screens the steps are the example queries
 * and then the first again, where the wall rests; on phones only the first. A visitor can pause it,
 * and pressing or typing in the search field ends it, even before the wall has appeared. Under
 * reduced motion it shows the first answer, still.
 */
export function useHeroWall(): HeroWallState {
    const { t } = useTranslation();
    const hydrated = useHydrated();
    const wide = useMediaQuery(WIDE_WALL_QUERY);
    const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
    const { ref: heroRef, inView } = useInView({ initialInView: true });
    const [paused, setPaused] = useState(false);
    const [stopped, setStopped] = useState(false);
    const [arrived, setArrived] = useState(false);
    const [answeredStep, setAnsweredStep] = useState(-1);
    const [checkAllSteps, setCheckAllSteps] = useState(false);

    const queries = useMemo(() => {
        const list = t("landingPage.hero.wall.queries", { returnObjects: true });
        return Array.isArray(list) ? list.filter(isString).slice(0, 3) : [];
    }, [t]);
    const wanted = hydrated && queries.length > 0 && !prefersSavingData();
    const showcase = useHeroShowcase(wanted);

    const perStep = wide ? WIDE_IMAGES_PER_STEP : NARROW_IMAGES_PER_STEP;
    const sequence = useMemo((): HeroShowcaseStep[] => {
        const available = queries.flatMap((query) => {
            const step = showcase.data?.steps.find((candidate) => candidate.query === query);
            return step ? [{ query, listings: step.listings.slice(0, perStep) }] : [];
        });
        if (available.length === 0) return [];
        if (!wide) return [available[0]];
        return available.length > 1 ? [...available, available[0]] : available;
    }, [queries, showcase.data, perStep, wide]);

    // The first step's images first; the others once the wall is up.
    const firstUrls = useMemo(
        () => sequence[0]?.listings.map((listing) => listing.imageUrl) ?? [],
        [sequence],
    );
    const allUrls = useMemo(
        () => [...new Set(sequence.flatMap((step) => step.listings.map((l) => l.imageUrl)))],
        [sequence],
    );
    const checks = useVerifiedImages(checkAllSteps ? allUrls : firstUrls);
    const firstOk = firstUrls.filter((url) => checks.get(url) === "ok").length;
    const firstSettled = firstUrls.every((url) => checks.has(url));
    const firstReady = firstOk >= Math.min(MIN_STEP_IMAGES, firstUrls.length) && firstOk > 0;
    // The later steps' images only when they will be shown: not under reduced motion or once ended.
    if (firstReady && !checkAllSteps && !reduceMotion && !stopped) setCheckAllSteps(true);

    // A failure counts only without data: a wall that is up stays up.
    const failed =
        (showcase.isError && !showcase.data) ||
        (showcase.isSuccess && sequence.length === 0) ||
        (firstSettled && firstUrls.length > 0 && !firstReady);
    // Before hydration the wall may still come: "pending" keeps its room in the prerendered HTML.
    let status: HeroWallStatus = "pending";
    if (hydrated && (!wanted || failed)) status = "off";
    else if (wanted && firstReady) status = "shown";
    const shown = status === "shown";

    useEffect(() => {
        if (!shown) return;
        const timeout = setTimeout(() => setArrived(true), ARRIVAL_DELAY_MS);
        return () => clearTimeout(timeout);
    }, [shown]);

    const examples = useMemo(() => sequence.map((step) => step.query), [sequence]);
    const typewriter = useTypewriter({
        examples,
        typingSpeed: TYPING_SPEED_MS,
        deletingSpeed: DELETING_SPEED_MS,
        delayBetweenExamples: ANSWER_HOLD_MS,
        enabled: shown && arrived && !paused && !stopped && inView,
        holdWhileDisabled: true,
    });

    // A step is answered once its query is fully typed; the answer stands while the next is typed.
    const completedStep =
        typewriter.text !== "" && typewriter.text === examples[typewriter.index]
            ? typewriter.index
            : -1;
    if (completedStep > answeredStep) setAnsweredStep(completedStep);

    const answered = shown && reduceMotion ? 0 : answeredStep;
    const usable = (step: number) =>
        (sequence[step]?.listings ?? []).filter((l) => checks.get(l.imageUrl) === "ok");
    // The latest step with enough images: a thin step leaves the previous answer standing.
    let shownStep = Math.max(answered, 0);
    while (shownStep > 0 && usable(shownStep).length < MIN_STEP_IMAGES) shownStep -= 1;
    const listings = usable(shownStep);

    const rested = typewriter.finished || stopped;
    let placeholder: string | undefined;
    // While the wall loads, the field shows the first query it will type.
    if (status === "pending") placeholder = queries[0] ?? "";
    else if (shown) {
        placeholder =
            reduceMotion || stopped ? (examples[Math.max(answered, 0)] ?? "") : typewriter.text;
    }

    return {
        status,
        layout: wide ? "wide" : "narrow",
        placeholder,
        listings,
        answered,
        // The first answer lights the objects already on the wall; later ones bring new objects.
        answerKey: shownStep === 0 ? "first" : `step-${shownStep}`,
        animate: !reduceMotion && answered >= 0,
        still: reduceMotion || paused || rested || !inView,
        showControl: shown && !reduceMotion && !rested,
        paused,
        togglePause: () => setPaused((current) => !current),
        stop: () => {
            if (status !== "off") setStopped(true);
        },
        heroRef,
    };
}
