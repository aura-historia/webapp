import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/common/useMediaQuery.ts";

export interface UseTypewriterOptions {
    /** The strings to cycle through. */
    readonly examples: readonly string[];
    /** Milliseconds per typed character. */
    readonly typingSpeed?: number;
    /** Milliseconds per deleted character. */
    readonly deletingSpeed?: number;
    /** Milliseconds a fully typed example stays before it is deleted. */
    readonly delayBetweenExamples?: number;
    readonly enabled?: boolean;
    /** When this value changes, the animation restarts at the first example. */
    readonly resetKey?: string;
    /**
     * Start with the first example fully typed and delete it first. The first render then
     * matches the server markup, and the text stays in place while the animation is paused.
     */
    readonly startTyped?: boolean;
    /** Keep the text where it is while disabled instead of clearing it, so a pause holds it. */
    readonly holdWhileDisabled?: boolean;
}

export interface TypewriterState {
    readonly text: string;
    /** Index of the example being typed or deleted. */
    readonly index: number;
    /**
     * Whether the text is moving: false while disabled, under reduced motion and once the last
     * example is typed. Show the whole example (and no blinking caret) while it is false.
     */
    readonly active: boolean;
    /** Whether it has played through every example and rests on the last. */
    readonly finished: boolean;
}

/**
 * Types and deletes each example in turn, like someone trying out queries. It plays through the
 * examples once and stops on the last one, so the motion ends by itself (WCAG 2.2.2), and it does
 * not move at all for visitors who ask for reduced motion.
 */
export function useTypewriter({
    examples,
    typingSpeed = 100,
    deletingSpeed = 50,
    delayBetweenExamples = 2000,
    enabled = true,
    resetKey,
    startTyped = false,
    holdWhileDisabled = false,
}: UseTypewriterOptions): TypewriterState {
    const [currentText, setCurrentText] = useState(() => (startTyped ? (examples[0] ?? "") : ""));
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isDeleting, setIsDeleting] = useState(false);
    // Set once the last example is fully typed. Kept as state, not derived from the text, so
    // translated examples arriving afterwards cannot restart a pass that has nothing left to do.
    const [finished, setFinished] = useState(false);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
    const lastIndex = examples.length - 1;
    const active = enabled && !reduceMotion && !finished && examples.length > 0;

    useEffect(() => {
        if (resetKey === undefined) return;
        setCurrentText("");
        setCurrentIndex(0);
        setIsDeleting(false);
        setFinished(false);
    }, [resetKey]);

    useEffect(() => {
        if (finished) return;
        if (!active) {
            // A pause holds the text; reduced motion and an empty list still clear it.
            const holding = holdWhileDisabled && !enabled && !reduceMotion && examples.length > 0;
            if (!startTyped && !holding) {
                setCurrentText("");
            }
            return;
        }

        const currentExample = examples[currentIndex % examples.length];

        const animate = () => {
            if (!isDeleting) {
                if (currentText.length < currentExample.length) {
                    setCurrentText(currentExample.slice(0, currentText.length + 1));
                    timeoutRef.current = setTimeout(animate, typingSpeed);
                } else if (currentIndex < lastIndex) {
                    timeoutRef.current = setTimeout(() => {
                        setIsDeleting(true);
                    }, delayBetweenExamples);
                } else {
                    setFinished(true);
                }
            } else if (currentText.length > 0) {
                setCurrentText(currentText.slice(0, -1));
                timeoutRef.current = setTimeout(animate, deletingSpeed);
            } else {
                setIsDeleting(false);
                setCurrentIndex((prevIndex) => Math.min(prevIndex + 1, lastIndex));
            }
        };

        timeoutRef.current = setTimeout(animate, isDeleting ? deletingSpeed : typingSpeed);

        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, [
        currentText,
        currentIndex,
        isDeleting,
        examples,
        typingSpeed,
        deletingSpeed,
        delayBetweenExamples,
        active,
        finished,
        lastIndex,
        startTyped,
        holdWhileDisabled,
        enabled,
        reduceMotion,
    ]);

    return {
        text: currentText,
        index: Math.min(currentIndex, Math.max(lastIndex, 0)),
        active,
        finished,
    };
}
