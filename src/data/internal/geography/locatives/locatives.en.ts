// Hand-curated, not generated: English locatives ("in the Netherlands"). See `PlaceLocative.ts`.

/** First words of names that English writes with "the" (`in the Republic of …`). */
const ARTICLE_HEADS: ReadonlySet<string> = new Set([
    "Republic",
    "Region",
    "Province",
    "Isle",
    "Principality",
    "Community",
    "State",
]);

/** Last words of names that English writes with "the" (`in the Balearic Islands`). */
const ARTICLE_TAILS: ReadonlySet<string> = new Set([
    "Islands",
    "Isles",
    "Republic",
    "Territories",
    "Territory",
    "Community",
    "Country",
    "Region",
    "Emirates",
    "Netherlands",
    "Kingdom",
    "States",
    "Valley",
]);

/** "in {name}", or "in the {name}" for names that take the article. */
export function locativeRule(name: string): string {
    const words = name.split(" ");
    const withArticle =
        (words.length > 1 && ARTICLE_HEADS.has(words[0] ?? "")) ||
        ARTICLE_TAILS.has(words.at(-1) ?? "");
    return withArticle ? `in the |${name}` : `in |${name}`;
}

/** Places the rule gets wrong; `prefix|name`. */
export const LOCATIVES: Readonly<Record<string, string>> = {
    BS: "in the |Bahamas",
    GM: "in the |Gambia",
    KM: "in the |Comoros",
    MV: "in the |Maldives",
    PH: "in the |Philippines",
    SC: "in the |Seychelles",
    GS: "in |South Georgia & the South Sandwich Islands",
    VC: "in |St. Vincent & the Grenadines",
    "IT-57": "in the |Marche",
    "ES-MC": "in the |Region of Murcia",
    "ES-MD": "in the |Community of Madrid",
    "ES-NC": "in |Navarre",
};
