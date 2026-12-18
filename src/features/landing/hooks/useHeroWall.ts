import { useHydrated } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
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
/**
 * Images per step. Wide screens (steady connections) check the first 20 candidates, every one of
 * them, so the columns show many different objects. Phones load only until 8 fit, one per card
 * of the row: a refused image brings in the next candidate.
 */
export const WIDE_IMAGES_PER_STEP = 20;
export const NARROW_IMAGES_PER_STEP = 8;
/** A step needs this many usable images to answer; fewer leave the previous answer standing. */
export const MIN_STEP_IMAGES = 6;
/** Images checked at once: few on phones, whose connection the page shares. */
export const WIDE_IMAGE_CHECKS_AT_ONCE = 6;
export const NARROW_IMAGE_CHECKS_AT_ONCE = 4;
/**
 * Once the first step has enough images, the wall waits at most this long for the rest of them,
 * so it arrives with its full set and its cards never change places after it has appeared.
 */
export const FIRST_STEP_GRACE_MS = 1200;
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

const NO_LISTINGS: readonly HeroShowcaseListing[] = [];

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
 * and the wall answers when a query is complete. The steps are the example queries and then the
 * first again, where the wall rests, on wide screens and phones alike. A visitor can pause it, and
 * pressing or typing in the search field (or, on phones, touching the row) ends it, even before
 * the wall has appeared. Under reduced motion it shows the first answer, still.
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
    const [checkLaterSteps, setCheckLaterSteps] = useState(false);
    const [graceOver, setGraceOver] = useState(false);
    // The listings on show, fixed per step once shown, so later image checks never move a card.
    // Keyed by the step's data, so new prices (a currency switch) or a new language replace them.
    const [frozen, setFrozen] = useState<{
        readonly step: number;
        readonly source: HeroShowcaseStep;
        readonly listings: readonly HeroShowcaseListing[];
    }>();

    const queries = useMemo(() => {
        const list = t("landingPage.hero.wall.queries", { returnObjects: true });
        return Array.isArray(list) ? list.filter(isString).slice(0, 3) : [];
    }, [t]);
    // A new language brings new queries: the demo starts over in it (a pause or an end stays).
    const queriesKey = queries.join("\n");
    const [playedQueries, setPlayedQueries] = useState(queriesKey);
    if (playedQueries !== queriesKey) {
        setPlayedQueries(queriesKey);
        setArrived(false);
        setAnsweredStep(-1);
        setCheckLaterSteps(false);
        setGraceOver(false);
        setFrozen(undefined);
    }
    const wanted = hydrated && queries.length > 0 && !prefersSavingData();
    const showcase = useHeroShowcase(wanted);

    // Each step's listings, all of them, so a wall that narrows keeps every image already checked.
    // The layout decides which are checked: the first 20 on wide screens, until 8 fit on phones.
    const perStep = wide ? WIDE_IMAGES_PER_STEP : NARROW_IMAGES_PER_STEP;
    const candidates = useCallback(
        (step: HeroShowcaseStep) =>
            wide ? step.listings.slice(0, WIDE_IMAGES_PER_STEP) : step.listings,
        [wide],
    );
    const sequence = useMemo((): HeroShowcaseStep[] => {
        const available = queries.flatMap((query) => {
            const step = showcase.data?.steps.find((candidate) => candidate.query === query);
            return step ? [step] : [];
        });
        if (available.length === 0) return [];
        return available.length > 1 ? [...available, available[0]] : available;
    }, [queries, showcase.data]);

    // The first step's images first; each later step's while the one before it is on show.
    const checkThrough = checkLaterSteps ? Math.max(answeredStep, 0) + 1 : 0;
    const groups = useMemo(
        () =>
            sequence.slice(0, checkThrough + 1).map((step) => ({
                urls: candidates(step).map((listing) => listing.imageUrl),
                wanted: perStep,
            })),
        [sequence, checkThrough, perStep, candidates],
    );
    const checks = useVerifiedImages(
        groups,
        wide ? WIDE_IMAGE_CHECKS_AT_ONCE : NARROW_IMAGE_CHECKS_AT_ONCE,
    );
    // Every fitting image counts, also one checked while the wall was wide.
    const firstOk = (sequence[0]?.listings ?? []).filter(
        (listing) => checks.get(listing.imageUrl) === "ok",
    ).length;
    const firstCandidates = sequence[0] ? candidates(sequence[0]) : [];
    // Candidates not answered yet: the most the first step could still gain.
    const firstOpen = firstCandidates.filter((l) => !checks.has(l.imageUrl)).length;
    const firstSettled = firstOk >= perStep || firstOpen === 0;
    const firstNeeded = Math.min(MIN_STEP_IMAGES, firstCandidates.length);
    const firstReady = firstOk >= firstNeeded && firstOk > 0;
    // The later steps' images only when they will be shown: not under reduced motion or once ended.
    if (firstReady && !checkLaterSteps && !reduceMotion && !stopped) setCheckLaterSteps(true);

    useEffect(() => {
        if (!firstReady || firstSettled) return;
        const timeout = setTimeout(() => setGraceOver(true), FIRST_STEP_GRACE_MS);
        return () => clearTimeout(timeout);
    }, [firstReady, firstSettled]);

    // A failure counts only without data: a wall that is up stays up. The first step fails as soon
    // as the images still open could no longer make up its minimum.
    const failed =
        (showcase.isError && !showcase.data) ||
        // Data kept from the previous language (a placeholder) has none of the new queries: wait.
        (showcase.isSuccess && !showcase.isPlaceholderData && sequence.length === 0) ||
        (firstCandidates.length > 0 && firstOk + firstOpen < firstNeeded);
    // Before hydration the wall may still come: "pending" keeps its room in the prerendered HTML.
    let status: HeroWallStatus = "pending";
    if (hydrated && (!wanted || failed)) status = "off";
    else if (wanted && firstReady && (firstSettled || graceOver)) status = "shown";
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
        resetKey: queriesKey,
    });

    // A step is answered once its query is fully typed; the answer stands while the next is typed.
    const completedStep =
        typewriter.text !== "" && typewriter.text === examples[typewriter.index]
            ? typewriter.index
            : -1;
    if (completedStep > answeredStep) setAnsweredStep(completedStep);

    // Under reduced motion, or once the demo ended before its first answer, the wall rests on it.
    const answered = shown && (reduceMotion || (stopped && answeredStep < 0)) ? 0 : answeredStep;
    const usable = (step: number) =>
        (sequence[step]?.listings ?? []).filter((l) => checks.get(l.imageUrl) === "ok");
    // The latest step with enough images: a thin step leaves the previous answer standing.
    let shownStep = Math.max(answered, 0);
    while (shownStep > 0 && usable(shownStep).length < MIN_STEP_IMAGES) shownStep -= 1;
    const source = sequence[shownStep];
    const current = frozen?.step === shownStep && frozen.source === source;
    if (shown && source && !current) {
        setFrozen({ step: shownStep, source, listings: usable(shownStep) });
    }
    const listings = shown && current ? frozen.listings : NO_LISTINGS;

    const rested = typewriter.finished || stopped;
    let placeholder: string | undefined;
    // While the wall loads, the field shows the first query it will type.
    if (status === "pending") placeholder = queries[0] ?? "";
    else if (shown) {
        placeholder =
            reduceMotion || stopped ? (examples[Math.max(answered, 0)] ?? "") : typewriter.text;
    }

    const togglePause = useCallback(() => setPaused((current) => !current), []);
    // Ending a demo that never shows changes nothing, so this needs no status check.
    const stop = useCallback(() => setStopped(true), []);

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
        togglePause,
        stop,
        heroRef,
    };
}
