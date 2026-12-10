// Hand-curated, not generated: Italian locatives ("nel Regno Unito"). See `PlaceLocative.ts`.

/**
 * "in {name}" for countries and regions (`in Germania`, `in Baviera`), the article fused with
 * "in" before names that take one (`nel Canton Ticino`, `nelle Isole Cook`, `nella Repubblica
 * Dominicana`), and "a" before cities and small islands, which are curated.
 */
export function locativeRule(name: string): string {
    if (/^Isole /u.test(name)) return `nelle |${name}`;
    if (/^Isola /u.test(name)) return `nell’|${name}`;
    if (/^(Repubblica|Regione|Comunità|Provincia|Città) /u.test(name)) return `nella |${name}`;
    if (/^(Canton|Cantone|Territorio|Dipartimento|Principato) /u.test(name)) return `nel |${name}`;
    if (/^(Territori|Paesi) /u.test(name)) return `nei |${name}`;
    if (/^(Terre) /u.test(name)) return `nelle |${name}`;
    return `in |${name}`;
}

/** Places the rule gets wrong; `prefix|name`. */
export const LOCATIVES: Readonly<Record<string, string>> = {
    AE: "negli |Emirati Arabi Uniti",
    AW: "ad |Aruba",
    BB: "alle |Barbados",
    BM: "alle |Bermuda",
    BQ: "nei |Caraibi Olandesi",
    BS: "alle |Bahamas",
    CU: "a |Cuba",
    CW: "a |Curaçao",
    CY: "a |Cipro",
    FJ: "alle |Figi",
    GB: "nel |Regno Unito",
    GG: "a |Guernsey",
    GI: "a |Gibilterra",
    HK: "a |Hong Kong",
    JE: "a |Jersey",
    KM: "alle |Comore",
    MC: "a |Monaco",
    MO: "a |Macao",
    MT: "a |Malta",
    MU: "a |Mauritius",
    MV: "alle |Maldive",
    NL: "nei |Paesi Bassi",
    PH: "nelle |Filippine",
    PR: "a |Portorico",
    RE: "alla |Riunione",
    SC: "alle |Seychelles",
    SG: "a |Singapore",
    SM: "a |San Marino",
    TW: "a |Taiwan",
    US: "negli |Stati Uniti",
    "AT-5": "nel |Salisburghese",
    "AT-9": "a |Vienna",
    "DE-BE": "a |Berlino",
    "DE-HB": "a |Brema",
    "DE-HH": "ad |Amburgo",
    "ES-AS": "nelle |Asturie",
    "ES-CE": "a |Ceuta",
    "ES-ML": "a |Melilla",
    "ES-NC": "in |Navarra",
    "FR-75C": "a |Parigi",
    "FR-974": "alla |Riunione",
    "FR-CVL": "nel |Centro-Valle della Loira",
    "FR-GES": "nel |Grand Est",
    "GB-WLS": "nel |Galles",
    "IT-57": "nelle |Marche",
    "IT-62": "nel |Lazio",
    "IT-82": "in |Sicilia",
    "NL-BQ1": "a |Bonaire",
    "NL-BQ2": "a |Saba",
    "NL-CW": "a |Curaçao",
    "NL-SX": "a |Sint Maarten",
};
