import { describe, expect, it } from "vitest";
import {
    LOCALES,
    type LocaleCode,
    leafEntries,
} from "@/features/comparison/pages/__tests__/comparisonCopyRules.ts";

/**
 * Saved-search alerts are checked once a day; only watched objects update as changes happen
 * (#1404). The Barnebys page is advertising copy, so it may not suggest faster alerts. The shared
 * banned list cannot run here, because the page's status line names Barnebys' bankruptcy.
 */
const ALERT_SPEED_WORDING: Record<LocaleCode, RegExp> = {
    en: /\b(?:real[- ]time|instant\w*|immediate\w*|fast|faster|quickly|continuous\w*)\b/i,
    de: /(?:echtzeit|sofort|umgehend|schnell|laufend)/i,
    es: /(?:tiempo real|al instante|inmediat|rápid|continuamente)/i,
    fr: /(?:temps réel|instantan|immédiat|rapide|en continu)/i,
    it: /(?:tempo reale|istantane|immediat|rapid|veloc|continuamente)/i,
};

describe.each(Object.entries(LOCALES))("Barnebys comparison copy in %s", (lng, locale) => {
    const code = lng as LocaleCode;
    const copy = [
        ...leafEntries(locale.compareBarnebysPage, "compareBarnebysPage"),
        ["meta.compareBarnebys.description", locale.meta.compareBarnebys.description] as const,
    ];

    it("makes no real-time, instant or fast alert claim", () => {
        expect(copy.length).toBeGreaterThan(60);
        const offending = copy.filter(([, text]) => ALERT_SPEED_WORDING[code].test(text));
        expect(offending).toEqual([]);
    });

    it("says that saved searches are checked once a day", () => {
        const { alertTiming } = locale.compareBarnebysPage.advantages.cards;
        expect(alertTiming.description).toMatch(
            {
                de: /einmal täglich/,
                en: /once a day/,
                es: /una vez al día/,
                fr: /une fois par jour/,
                it: /una volta al giorno/,
            }[code],
        );
    });
});
