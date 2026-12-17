import de from "@/i18n/locales/de/translation.json";
import en from "@/i18n/locales/en/translation.json";
import es from "@/i18n/locales/es/translation.json";
import fr from "@/i18n/locales/fr/translation.json";
import italian from "@/i18n/locales/it/translation.json";

/**
 * The partner admission copy shows only the Scope and Partner admission sections of the backend's
 * `docs/provider-eligibility.md`. Its discovery and crawler rules are internal and do not apply
 * to partners, so none of them may appear in any locale.
 */
const LOCALES = { de, en, es, fr, it: italian };

const DISCOVERY_ONLY = [
    /300[\s.,\u202f\u00a0']?000/, // the catalogue-size limit
    /0[.,]95/, // the evidence-confidence threshold
    /marketplace|marktpl|marché en ligne|mercado en línea|mercato online/i,
    /robots\.txt/i,
];

function admissionCopy(translation: typeof en): string[] {
    const { howEasy, faq } = translation.partnerProgram;
    return [
        ...Object.values(howEasy.standards).flatMap((value) =>
            typeof value === "string"
                ? [value]
                : Object.values(value).flatMap((item) => [item.title, item.description]),
        ),
        faq.items.admission.answer,
        faq.items.exceptions.question,
        faq.items.exceptions.answer,
    ];
}

describe("partner admission copy", () => {
    it.each(Object.entries(LOCALES))(
        "leaves out the discovery-only rules in %s",
        (_, translation) => {
            const copy = admissionCopy(translation).join("\n");
            for (const pattern of DISCOVERY_ONLY) {
                expect(copy).not.toMatch(pattern);
            }
        },
    );

    it.each(Object.entries(LOCALES))("lists the five criteria in %s", (_, translation) => {
        expect(Object.keys(translation.partnerProgram.howEasy.standards.items).sort()).toEqual([
            "business",
            "catalogue",
            "conduct",
            "contemporary",
            "oldStock",
        ]);
    });
});
